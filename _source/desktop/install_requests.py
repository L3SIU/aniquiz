"""AniQuiz: aktualizacja kolejki portalu, bez sieci i bez modyfikacji danych.
Zamknij program. Uruchom py -3 install_requests.py <folder z START_QUIZ.bat> --check
i po sprawdzeniu wersji powtórz z --apply. Wymaga Pythona 3.10+.
"""
import argparse, hashlib, os, shutil, tempfile
from pathlib import Path

BEFORE = {'aq_requests.py': None, 'web/library_ui.js': '3391b116000556ee0850f0dda7a33d8a5a82cc83d19a9e3ba74a568167e5f8d9', 'quiz_server.py': '5f65658670b336a3ed2c153e5d931265487d8095b3f52da4c7e094397de40de2'}
AFTER = {'aq_requests.py': '790b93d6ad06a5e05f5e2181f6a336a3ba1d553ea7f19043b2ef6ce8a0f4aa15', 'web/library_ui.js': '80e66225ca9c8882319dc203d348d29261922fe9cd5efe08eb7bc97a30b61723', 'quiz_server.py': 'fce6cbb45a0f0000d27717fb1b63e743b00cb295256badf381d140ae254484e2'}
CHANGES = [
    (304, 304, r'''from aq_requests import RequestQueue
_queue_guard = threading.Lock()
_queue_instance = None
_queue_config = None

def portal_queue(config):
    global _queue_instance, _queue_config
    url,key,secret=identity=tuple(config.get(k) for k in ('api_url','publishable_key','sync_secret'))
    if not all(identity):return None
    with _queue_guard:
        if _queue_config!=identity:
            def call(body):
                request=urllib.request.Request(url,data=json.dumps(body).encode(),headers={
                    'Content-Type':'application/json','apikey':key,'x-aniquiz-sync-key':secret})
                with urllib.request.urlopen(request,timeout=15) as result:
                    return json.loads(result.read(18000001))
            project=hashlib.sha256(url.encode()).hexdigest()[:20]
            _queue_instance=RequestQueue(DATA/('portal_requests_'+project+'.json'),call)
            _queue_config=identity
        return _queue_instance

'''),
    (322, 323, r'''                queue=portal_queue(config)
                try:
                    queue.accept_sync(cloud)
                except Exception:
                    queue.failed()
                    logging.warning('Nie udało się zapisać kolejki zgłoszeń.')
                normalized={k:v for k,v in cloud.items() if k not in ('requests','requests_error')}
'''),
    (361, 361, r'''            portal_queue(config).failed()
'''),
    (1275, 1275, r'''    def portal_requests(self,refresh=False):
        port=self.server.server_address[1]
        if (self.client_address[0] not in ('127.0.0.1','::1') or
            self.headers.get('Host') not in (f'127.0.0.1:{port}',f'localhost:{port}',f'[::1]:{port}') or
            self.headers.get('Sec-Fetch-Site') not in (None,'same-origin','none')):
            return self.json_response({'error':'Tylko na komputerze prowadzącego.'},403)
        queue=portal_queue(online_sync_config())
        if queue is None:return self.json_response({'configured':False})
        return self.json_response({'configured':True,**queue.read(refresh)})

'''),
    (1326, 1326, r'''        if path == '/api/online/requests':return self.portal_requests()
'''),
    (1585, 1585, r'''            if parsed.path == '/api/online/requests':return self.portal_requests(True)
'''),
]
UI = r'''
// Append to library_ui.js. No sync credentials leave the local Python backend.
;(() => {
 if(!['127.0.0.1','localhost','[::1]'].includes(location.hostname))return
 let queue=null, error='', busy=false
 const path='/api/online/requests'
 function mount(){
   if(state.screen!=='downloads')return
   const target=document.querySelector('.online-track-diff')||document.getElementById('themesSearchForm')?.closest('section')
   if(!target||document.getElementById('aq-requests'))return
   const panel=document.createElement('section')
   panel.className='panel';panel.id='aq-requests'
   target.before(panel);paint()
 }
 function paint(){
   const panel=document.getElementById('aq-requests')
   if(!panel)return
   const node=(name,text,style='')=>{const el=document.createElement(name);el.className=style;el.textContent=text;return el}
   const head=node('div','','panel-header'),refresh=node('button','Odśwież','subtle-btn')
   refresh.disabled=busy;refresh.onclick=()=>load(true)
   head.append(node('strong','Zgłoszenia z AniQuiz · '+(queue?.tracks.length??'…'),'panel-title'),refresh)
   panel.replaceChildren(head)
   if(error)panel.append(node('p',error,'note'))
   if(!queue)return
   if(!queue.tracks.length)panel.append(node('p','Brak utworów do sprawdzenia.','note'))
   for(const t of queue.tracks){
     const line=node('div','','panel-header'),label=node('div','')
     label.append(node('strong',t.song_title||t.subject),node('p',[t.anime_title,t.artist,t.details].filter(Boolean).join(' · '),'note'))
     const find=node('button','Wybierz do pobrania','btn-primary')
     find.onclick=async()=>{
       if(downloads.searching||downloads.loading)return
       const query=(t.anime_title||t.song_title||t.subject||'').trim()
       const box=document.getElementById('themesQuery')
       if(!box||!query)return
       box.value=query
       downloads.detail=null;downloads.results=[]
       await searchThemes(1)
       if(state.screen!=='downloads'||downloads.query!==query)return
       const matches=downloads.results.filter(a=>tidySearch(a.name)===tidySearch(t.anime_title))
       if(matches.length===1&&matches[0].slug){
         await openThemeAnime(matches[0].slug)
         if(state.screen!=='downloads')return
         const hits=(downloads.detail?.tracks||[]).map((song,i)=>({song,i})).filter(({song})=>
           t.song_title&&tidySearch(song.song)===tidySearch(t.song_title)&&(!t.artist||tidySearch(song.artist)===tidySearch(t.artist)))
         if(hits.length===1){
           const action=document.querySelector('[data-theme-download="'+hits[0].i+'"]')
           if(action&&!action.disabled){action.scrollIntoView({block:'center'});action.focus();return}
         }
       }
       document.getElementById('themesResults')?.scrollIntoView({block:'start'})
     }
     line.append(label,find);panel.append(line)
   }
   if(queue.other.length){
     const other=node('details','')
     other.append(node('summary','Korekty i pozostałe zgłoszenia · '+queue.other.length))
     for(const t of queue.other)other.append(node('p',[t.subject,t.details].filter(Boolean).join(' — ')))
     panel.append(other)
   }
 }
 async function load(refresh=false){
   if(busy)return
   const before=JSON.stringify([queue,error])
   busy=true;if(refresh)paint()
   try{
     const r=await api(path,refresh?{}:undefined)
     if(r.configured===false){queue=null;error='Skonfiguruj synchronizację online w ustawieniach programu.';return}
     if(!r.requests){queue=null;error='Oczekiwanie na synchronizację. Możesz też kliknąć „Odśwież”.';return}
     if(!r.requests||r.requests.version!==1||!Array.isArray(r.requests.tracks)||!Array.isArray(r.requests.other))throw Error()
     queue=r.requests;error=r.stale?'Tryb offline · ostatnia zapisana kolejka.':''
   }catch{error='Nie można odświeżyć zgłoszeń. Sprawdź synchronizację online.'}
   finally{busy=false;mount();if(refresh||before!==JSON.stringify([queue,error]))paint()}
 }
 new MutationObserver(mount).observe(document.querySelector('.main')||document.body,{subtree:true,childList:true})
 let visible=false
 setInterval(()=>{
   const open=state.screen==='downloads'&&!document.hidden
   if(open&&(!visible||Date.now()-last>=10000)) {last=Date.now();load()}
   visible=open
 },1000)
 let last=0
 mount();load()
})()
'''
QUEUE = r'''"""Feed the local, administrator-only download view from the existing sync client."""
from pathlib import Path
from threading import Lock
import json
import os
import tempfile

def validate(pack):
    if not isinstance(pack, dict) or pack.get('version') != 1:
        raise ValueError('Nieznana wersja paczki')
    result = {'version': 1}
    seen = set()
    for group in ('tracks', 'other'):
        rows = pack.get(group)
        if not isinstance(rows, list) or len(rows) > 10000:
            raise ValueError('Niepoprawna kolejka')
        result[group] = []
        for row in rows:
            if not isinstance(row, dict) or not isinstance(row.get('request_id'), str) or not row['request_id']:
                raise ValueError('Brak identyfikatora')
            if (row.get('request_type') == 'track_missing') != (group == 'tracks'):
                raise ValueError('Błędna grupa')
            if row['request_id'] in seen:
                continue
            seen.add(row['request_id'])
            result[group].append({k: row[k] for k in ('request_id','request_type','created_at','subject','details','track_key','concert_id','anime_title','song_title','artist') if isinstance(row.get(k),str)})
    return result

class RequestQueue:
    def __init__(self, path, sync_call):
        self.path = Path(path)
        self.call = sync_call
        self.lock = Lock()
        self.latest = None

    def _save(self, response):
        pack = validate(response['requests'])
        if self.latest==pack: return {"requests":pack,"stale":False}
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile('w', encoding='utf8', dir=self.path.parent, delete=False) as f:
            tmp = Path(f.name)
            try:
                json.dump(pack,f,ensure_ascii=False)
                f.flush()
                os.fsync(f.fileno())
            except Exception:
                f.close()
                tmp.unlink(missing_ok=True)
                raise
        try:
            os.replace(tmp,self.path)
        finally:
            tmp.unlink(missing_ok=True)
        self.latest = pack
        return {'requests':pack,'stale':False}

    def accept_sync(self, response):
        with self.lock:
            if response.get('requests') is not None:
                return self._save(response)
            self.latest=None
            return self._offline()

    def _offline(self):
        try:
            pack = self.latest or validate(json.loads(self.path.read_text(encoding='utf8')))
        except (ValueError,TypeError,OSError):
            pack = None
        return {'requests':pack,'stale':True}


    def read(self, refresh=False):
        with self.lock:
            if refresh:
                try:
                    return self._save(self.call({'action':'sync_requests'}))
                except Exception:
                    self.latest=None
            if self.latest is not None:
                return {'requests':self.latest,'stale':False}
            return self._offline()

    def failed(self):
        with self.lock:
            self.latest=None
'''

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
        print('Kolejka jest już zainstalowana.')
        return
    mismatch=[k for k in BEFORE if digest(original[k])!=BEFORE[k]]
    if mismatch:
        raise SystemExit('Inna wersja, nic nie zmieniono. Scal zmiany lokalnie: '+', '.join(mismatch))
    lines=original['quiz_server.py'].decode().splitlines(True)
    for i,j,body in reversed(CHANGES):
        lines[i:j]=[body]
    result={'aq_requests.py':QUEUE.encode(),'web/library_ui.js':original['web/library_ui.js']+UI.encode(),
            'quiz_server.py':''.join(lines).encode()}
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
    print('Gotowe. Uruchom AniQuiz i otwórz Pobierz utwory.')

if __name__=='__main__':main()
