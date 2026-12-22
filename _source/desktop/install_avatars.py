"""AniQuiz: awatary i publiczne listy MAL bez Client ID, bez sieci i bez modyfikacji danych.
Zamknij program. Uruchom py -3 install_avatars.py <folder z START_QUIZ.bat> --check
i po sprawdzeniu wersji powtórz z --apply. Wymaga Pythona 3.10+.
"""
import argparse, hashlib, os, shutil, tempfile
from pathlib import Path

BEFORE = {'web/library_ui.js': '8f4f7e4eed6de51c25166b48705e77b4bbf01f17aadd71cea3da8d1121e29b68', 'web/app.js': '2cab0968f224b6d3c3330871e6467d3296633b2cccadc0762acf23f4b278a21e', 'quiz_library.py': 'be9b6a13ce5947d9d20986dc212e8beb24fcfa8be079b05619f177a3357fdba8', 'quiz_server.py': 'a6d1b827f59d13fbe02d0aaaa0e9a692f726bf2718456caba5e0e73cbf44206b'}
AFTER = {'web/library_ui.js': 'c31723c1121017284a4e9fb89ff6bedf72a489912ecf80fe2515dd804b77687f', 'web/app.js': '83d2f31f31e8c9d2b5dd2b96e8ab6b527b71b3d374c713a01fef8e19d33c624f', 'quiz_library.py': '48547e9ddf84c995f3364cde2399e95baabb2b9dba38d5893a708d750ac16513', 'quiz_server.py': '34aef1ca2776039ad1865e9bd00eaa1365e486bcb42fc83cb7a7f8a7df53f0ff'}
CHANGES = {
'web/library_ui.js': [
    (11, 12, r''' ${collection.view==='users'?`<section class="panel"><form id="collectionUserForm" class="input-row"><select id="collectionProvider" class="input-base provider-select"><option value="ANILIST">AniList</option><option value="MAL">MyAnimeList</option></select><input id="collectionNick" class="input-base" placeholder="Nick AniList" maxlength="80" required><button class="btn-primary">Dodaj profil</button></form><p class="note">Dodanie profilu tutaj nie dodaje osoby do trwającej gry. Import obejmuje publiczne listy Completed i Watching.</p><div id="collectionUsers" class="collection-user-grid">${collectionUsersMarkup()}</div></section>`:collection.view==='concerts'?concertsMarkup():collection.view==='quality'?qualityMarkup():
'''),
    (293, 294, r'''  try{const provider=$('collectionProvider').value;const r=await api('/api/collection/player',{nick:$('collectionNick').value,provider});await loadCollection();message(`Profil dodany do bazy oznaczeń.${r.player.unmatchedCount?` Pominięto ${r.player.unmatchedCount} anime bez dopasowania do AniList.`:''}`);}
'''),
    (307, 308, r''' if(e.target.id==='collectionProvider'){const mal=e.target.value==='MAL';$('collectionNick').placeholder=mal?'Nick MyAnimeList':'Nick AniList';return;}
'''),
    (564, 565, r'''     label.append(aliases)
     if(p.avatar?.startsWith('https://')){
       const picture=document.createElement('img')
       picture.alt='';picture.referrerPolicy='no-referrer';picture.loading='lazy'
       picture.width=picture.height=38;picture.style.cssText='object-fit:cover;border-radius:50%'
       picture.onerror=()=>picture.remove();picture.src=p.avatar;line.append(picture)
     }
     label.style.flex='1';line.append(label)
'''),
    (569, 570, r'''       btn.onclick=()=>addPlayer(name,false,-1,provider)
'''),
],
'web/app.js': [
    (194, 195, r'''function avatars(p,small=false){return `<span class="avatar ${small?'avsmall':''}">${safeUrl(p?.avatar)?`<img alt="" referrerpolicy="no-referrer" src="${safeUrl(p.avatar)}" loading="lazy">`:esc((p?.name||'?').slice(0,2).toUpperCase())}</span>`}
'''),
    (215, 216, r'''
'''),
    (758, 759, r''' <form id="livePlayerForm" class="live-player-form"><select class="input-base" id="liveProvider"><option value="ANILIST">AniList</option><option value="MAL">MAL</option></select><input class="input-base" id="liveNick" maxlength="80" autocomplete="off" placeholder="Nick AniList" required><button type="submit" class="btn-primary" id="liveAdd" ${state.busy?'disabled':''}>${state.busy?'Pobieranie…':'Dodaj'}</button></form>
'''),
    (795, 796, r'''async function addLivePlayer(name,provider='ANILIST'){
'''),
    (799, 801, r'''  
  const {player}=await api('/api/player',{nick:name,provider,refresh:false});
'''),
    (838, 839, r'''async function addPlayer(nick,refresh=false,index=-1,provider='ANILIST'){if(state.busy)return;state.busy=true;render();let name=String(nick||'').trim();
'''),
    (840, 842, r''' try{
 const {player}=await api('/api/player',{nick:name,provider,refresh});if(index<0 && state.players.some(p=>p.id===player.id))throw new Error('Ten gracz jest już dodany.');
'''),
    (907, 909, r''' if(e.target.id==='providerInput'){const mal=e.target.value==='MAL';$('nickInput').placeholder=mal?'Nick MyAnimeList':'Nick AniList, np. kuba335';}
 if(e.target.id==='liveProvider'){const mal=e.target.value==='MAL';$('liveNick').placeholder=mal?'Nick MyAnimeList':'Nick AniList';}
'''),
    (912, 913, r'''  e.preventDefault();const value=$('liveNick')?.value;if(value)addLivePlayer(value,$('liveProvider')?.value||'ANILIST');return;
'''),
    (914, 915, r''' if(e.target.id!=='addForm')return;e.preventDefault();const n=$('nickInput')?.value;if(n)addPlayer(n,false,-1,$('providerInput')?.value||'ANILIST');
'''),
    (932, 933, r''' if(b.dataset.refresh!==undefined){let i=Number(b.dataset.refresh);if(state.players[i])addPlayer(state.players[i].sourceUsername||state.players[i].name,true,i,state.players[i].provider||'ANILIST');return}
'''),
],
'quiz_library.py': [
    (733, 734, r'''                player({'id':uid,'name':row['nick'],'avatar':row.get('avatar') or users.get(str(uid),{}).get('avatar',''),
'''),
    (1510, 1511, r'''            profile=self.s.fetch_mal_user(nick,True)
'''),
    (2013, 2014, r'''            p=(self.s.fetch_mal_user(str(obj.get('nick','')).strip(),False)
'''),
],
'quiz_server.py': [
    (344, 345, r'''                'name':row['nick'],'avatar':(row.get('avatar') if '/default.' not in (row.get('avatar') or '') else None) or player.get('avatar'),'portalId':row['id']}
'''),
    (465, 466, r''''''),
    (472, 473, r''''''),
    (837, 857, r''''''),
    (896, 897, r'''def mal_picture(nick, previous=None):
    for row in synced_roster():
        if (row.get('mal') or '').casefold()==nick.casefold() and row.get('avatar') and '/default.' not in row['avatar']:
            return row['avatar']
    try:
        req=urllib.request.Request('https://myanimelist.net/profile/'+urllib.parse.quote(nick,safe=''),headers={'User-Agent':'AniQuiz-local/3.29'})
        with urllib.request.urlopen(req,timeout=6) as res:
            html=res.read(1500000).decode('utf-8','replace')
        images=set(re.findall(r'https://cdn\.myanimelist\.net/s/common/userimages/[0-9a-f-]{36}_225w\?s=[0-9a-f]+',html))
        if len(images)==1:return images.pop()
        for tag in re.findall(r'<(?:meta|img)\b[^>]+>',html,re.I):
            if not re.search(r"""(?:property=["']og:image["']|itemprop=["']image["']|user-profile-image)""",tag,re.I):continue
            image=re.search(r"""https://cdn\.myanimelist\.net/(?:s/common/userimages/[0-9a-f-]{36}_225w|images/userimages/\d+\.(?:jpg|jpeg|png|gif|webp))(?:\?[a-zA-Z0-9&=_-]+)?(?=["'])""",tag.replace('&amp;','&'))
            if image:return image.group()
    except (OSError,ValueError):pass
    return previous

def fetch_mal_user(nick, refresh=False):
'''),
    (898, 899, r''''''),
    (901, 903, r''''''),
    (935, 935, r'''            if not cached['profile'].get('avatar') and time.time()-cached.get('avatar_checked',0)>3600:
                cached['profile']['avatar']=mal_picture(nick)
                cached['avatar_checked']=time.time()
                cache_file.write_text(json.dumps(cached,ensure_ascii=False),encoding='utf-8')
'''),
    (940, 979, r'''        source='public'
        entries=mal_public_entries(nick)
'''),
    (997, 998, r'''            'avatar': mal_picture(nick,cached_profile.get('avatar')), 'provider': 'MAL', 'malId': mal_uid,
'''),
    (1724, 1725, r'''                player = (fetch_mal_user(obj.get('nick'), obj.get('refresh') is True)
'''),
    (1740, 1744, r''''''),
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
