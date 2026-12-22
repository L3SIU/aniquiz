"""AniQuiz: profile graczy, MAL i odhaczanie zgłoszeń, bez sieci i bez modyfikacji danych.
Zamknij program. Uruchom py -3 install_profiles.py <folder z START_QUIZ.bat> --check
i po sprawdzeniu wersji powtórz z --apply. Wymaga Pythona 3.10+.
"""
import argparse, hashlib, os, shutil, tempfile
from pathlib import Path

BEFORE = {'aq_requests.py': '790b93d6ad06a5e05f5e2181f6a336a3ba1d553ea7f19043b2ef6ce8a0f4aa15', 'web/library_ui.js': '80e66225ca9c8882319dc203d348d29261922fe9cd5efe08eb7bc97a30b61723', 'web/app.js': '0fb73b97d673179f67ecf03fc6a520376ebe01abc36f3c151da6af8612d891fa', 'quiz_library.py': 'b74e605426f3fb8b4adb129b27772c21f3108539375d12bf2fe4d2baf85d4dcd', 'quiz_server.py': 'fce6cbb45a0f0000d27717fb1b63e743b00cb295256badf381d140ae254484e2'}
AFTER = {'aq_requests.py': '2c6451e10ac0d25c385f4ed49ca9d05b91750c3ddb50ba5bd0161ab54e00daad', 'web/library_ui.js': '8f4f7e4eed6de51c25166b48705e77b4bbf01f17aadd71cea3da8d1121e29b68', 'web/app.js': 'b43dac362f109d6ce1e4253e9a3b0cb23007a45f346dd15916fdc4d4b984f37c', 'quiz_library.py': 'be9b6a13ce5947d9d20986dc212e8beb24fcfa8be079b05619f177a3357fdba8', 'quiz_server.py': '43ca5d7e1505ba3cdb6dc7dc8881654611ba18bf428506f210de9c1c0d2569eb'}
CHANGES = {
'aq_requests.py': [
    (85, 85, r'''
    def resolve(self, request_id):
        with self.lock:
            current=self._offline()['requests']
            if not current or not any(t['request_id']==request_id for t in current['tracks']):
                raise ValueError('Odśwież zgłoszenia.')
            response=self.call({'action':'sync_resolve_track','request_id':request_id})
            if response.get('ok') is not True or response.get('request_id')!=request_id:
                raise ValueError('Brak potwierdzenia.')
            return self._save(response)
'''),
],
'web/library_ui.js': [
    (493, 494, r'''     const done=node('button','✓ Pobrano','subtle-btn')
     done.title='Zamknij to zgłoszenie w portalu'
     done.onclick=async()=>{
       if(busy)return
       busy=true;done.disabled=true;done.textContent='Zapisywanie…'
       try{
         const r=await api('/api/online/resolve-track',{request_id:t.request_id})
         if(!r.requests)throw Error()
         queue=r.requests;error=''
       }catch{error='Nie potwierdzono zmiany. Odśwież listę lub sprawdź połączenie.'}
       finally{busy=false;paint()}
     }
     const actions=node('div','','input-row')
     actions.append(done,find);line.append(label,actions);panel.append(line)
'''),
    (525, 525, r'''
;(()=>{
 if(!['127.0.0.1','localhost','[::1]'].includes(location.hostname))return
 let rows=[],term='',loading=false,last=0,notice='Oczekiwanie na synchronizację…'
 function mount(){
   if(state.screen!=='players'||!$('addForm')||$('portalRoster'))return
   const panel=document.createElement('details')
   panel.id='portalRoster';panel.className='panel';panel.open=!!term
   panel.innerHTML='<summary style="cursor:pointer;font-weight:700"></summary><input class="input-base" type="search" placeholder="Nick, alias, AniList lub MAL" style="width:100%;margin:12px 0"><div style="max-height:340px;overflow:auto"></div>'
   $('addForm').before(panel)
   const input=panel.querySelector('input');input.value=term
   input.oninput=()=>{term=input.value;paint()}
   paint()
 }
 function paint(){
   const panel=$('portalRoster');if(!panel)return
   panel.querySelector('summary').textContent='Profile z AniQuiz · '+rows.length
   const list=panel.lastElementChild;list.replaceChildren()
   const norm=x=>tidySearch(x).replace(/ł/g,'l').replace(/\s/g,'')
   for(const p of rows){
     if(!norm([p.nick,p.anilist,p.mal,...p.aliases||[]].join(' ')).includes(norm(term)))continue
     const line=document.createElement('div');line.className='panel-header'
     const link=document.createElement('a');link.textContent=p.nick;link.style.color='var(--accent)'
     link.href='https://aniquiz.pl/randomizer/?profil&player='+encodeURIComponent(p.id);link.target='_blank';link.rel='noreferrer'
     const label=document.createElement('div');label.append(link)
     const aliases=document.createElement('div');aliases.className='note';aliases.textContent=(p.aliases||[]).join(' · ')
     label.append(aliases);line.append(label)
     for(const [provider,name] of [['ANILIST',p.anilist],['MAL',p.mal]]){
       if(!name)continue
       const btn=document.createElement('button');btn.className='subtle-btn';btn.type='button'
       btn.textContent='+ '+(provider==='MAL'?'MAL':'AniList')+' · '+name
       btn.onclick=()=>addPlayer(name,false,-1,provider,$('malClientId')?.value||state.config?.mal_client_id||'')
       line.append(btn)
     }
     list.append(line)
   }
   if(!list.children.length)list.textContent=rows.length?'Brak dopasowań':notice
 }
 async function refresh(){
   if(loading||state.screen!=='players'||Date.now()-last<10000)return
   last=Date.now();loading=true
   try{
     const r=await api('/api/online/profiles')
     rows=(r.profiles||[]).sort((a,b)=>a.nick.localeCompare(b.nick,'pl'))
     notice='Brak profili. Sprawdź synchronizację online.'
   }catch{notice='Nie można odczytać profili.'}
   finally{loading=false;paint()}
 }
 new MutationObserver(mount).observe(document.querySelector('.main')||document.body,{childList:true,subtree:true})
 mount();refresh();setInterval(refresh,2500)
})()
'''),
],
'web/app.js': [
    (932, 933, r''' if(b.dataset.refresh!==undefined){let i=Number(b.dataset.refresh);if(state.players[i])addPlayer(state.players[i].sourceUsername||state.players[i].name,true,i,state.players[i].provider||'ANILIST',state.config?.mal_client_id||'');return}
'''),
],
'quiz_library.py': [
    (730, 731, r'''        for row in getattr(self.s,'synced_roster',lambda:[])():
            uid=row.get('player_id')
            if uid:
                player({'id':uid,'name':row['nick'],'avatar':row.get('avatar') or '',
                        'provider':'ANILIST' if row.get('anilist') else 'MAL',
                        'sourceUsername':row.get('anilist') or row.get('mal') or ''})
        for uid in self.removed_users | {"229984","686702","-2013739830"}:users.pop(str(uid),None)
'''),
    (744, 745, r'''            if str(uid) in excluded or str(uid) in self.removed_users | {"229984","686702","-2013739830"}:continue
'''),
    (756, 757, r'''        for uid in self.removed_users | {"229984","686702","-2013739830"}:users.pop(str(uid),None);marks.pop(str(uid),None)
'''),
],
'quiz_server.py': [
    (325, 325, r'''def roster_path(config):
    project=hashlib.sha256(config['api_url'].encode()).hexdigest()[:20]
    return DATA/('portal_profiles_'+project+'.json')

def synced_roster():
    config=online_sync_config()
    if not all(config.get(k) for k in ('api_url','publishable_key','sync_secret')):return []
    try:
        roster=json.loads(roster_path(config).read_text(encoding='utf-8'))
        return roster if isinstance(roster,list) else []
    except (ValueError,OSError):return []

def linked_player(player,provider,handle):
    for row in synced_roster():
        key='mal' if provider=='MAL' else 'anilist'
        if not row.get(key) or row[key].casefold()!=str(handle).strip().casefold():continue
        if provider=='ANILIST' and row.get('player_id') and player['id']!=row['player_id']:
            raise ValueError('Identyfikator AniList nie zgadza się z profilem.')
        return {**player,'id':row.get('player_id') or player['id'],'sourceUsername':row[key],
                'name':row['nick'],'avatar':row.get('avatar') or player.get('avatar'),'portalId':row['id']}
    return player

'''),
    (345, 345, r'''                    if isinstance(cloud.get('profiles'),list):
                        path=roster_path(config)
                        path.parent.mkdir(parents=True,exist_ok=True)
                        content=json.dumps(cloud['profiles'],ensure_ascii=False,sort_keys=True)
                        if not path.exists() or path.read_text(encoding='utf-8')!=content:
                            temp=path.with_suffix('.tmp')
                            temp.write_text(content,encoding='utf-8')
                            temp.replace(path)

'''),
    (897, 906, r'''        # A missing MAL mapping should not invalidate the other 49 results.
        for start in range(0,len(mal_ids),50):
            batch=mal_ids[start:start+50]
            data=graphql('query($ids:[Int]) { Page(page:1,perPage:50) { media(idMal_in:$ids,type:ANIME) { id idMal } } }',{'ids':batch})
            for media in (data.get('Page') or {}).get('media') or []:
                mid=as_int(media.get('idMal'))
                if mid in batch and as_int(media.get('id')):mapping[mid]=int(media['id'])
            if start+50<len(mal_ids):time.sleep(2.1)
'''),
    (1303, 1304, r'''    def portal_requests(self,refresh=False,resolve=None,profiles=False):
'''),
    (1309, 1309, r'''        if profiles:return self.json_response({'profiles':synced_roster()})
'''),
    (1311, 1311, r'''        if resolve is not None:
            if not isinstance(resolve,str) or not re.fullmatch('[0-9a-f-]{36}',resolve):
                return self.json_response({'error':'Nieprawidłowe zgłoszenie.'},400)
            try:
                with ONLINE_SYNC_LOCK:
                    result=queue.resolve(resolve)
            except Exception:
                return self.json_response({'error':'Brak potwierdzenia z portalu. Odśwież listę i spróbuj ponownie.'},502)
            return self.json_response(result)
'''),
    (1364, 1364, r'''        if path == '/api/online/profiles':return self.portal_requests(profiles=True)
'''),
    (1624, 1624, r'''            if parsed.path == '/api/online/resolve-track':return self.portal_requests(resolve=obj.get('request_id','') if isinstance(obj,dict) else '')
'''),
    (1632, 1633, r'''                return self.json_response({'player': linked_player(player,provider,obj.get('nick'))})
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
