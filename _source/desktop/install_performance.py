"""AniQuiz V26. Stop the app. Run with source directory and --check then --apply. Rebuild frozen Python programs separately."""
import argparse,os,shutil,tempfile
from pathlib import Path

def swap(s,old,new):
    if s.count(old)!=1:raise ValueError('Niezgodny kod, brak jednoznacznego miejsca: '+old[:90])
    return s.replace(old,new)

def frontend(s):
    s=swap(s,"const img=new Image();img.decoding='async';img.src=src;", """const img=new Image();img.decoding='async';img.fetchPriority='low';
 aqCovers.push({img,src});queueMicrotask(aqPumpCovers);""")
    s=swap(s,'function warmCover(track){',"""const aqCovers=[];
let aqCoverCount=0;
function aqPumpCovers(){
 while(aqCoverCount<2 && aqCovers.length){
  const {img,src}=aqCovers.shift();
  if(prefetchedCovers.get(src)!==img)continue;
  aqCoverCount++;
  img.onload=img.onerror=()=>{img.onload=img.onerror=null;aqCoverCount--;if(!img.naturalWidth&&prefetchedCovers.get(src)===img)prefetchedCovers.delete(src);aqPumpCovers();};
  img.src=src;
 }
}
function warmCover(track){""")
    s=swap(s," warmCover(g.current.track);\n g.upcoming.forEach(warmCover);",""" if(!aqRoundStart){
  warmCover(g.current.track);
  g.upcoming.forEach(warmCover);
 }""")
    s=swap(s,'function chooseTrack(reservedNumbers=[]){',"""// AQ fast rounds v1. Keep derived indexes outside session JSON.
let aqDrawCache=null;
function aqDrawIndex(pool){
 const old=aqDrawCache;
 if(old && old.pool===pool && old.size===pool.length && old.tracks===state.tracks &&
    old.trackCount===state.tracks.length && old.entries.length===state.players.length &&
    old.entries.every((e,i)=>e.p===state.players[i] && e.list===e.p.anime && e.length===e.list.length))return old.entries;
 const available=new Set(state.tracks.filter(trackPlayable).map(t=>t.animeId));
 const entries=state.players.map(p=>{
   const ids=new Set(p.anime.map(a=>a.id));
   let series=0;for(const id of ids)if(available.has(id))series++;
   return {p,list:p.anime,length:p.anime.length,series,tracks:pool.filter(t=>ids.has(t.animeId))};
 });
 aqDrawCache={pool,size:pool.length,tracks:state.tracks,trackCount:state.tracks.length,entries};
 return entries;
}
function chooseTrack(reservedNumbers=[]){""")
    a=s.index(' const remain=g.pool.filter',s.index('function chooseTrack('))
    b=s.index('const min=Math.min(...nums)',a)
    if 'p.anime.some(a=>a.id===t.animeId)' not in s[a:b] or 'availableSeriesCount(x.p)' not in s[a:b] or s[a:b].count('\n')!=4:
        raise ValueError('Inne zasady losowania')
    s=s[:a]+""" if(state.freeForAll){
   const remain=g.pool.filter(t=>!used.has(t.number));
   return remain.length?remain[Math.floor(Math.random()*remain.length)]:null;
 }
 const candidates=aqDrawIndex(g.pool).filter(x=>x.tracks.some(t=>!used.has(t.number)));
 if(!candidates.length)return null;
 const nums=candidates.map(x=>x.series);"""+s[b:]
    s=swap(s,'const items=candidates[idx].tracks;', 'const items=candidates[idx].tracks.filter(t=>!used.has(t.number));')
    s=swap(s,"prepareUpcomingTracks();state.screen='game';render();playClip(false);maybeSave();","prepareUpcomingTracks();state.screen='game';playClip(false);")
    s=swap(s,'prepareUpcomingTracks();render();playClip(false);maybeSave();','prepareUpcomingTracks();playClip(false);')
    s=swap(s,'function startGame(){const pool=', 'function startGame(){aqBeginRound();const pool=')
    s=swap(s,'function nextRound(){const g=', 'function nextRound(){aqBeginRound();const g=')
    s=swap(s,'function playClip(replay,resumeAt=null){',"""let aqRoundStart=0,aqTiming=null;
function aqBeginRound(){aqRoundStart=performance.now();aqTiming=null;}
video.addEventListener('playing',()=>{
 const t=aqTiming;
 if(!t||t.item!==state.game?.current)return;
 aqTiming=null;
 warmCover(t.item.track);
 (state.game.upcoming||[]).forEach(warmCover);
 const ms=Math.round(performance.now()-t.at);
 const sample={round:t.item.round,prepareMs:t.cpu,mediaMs:Math.max(0,ms-t.cpu),totalMs:ms};
 (window.aqTimes??=[]).push(sample);if(window.aqTimes.length>100)window.aqTimes.shift();
 if(ms>500)console.warn('AniQuiz: wolny start utworu',sample);
});
function playClip(replay,resumeAt=null){""")
    return swap(s," if(state.volumeNormalize||soundCtx)setupSoundForTrack(g.current.track,replay);",""" if(!replay&&aqRoundStart){aqTiming={item:g.current,at:aqRoundStart,cpu:Math.round(performance.now()-aqRoundStart)};aqRoundStart=0;}
 if(state.volumeNormalize||soundCtx)setupSoundForTrack(g.current.track,replay);""")

