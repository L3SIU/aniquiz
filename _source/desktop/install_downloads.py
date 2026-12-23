"""AniQuiz V26. Use --check or --apply on the directory with library_store.py and quiz_library.py.
Stop AniQuiz first. Preserves settings, Excel, marks and media. Python 3.10+.
"""
import argparse, tempfile, shutil, os
from pathlib import Path
GUARD='# AniQuiz download guard v1\nimport csv, logging, threading\nfrom functools import lru_cache\n\n@lru_cache(maxsize=30000)\ndef _title(s):\n    return norm(re.split(r\'(?i)(?:^|[\\s(\\[])(?:feat(?:uring)?|ft)\\.?(?=\\s|:)\',s or \'\',1)[0])\n\n@lru_cache(maxsize=15000)\ndef _credits(s):\n    s=re.sub(r\'(?i)\\s+unknown\\s+vo(?:cal)?\\s*:.*\',\'\',s or \'\')\n    return frozenset(filter(None,map(norm,re.split(r\'(?i)\\s+(?:feat(?:uring)?|ft)\\.?\\s+|[&,、;×]\',s))))\n\ndef _signature(t):\n    return (set(filter(None,(_title(t.get(\'song\')),_title(t.get(\'songEn\'))))),\n            _credits(t.get(\'artist\')),t.get(\'animeId\'),norm(t.get(\'anime\')))\n\ndef _reason(x,y):\n    a,b,i,n=x;c,d,j,m=y\n    if not a or not c or not b or not d:return \'\'\n    same=i==j if i and j else n==m and n\n    common=a&c\n    if not same and not common:return \'\'\n    shared=b&d\n    if common and shared:return \'Tytuł lub tłumaczenie i wspólny wykonawca\' if same else \'Ten sam tytuł i wykonawca w innym anime\'\n    if common and any(min(len(u),len(v))>=4 and SequenceMatcher(None,u,v).ratio()>=.86 for u in b for v in d):\n        return \'Tytuł zgodny, możliwa literówka w nazwie wykonawcy\'\n    if same and common:return \'Ten sam tytuł w tym anime, sprawdź wykonawcę\'\n    if same and any(SequenceMatcher(None,u,v).ratio()>=.72 for u in a for v in c) and (\n            shared or any(SequenceMatcher(None,u,v).ratio()>=.72 for u in b for v in d)):\n        return \'Podobny tytuł i wykonawca w tym anime\'\n    return \'\'\n\ndef similar_candidates(server,rows,h,record,limit=5):\n    sig=_signature(record)\n    found=[]\n    for row in rows[1:]:\n        old=_row_summary(server,row,h)\n        old[\'songEn\']=str(row.get(h.get(\'Tłumaczenie EN\')) or \'\')\n        if not old[\'number\']:continue\n        reason=_reason(sig,_signature(old))\n        if reason:\n            found.append(dict(old,reason=reason))\n            if len(found)>=limit:break\n    return found\n\ndef _approved(record,matches):\n    record[\'_aqChecked\']=[m[\'number\'] for m in matches]\n\ndef _check_again(server,rows,h,record,dupe):\n    if dupe:return\n    matches=similar_candidates(server,rows,h,record,10)\n    blocked=[x for x in matches if x[\'number\'] not in record.get(\'_aqChecked\',[])]\n    if blocked:\n        _note(server,record,\'wstrzymano\',matches=blocked)\n        raise ValueError(\'Możliwy duplikat #\'+str(blocked[0][\'number\'])+\' · \'+blocked[0][\'reason\']+\'. Sprawdź ręcznie.\')\n\ndef _check_file(media,part):\n    size=part.stat().st_size\n    digest=fingerprint(part)\n    for path in media.rglob(\'*\'):\n        if (path.suffix.lower() in (\'.mp4\',\'.webm\') and path.stem.isdigit() and path.is_file()\n                and path.stat().st_size==size and fingerprint(path)==digest):\n            raise ValueError(\'Identyczny plik wideo jest już w bazie pod numerem \'+path.stem+\'.\')\n    return digest\n\n_loglock=threading.RLock()\ndef _event(record,kind,number=None,matches=(),digest=\'\'):\n    return dict(time=datetime.now().astimezone().isoformat(),event=kind,number=number,\n        song=record.get(\'song\'),artist=record.get(\'artist\'),anime=record.get(\'anime\'),animeId=record.get(\'animeId\'),\n        songEn=record.get(\'songEn\') or \'\',source=record.get(\'source\') or \'AnimeThemes\',theme=record.get(\'theme\'),\n        sha256=digest,similar=[str(m[\'number\']) for m in matches],id=uuid.uuid4().hex)\n\ndef _safe(v):\n    s=str(v if v is not None else \'\').replace(\'\\r\',\' \').replace(\'\\n\',\' \')\n    return "\'"+s if s.lstrip().startswith((\'=\',\'+\',\'-\',\'@\')) else s\n\ndef _log(server,e):\n    with _loglock:\n        day=server.DATA/\'download_history\'/e[\'time\'][:10]\n        day.mkdir(parents=True,exist_ok=True)\n        log=day/\'events.jsonl\'\n        if not log.exists() or e[\'id\'] not in log.read_text(encoding=\'utf8\'):\n            with log.open(\'a\',encoding=\'utf8\') as f:\n                f.write(json.dumps(e,ensure_ascii=False)+\'\\n\');f.flush();os.fsync(f.fileno())\n        if e[\'event\'] not in (\'pobrano\',\'uzupełniono\'):return\n        columns=[\'number\',\'song\',\'songEn\',\'artist\',\'anime\',\'animeId\',\'theme\',\'time\',\'event\',\'source\',\'sha256\',\'id\']\n        files=sorted(day.glob(\'utwory_*.csv\'))\n        path=files[-1] if files else day/\'utwory_0001.csv\'\n        if path.exists():\n            with path.open(encoding=\'utf-8-sig\',newline=\'\') as f:rows=list(csv.reader(f,delimiter=\';\'))\n            if any(row and row[-1]==e[\'id\'] for row in rows):return\n            if len(rows)>50:path=day/(\'utwory_%04d.csv\'%(int(path.stem.split(\'_\')[-1])+1))\n        with path.open(\'a\',encoding=\'utf-8-sig\',newline=\'\') as f:\n            writer=csv.writer(f,delimiter=\';\')\n            if not f.tell():writer.writerow(columns)\n            writer.writerow([_safe(e[k]) for k in columns]);f.flush();os.fsync(f.fileno())\n\ndef _note(server,*args,**kwargs):\n    try:_log(server,_event(*args,**kwargs))\n    except Exception:logging.exception(\'Błąd dziennika pobrań\')\n\ndef _publish_event(server,tx):\n    if \'aqEvent\' not in tx:return\n    try:_log(server,tx[\'aqEvent\'])\n    except Exception:\n        logging.exception(\'Nie zapisano CSV, ponowienie przy starcie\')\n        pending=server.DATA/\'download_history\'/\'pending\'\n        pending.mkdir(parents=True,exist_ok=True)\n        (pending/(tx[\'aqEvent\'][\'id\']+\'.json\')).write_text(json.dumps(tx[\'aqEvent\']),encoding=\'utf8\')\n\ndef _resume_log(server):\n    for p in (server.DATA/\'download_history\'/\'pending\').glob(\'*.json\'):\n        try:\n            _log(server,json.loads(p.read_text(encoding=\'utf8\')))\n            p.unlink()\n        except Exception:logging.exception(\'Nie udało się dokończyć eksportu historii\')\n\ndef review_pairs(items):\n    titles={};anime={}\n    for t in items:\n        sig=_signature(t)\n        candidates={}\n        for title in sig[0]:candidates.update(titles.get(title,{}))\n        candidates.update(anime.get(sig[2] or sig[3],{}))\n        for old,other in candidates.values():\n            reason=_reason(sig,other)\n            if reason:yield old,t,reason\n        k=id(t)\n        for title in sig[0]:titles.setdefault(title,{})[k]=(t,sig)\n        anime.setdefault(sig[2] or sig[3],{})[k]=(t,sig)\n\ndef review_excel(server):\n    rows,h=layout(server,Path(server.load_config()[\'excel_path\']))\n    items=[dict(_row_summary(server,r,h),songEn=r.get(h[\'Tłumaczenie EN\']) or \'\') for r in rows[1:] if r.get(h[\'Piosenka\'])]\n    folder=server.DATA/\'download_history\';folder.mkdir(parents=True,exist_ok=True)\n    path=folder/(\'kontrola_\'+datetime.now().strftime(\'%Y%m%d_%H%M%S_%f\')+\'.csv\')\n    with path.open(\'x\',encoding=\'utf-8-sig\',newline=\'\') as f:\n        writer=csv.writer(f,delimiter=\';\')\n        keys=[\'number\',\'song\',\'songEn\',\'artist\',\'anime\',\'animeId\']\n        writer.writerow([\'powód\']+[k+str(i) for i in [1,2] for k in keys])\n        for a,b,reason in review_pairs(items):\n            writer.writerow([reason]+[_safe(t.get(k)) for t in [a,b] for k in keys])\n    return path\n\ndef historic_imports(server):\n    rows,h=layout(server,Path(server.load_config()[\'excel_path\']))\n    groups={}\n    for row in rows[1:]:\n        note=str(row.get(h[\'Uwagi do nagrania\']) or \'\')\n        dates=re.findall(r\'(?:^|; )import (\\d{4}-\\d{2}-\\d{2}T[^;]+)\',note)\n        if not dates or not row.get(h[\'Piosenka\']):continue\n        rowdata=_row_summary(server,row,h)\n        rowdata.update(songEn=row.get(h[\'Tłumaczenie EN\']) or \'\',when=dates[-1],note=note)\n        groups.setdefault(dates[-1][:10],[]).append(rowdata)\n    base=server.DATA/\'download_history\'/\'rekonstrukcja\'/datetime.now().strftime(\'%Y%m%d_%H%M%S_%f\')\n    for day,entries in groups.items():\n        folder=base/day\n        folder.mkdir(parents=True,exist_ok=True)\n        keys=[\'number\',\'song\',\'songEn\',\'artist\',\'anime\',\'animeId\',\'when\',\'note\']\n        for start in range(0,len(entries),50):\n            with (folder/(\'import_%04d.csv\'%(1+start//50))).open(\'x\',encoding=\'utf-8-sig\',newline=\'\') as f:\n                out=csv.writer(f,delimiter=\';\');out.writerow(keys)\n                for t in entries[start:start+50]:out.writerow([_safe(t[k]) for k in keys])\n    return sum(map(len,groups.values()))\n'

