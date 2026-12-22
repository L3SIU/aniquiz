"""AniQuiz: import publicznych list MAL, bez sieci i bez modyfikacji danych.
Zamknij program. Uruchom py -3 install_mal.py <folder z START_QUIZ.bat> --check
i po sprawdzeniu wersji powtórz z --apply. Wymaga Pythona 3.10+.
"""
import argparse, hashlib, os, shutil, tempfile
from pathlib import Path

BEFORE = {'web/app.js': 'b43dac362f109d6ce1e4253e9a3b0cb23007a45f346dd15916fdc4d4b984f37c', 'quiz_server.py': '43ca5d7e1505ba3cdb6dc7dc8881654611ba18bf428506f210de9c1c0d2569eb'}
AFTER = {'web/app.js': '2cab0968f224b6d3c3330871e6467d3296633b2cccadc0762acf23f4b278a21e', 'quiz_server.py': 'a6d1b827f59d13fbe02d0aaaa0e9a692f726bf2718456caba5e0e73cbf44206b'}
CHANGES = {
'web/app.js': [
    (215, 216, r'''<div id="malClientWrap" class="field compact mal-client-wrap" hidden><label for="malClientId">MAL Client ID (opcjonalny)</label><input id="malClientId" class="input-base" value="${esc(cfg.mal_client_id||'')}" autocomplete="off" spellcheck="false" placeholder="Wklej Client ID z MyAnimeList"><small>Utwórz aplikację w <a href="https://myanimelist.net/apiconfig" target="_blank" rel="noopener">ustawieniach API MAL</a>. Bez identyfikatora lub po odmowie API program spróbuje odczytać publiczną listę.</small></div>
'''),
    (758, 759, r''' <form id="livePlayerForm" class="live-player-form"><select class="input-base" id="liveProvider"><option value="ANILIST">AniList</option><option value="MAL">MAL</option></select><input class="input-base" id="liveNick" maxlength="80" autocomplete="off" placeholder="Nick AniList" required><button type="submit" class="btn-primary" id="liveAdd" ${state.busy?'disabled':''}>${state.busy?'Pobieranie…':'Dodaj'}</button></form><div id="liveMalClientWrap" class="field compact mal-client-wrap" hidden><label for="liveMalClientId">MAL Client ID (opcjonalny)</label><input class="input-base" id="liveMalClientId" value="${esc(state.config?.mal_client_id||'')}" placeholder="MAL Client ID"></div>
'''),
    (805, 806, r''' }catch(e){message((provider==='MAL'?'':'AniList: ')+e.message);}
'''),
    (843, 845, r''' updateLiveRoster();const notes=[];if(player.malSource==='public')notes.push('Źródło: publiczna lista MAL.');if(player.unmatchedCount)notes.push(`Pominięto ${player.unmatchedCount} anime bez dopasowania do AniList.`);if(player.warning)notes.push('Użyto zapisanej kopii: '+player.warning);message(`${player.name}: ${player.completed} ukończone, ${player.watching} oglądane, ${availableCount(player)} gotowych utworów.${notes.length?' '+notes.join(' '):''}`);
 maybeSave();}catch(e){message((provider==='MAL'?'':'AniList: ')+e.message);}
'''),
],
'quiz_server.py': [
    (849, 850, r'''        if e.code in (401, 403): raise ValueError(f'API MAL odmówiło dostępu (HTTP {e.code}).') from e
'''),
    (857, 857, r'''def mal_public_entries(nick):
    # Public, unauthenticated list only. No API credentials, cookies or login.
    entries={}
    seen=set()
    offset=0
    while offset<100000:
        url='https://myanimelist.net/animelist/'+urllib.parse.quote(nick,safe='')+'/load.json?status=7&offset='+str(offset)
        req=urllib.request.Request(url,headers={'Accept':'application/json','User-Agent':'AniQuiz-local/3.28'})
        try:
            with urllib.request.urlopen(req,timeout=20) as res:
                batch=json.loads(res.read(8000001))
        except urllib.error.HTTPError as e:
            raise ValueError(f'Publiczna lista MAL: HTTP {e.code}.') from e
        except (urllib.error.URLError,TimeoutError) as e:
            raise ValueError('Publiczna lista MAL: błąd połączenia lub DNS.') from e
        except (ValueError,UnicodeError) as e:
            raise ValueError('Publiczna lista MAL: serwis nie zwrócił danych JSON.') from e
        if not isinstance(batch,list):
            raise ValueError('Publiczna lista MAL: brak dostępnej listy w odpowiedzi.')
        if not batch:break
        old=len(seen)
        for row in batch:
            mid=as_int(row.get('anime_id')) if isinstance(row,dict) else None
            if not mid or mid<=0 or 'status' not in row:
                raise ValueError('Publiczna lista MAL: nieznany format wpisu.')
            seen.add(mid)
            status={1:'CURRENT',2:'COMPLETED'}.get(as_int(row.get('status')))
            if status:
                entries[mid]={'malId':mid,'status':status,'score':as_int(row.get('score')) or None,
                    'progress':as_int(row.get('num_watched_episodes')),'title':str(row.get('anime_title') or ''),'cover':None}
        if len(seen)==old:raise ValueError('Publiczna lista MAL: powtórzona strona wyników.')
        if len(batch)<300:break
        offset+=len(batch)
        time.sleep(1)
    else:raise ValueError('Publiczna lista MAL: przekroczono limit wpisów.')
    if not entries:raise ValueError('Publiczna lista MAL nie zwróciła żadnego oglądanego ani ukończonego anime.')
    return entries


'''),
    (860, 861, r'''    link=re.fullmatch(r'https?://(?:www[.])?myanimelist[.]net/(?:animelist|profile)/([a-zA-Z0-9_-]+)/?(?:[?#].*)?',nick,re.I)
    if link:nick=link.group(1)
    if len(client_id) > 200:
'''),
    (899, 925, r'''        source='api'
        problem=''
        try:
            if not client_id:raise ValueError('Brak Client ID.')
            entries = {}
            offset = 0
            while True:
                page = mal_request(f'users/{urllib.parse.quote(nick, safe="")}/animelist', client_id,
                                   {'limit': 1000, 'offset': offset, 'fields': 'list_status'})
                rows = page.get('data') or []
                for row in rows:
                    node = row.get('node') or {}
                    status = (row.get('list_status') or {}).get('status')
                    if status not in ('completed', 'watching'):
                        continue
                    mal_id = as_int(node.get('id'))
                    if not mal_id: continue
                    entries[mal_id] = {
                        'malId': mal_id,
                        'status': 'COMPLETED' if status == 'completed' else 'CURRENT',
                        'score': (row.get('list_status') or {}).get('score') or None,
                        'progress': (row.get('list_status') or {}).get('num_episodes_watched'),
                        'title': node.get('title') or '',
                        'cover': ((node.get('main_picture') or {}).get('large') or
                                  (node.get('main_picture') or {}).get('medium')),
                    }
                if not page.get('paging', {}).get('next') or not rows: break
                offset += len(rows)
                if offset > 100000: raise ValueError('Lista MAL przekracza limit bezpieczeństwa 100 000 pozycji.')
                time.sleep(0.15)
'''),
    (926, 926, r'''        except ValueError as exc:
            if client_id and getattr(exc.__cause__,'code',None) not in (401,403):raise
            problem=str(exc)
            try:
                entries=mal_public_entries(nick)
            except ValueError as failure:
                raise ValueError(f'{problem} {failure}') from failure
            source='public'
'''),
    (943, 944, r'''            'malSource':source, 'id': -mal_uid, 'name': cached_profile.get('name') or nick,
'''),
],
}