LAUNCH=r'''
# AQ launch modes v1
def aq_mode(args):
    opts=[m for m in ('local','lan','server') if '--'+m in args]
    if len(opts)>1:raise SystemExit('Wybierz jeden tryb AniQuiz.')
    if opts:return opts[0]
    if os.name!='nt' and not os.getenv('DISPLAY'):return 'local'
    try:
        import tkinter as tk
        win=tk.Tk()
    except Exception:
        if os.name!='nt':return 'local'
        import ctypes
        reply=ctypes.windll.user32.MessageBoxW(None,
            'Grać lokalnie na tym komputerze?\n\nTak — gra lokalna\nNie — serwer LAN dla laptopa\nAnuluj — zakończ','AniQuiz',0x23)
        return {6:'local',7:'server'}.get(reply)
    choice=[]
    def select(m):
        choice.append(m);win.destroy()
    win.title('AniQuiz');win.configure(bg='#191d24');win.resizable(False,False)
    box=tk.Frame(win,bg='#191d24',padx=28,pady=24);box.pack()
    tk.Label(box,text='AniQuiz',bg='#191d24',fg='#58e2ec',font=('Segoe UI',22,'bold')).pack(anchor='w')
    tk.Label(box,text='Jak chcesz uruchomić program?',bg='#191d24',fg='white',font=('Segoe UI',12)).pack(anchor='w',pady=(0,12))
    for mode,label,hint in [('local','Graj lokalnie','Gra i multimedia na tym komputerze.'),('server','Udostępnij w LAN','Graj z laptopa w tej samej sieci prywatnej.')]:
        btn=tk.Button(box,text=label,command=lambda m=mode:select(m),bg='#285eb5' if mode=='local' else '#354359',fg='white',activebackground='#407cd2',activeforeground='white',relief='flat',pady=8,font=('Segoe UI',12,'bold'))
        btn.pack(fill='x')
        btn.bind('<Return>',lambda e,b=btn:b.invoke())
        if mode=='local':btn.focus_set()
        tk.Label(box,text=hint,bg='#191d24',fg='#c8d2df',font=('Segoe UI',10)).pack(anchor='w',pady=(4,14))
    win.bind('<Escape>',lambda e:win.destroy())
    win.mainloop()
    return choice[0] if choice else None

def aq_host_info(server,addresses):
    import ctypes
    urls='\n'.join('http://'+a+':'+str(server.server_address[1])+'/' for a in addresses)
    msg='Na laptopie otwórz w przeglądarce:\n'+(urls or 'Adres IPv4 stacjonarki i port '+str(server.server_address[1]))+'\n\nKod LAN: '+LAN_ACCESS_CODE+'\n\nZostaw to okno otwarte na czas gry.\nCzy zakończyć udostępnianie?'
    while ctypes.windll.user32.MessageBoxW(None,msg,'AniQuiz • Serwer LAN',0x124)!=6:
        time.sleep(.2)
    server.shutdown()
'''