def replace(s,a,b):
    if s.count(a)!=1:raise ValueError('Niezgodna wersja, sprawdź fragment: '+a[:90])
    return s.replace(a,b)

def storage(s):
    start=s.index('def similar_candidates(')
    end=s.index('def video_numbers(',start)
    if 'def ' in s[start+5:end]:raise ValueError('Inna struktura kontroli podobieństw')
    s=s[:start]+GUARD+'\n'+s[end:]
    s=replace(s,"if duplicate(server,rows,h,record):skipped+=1;continue",
        """if duplicate(server,rows,h,record):skipped+=1;continue
                possible=similar_candidates(server,rows,h,record)
                if possible:
                    _note(server,record,'wstrzymano metadane LAN',matches=possible)
                    skipped+=1;continue""")
    s=replace(s,"number=dupe or next_number(server,rows,h,media,allow_occupied=True)", """_check_again(server,rows,h,record,dupe)
        video_digest=_check_file(media,part)
        number=dupe or next_number(server,rows,h,media)""")
    s=replace(s,"'videoHash':fingerprint(part),'archivedFiles':[]}", """'videoHash':video_digest,'archivedFiles':[],
                'aqEvent':_event(record,'uzupełniono' if dupe else 'pobrano',number,digest=video_digest)}""")
    s=replace(s,"committed=True\n            journal.unlink", """committed=True
            _publish_event(server,tx)
            journal.unlink""")
    s=replace(s,"def recover(server):","def recover(server):\n    _resume_log(server)")
    s=replace(s,"        elif current==tx['before']:", "            _publish_event(server,tx)\n        elif current==tx['before']:")
    return s