def digest(data):
    return hashlib.sha256(data).hexdigest() if data is not None else None

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder',type=Path)
    mode=parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--check',action='store_true')
    mode.add_argument('--apply',action='store_true')
    args=parser.parse_args()
    root=args.folder.resolve(strict=True)
    if not (root/'START_QUIZ.bat').is_file():
        raise SystemExit('Wskaż katalog z START_QUIZ.bat.')
    def read(name):
        p=root/name
        if p.resolve()!=p or p.is_symlink():
            raise SystemExit('Niedozwolone przekierowanie: '+name)
        return p.read_bytes() if p.exists() else None
    original={k:read(k) for k in BEFORE}
    def hashes(items):return {k:digest(v) for k,v in items.items()}
    if hashes(original)==AFTER:
        print('Aktualizacja jest już zainstalowana.')
        return
    mismatch=[k for k in BEFORE if digest(original[k])!=BEFORE[k]]
    if mismatch:
        raise SystemExit('Inna wersja, nic nie zmieniono. Scal zmiany lokalnie: '+', '.join(mismatch))

    result={}
    for name,edits in CHANGES.items():
        lines=original[name].decode().splitlines(True)
        for i,j,body in reversed(edits):
            lines[i:j]=[body]
        result[name]=''.join(lines).encode()
    if hashes(result)!=AFTER:raise SystemExit('Niezgodny wynik aktualizacji.')
    for k in result:
        if k.endswith('.py'):compile(result[k],k,'exec')
    if args.check:
        print('Zgodna wersja. Sprawdzono wynik zmian bez zapisu.')
        return
    backup=Path(tempfile.mkdtemp(prefix='backup_aniquiz_',dir=root))
    print('Kopia:',backup)
    for name,value in original.items():
        if value is not None:
            dest=backup/name
            dest.parent.mkdir(parents=True,exist_ok=True)
            shutil.copy2(root/name,dest)
            if dest.read_bytes()!=value:raise SystemExit('Pliki zmieniły się podczas aktualizacji.')
    done=[]
    with tempfile.TemporaryDirectory(dir=root) as work:
        try:
            for name,data in result.items():
                tmp=Path(work)/Path(name).name
                tmp.write_bytes(data)
                if read(name)!=original[name]:raise RuntimeError('Plik zmienił się: '+name)
                os.replace(tmp,root/name)
                done.append(name)
            if any(read(k)!=v for k,v in result.items()):raise RuntimeError('Błąd zapisu')
        except BaseException:
            for name in reversed(done):
                if read(name)!=result[name]:continue
                if original[name] is None:(root/name).unlink()
                else:shutil.copy2(backup/name,root/name)
            raise
    print('Gotowe. Uruchom AniQuiz i otwórz Gracze lub Pobierz utwory.')

if __name__=='__main__':main()