def backend(s):
    s=swap(s,"def main():\n    global LAN_MODE, LAN_ACCESS_CODE\n    LAN_MODE = '--lan' in sys.argv[1:]",LAUNCH+"""
def main():
    global LAN_MODE, LAN_ACCESS_CODE
    mode=aq_mode(sys.argv[1:])
    if not mode:return
    LAN_MODE=mode in ('server','lan')""")
    s=swap(s,'    threading.Timer(0.9, lambda: webbrowser.open(url)).start()',"""    if mode!='server':
        threading.Timer(0.9,lambda:webbrowser.open(url)).start()
    elif os.name=='nt':
        threading.Thread(target=aq_host_info,args=(server,addresses),daemon=True).start()""")
    s=swap(s,'def read_session():','AQ_SESSION_LOCK=threading.RLock()\n\ndef read_session():')
    for prefix in ["    with LOCK:\n        current = read_session()", "    with LOCK:\n        payload = read_session()", "if path == '/api/session':\n            with LOCK:"]:
        s=swap(s,prefix,prefix.replace('with LOCK:', 'with AQ_SESSION_LOCK:'))
    s=swap(s,'        current = read_session()\n        # The latest',"""        previous_bytes=None
        try:
            raw=SESSION.read_bytes()
            current=json.loads(raw)
            if isinstance(current,dict):previous_bytes=raw
            else:current=read_session()
        except (OSError,ValueError):current=read_session()
        # The latest""")
    s=swap(s,"""            if SESSION.exists() and current:
                # Do not overwrite a valid backup with a corrupted primary.
                try:
                    previous_bytes = SESSION.read_bytes()
                    valid_previous = isinstance(json.loads(previous_bytes), dict)
                except (OSError, ValueError):
                    valid_previous = False
                if valid_previous:""","""            if previous_bytes is not None and current:
                if previous_bytes:""")
    s=swap(s,"""            if previous_bytes is not None and current:
                if previous_bytes:
                    old_tmp = SESSION_BACKUP.with_suffix('.tmp')
                    try:
                        old_tmp.write_bytes(previous_bytes)
                        old_tmp.replace(SESSION_BACKUP)
                    finally:
                        old_tmp.unlink(missing_ok=True)""","""            if previous_bytes is not None and current:
                old_tmp = SESSION_BACKUP.with_suffix('.tmp')
                try:
                    old_tmp.write_bytes(previous_bytes)
                    old_tmp.replace(SESSION_BACKUP)
                finally:
                    old_tmp.unlink(missing_ok=True)""")
    # Publish both file maps atomically after a successful library rebuild.
    s=swap(s,"_library = {'songs': [], 'stats': {}, 'files': {}, 'info': []}","_library = {'songs': [], 'stats': {}, 'files': {}, 'info': []}\nAQ_MEDIA=({}, {})")
    s=swap(s,'        _library.update(result)','        _library.update(result)\n        global AQ_MEDIA\n        AQ_MEDIA=(result["files"],result["karaoke_files"])')
    s=swap(s,"                with LOCK:\n                    filepath = (_library.get('karaoke_files') or {}).get(number)","                filepath = AQ_MEDIA[1].get(number)")
    s=swap(s,"            with LOCK:\n                filepath = (_library.get('files') or {}).get(number)","            filepath = AQ_MEDIA[0].get(number)")
    return s

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('folder',type=Path)
    group=parser.add_mutually_exclusive_group(required=True)
    for op in ('check','apply'):group.add_argument('--'+op,action='store_true')
    args=parser.parse_args();root=args.folder.resolve()
    out={}
    for name,patch,marker in [('quiz_server.py',backend,'# AQ launch modes v1'),('web/app.js',frontend,'// AQ fast rounds v1')]:
        path=root/name
        if path.is_symlink() or not path.resolve().is_relative_to(root):raise ValueError('Sprawdź ścieżkę '+name)
        source=path.read_text(encoding='utf-8-sig')
        if marker in source:continue
        output=patch(source)
        if name.endswith('.py'):compile(output,name,'exec')
        out[path]=output
    if not out:print('Zainstalowano wcześniej.');return
    if len(out)!=2:raise ValueError('Niepełna aktualizacja. Sprawdź kopię bezpieczeństwa.')
    if args.check:print('Zgodne punkty integracji. Bez zapisu.');return
    backup=Path(tempfile.mkdtemp(prefix='backup_performance_',dir=root))
    for path in out:shutil.copy2(path,backup/path.name)
    print('Kopia:',backup)
    try:
        for path,body in out.items():
            tmp=backup/(path.name+'.new')
            tmp.write_text(body,encoding='utf-8')
            os.replace(tmp,path)
    except BaseException:
        for path in out:shutil.copy2(backup/path.name,path)
        raise
    print('Gotowe. Jeśli używasz spakowanego EXE, przebuduj wydanie portable.')
if __name__=='__main__':main()