def downloader(s):
    s=replace(s,"similar=store.similar_candidates(self.s,rows,h,record)\n        if similar and obj.get('confirmSimilar') is not True and not retry_id:", """similar=[] if dupe else store.similar_candidates(self.s,rows,h,record,10)
        store._approved(record,[])
        if similar and (_record is not None or retry_id or obj.get('confirmSimilar') is not True):
            store._note(self.s,record,'do decyzji',matches=similar)
            if _record is not None or retry_id:raise ValueError('Sprawdź ręcznie: '+similar[0]['reason']+' #'+str(similar[0]['number']))""")
    s=replace(s,"        with self.lock:\n            if sum(j['status']", "        store._approved(record,similar)\n        with self.lock:\n            if sum(j['status']")
    s=replace(s,"self.enqueue({'token':token,'confirmSimilar':True},_record=record)","self.enqueue({'token':token},_record=record)")
    s=replace(s,"""'song':song,'artist':artist,'confirmSimilar':True})
                    if result.get('duplicateWarning'):
                        result=self.enqueue({'token':variant['token'],'animeId':aid or theme.get('animeId'),'anime':anime or theme.get('anime'),
                            'song':song,'artist':artist,'confirmSimilar':True})""","""'song':song,'artist':artist})
                    if result.get('duplicateWarning'):
                        hit=result['matches'][0]
                        raise ValueError('Sprawdź ręcznie: '+hit['reason']+' #'+str(hit['number']))""")
    s=replace(s,"similar=store.similar_candidates(self.s,rows,h,record,10)\n        if similar and query", "similar=[] if exact else store.similar_candidates(self.s,rows,h,record,10)\n        if similar and query")
    s=replace(s,"        media=Path(config['media_dir']);media.mkdir(parents=True,exist_ok=True)\n        tempdir=media/'.oped_uploads'", "        store._approved(record,similar)\n        media=Path(config['media_dir']);media.mkdir(parents=True,exist_ok=True)\n        tempdir=media/'.oped_uploads'")
    s=replace(s,"                with open_remote(record['url'],60)", """                rows,h=store.layout(self.s,Path(config['excel_path']))
                dup=store.duplicate(self.s,rows,h,record)
                if dup and dup in store.video_numbers(media):raise ValueError('Wideo już istnieje #'+str(dup))
                store._check_again(self.s,rows,h,record,dup)
                with open_remote(record['url'],60)""")
    s=replace(s,"logging.exception('AnimeThemes import failed')","store._note(self.s,record,'błąd pobierania')\n                logging.exception('AnimeThemes import failed')")
    s=replace(s,"        for key in orphan_keys:\n            t=oldtracks.get(key,{})", """        archived_titles={}
        for gig in self.concerts.get('concerts',[]):
            for item in gig.get('setlist',[]) or []:
                if isinstance(item,dict) and item.get('trackKey') and item.get('song'):
                    archived_titles[item['trackKey']]=item
        for key in orphan_keys:
            t=oldtracks.get(key,{})
            if (not t.get('song') or t.get('song')=='Nierozpoznany utwór z wcześniejszej bazy') and key in archived_titles:
                t=dict(archived_titles[key],number=None)""")
    return s

def main():
    p=argparse.ArgumentParser()
    p.add_argument('folder',type=Path)
    g=p.add_mutually_exclusive_group(required=True)
    for k in ('check','apply','report'):g.add_argument('--'+k,action='store_true')
    a=p.parse_args();root=a.folder.resolve()
    if a.report:
        import sys
        sys.path.insert(0,str(root))
        import quiz_server,library_store
        print(library_store.review_excel(quiz_server))
        print('Wpisy z datą importu w Excelu:',library_store.historic_imports(quiz_server));return
    changes={}
    for name,patch,marker in [('library_store.py',storage,'# AniQuiz download guard v1'),('quiz_library.py',downloader,'store._approved(record,similar)')]:
        path=root/name
        if path.is_symlink():raise ValueError('Link do pliku: '+name)
        source=path.read_text(encoding='utf-8-sig')
        if marker in source:continue
        output=patch(source)
        compile(output,name,'exec')
        changes[path]=output
    if not changes:print('Poprawka jest już zainstalowana.');return
    if len(changes)!=2:raise ValueError('Wykryto niepełną instalację. Sprawdź kopię bezpieczeństwa.')
    if a.check:print('Zgodne punkty integracji. Bez zapisu.');return
    backup=Path(tempfile.mkdtemp(prefix='backup_downloads_',dir=root))
    for path in changes:shutil.copy2(path,backup/path.name)
    print('Kopia:',backup)
    try:
        for path,output in changes.items():
            tmp=backup/(path.name+'.new')
            tmp.write_text(output,encoding='utf8')
            os.replace(tmp,path)
    except BaseException:
        for path in changes:shutil.copy2(backup/path.name,path)
        raise
    print('Gotowe. Uruchom program ponownie. Dzienniki: DATA/download_history.')
if __name__=='__main__':main()
