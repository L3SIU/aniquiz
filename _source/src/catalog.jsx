import {Insights,DateEditor,when,byDate} from './insights'
import * as R from 'react'
import {useState,useMemo} from 'react'
import {find,index} from './search.mjs'
const blank={q:'',artist:'',city:'',event:'',year:'',anime:'',title:'',att:'',mark:'',saved:false}
const marks=[['','Wszystkie'],['heart','Serduszka'],['ticket','Bilety koncertowe'],['any','Serce lub bilet'],['both','Serce i bilet'],['none','Bez oznaczeń']]
const uniq=arr=>[...new Set(arr.filter(Boolean))].sort((a,b)=>String(a).localeCompare(String(b),'pl',{numeric:true}))
function exportRows(rows){
 const url=URL.createObjectURL(new Blob([JSON.stringify(rows.map(t=>({track_key:t.id,title:t.title,artist:t.artist,anime:t.anime,heart:t.heart,concert:t.ticket})),null,2)],{type:'application/json'}))
 const a=document.createElement('a');a.href=url;a.download='AniQuiz-utwory.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
}
export default function Catalog({data,mode,people=[],player,setPlayer,heart,attend,save,busy,changeDate}){
 const args=new URLSearchParams(location.search), panel=!mode&&args.get('panel'),gig=!mode&&args.get('gig')
 const [selected,open]=useState(null)
 const [stats,toggle]=useState(panel==='hearts')
 const [expanded,expand]=useState(false)
 const [view,setView]=useState(panel==='dates'||gig?'dates':'songs'),[f,set]=useState({...blank,...(gig?{eventId:gig}:panel==='hearts'?{mark:'heart'}:panel==='dates'?{att:'yes'}:panel==='saved'&&!data.readonly?{saved:true}:{})}),[max,limit]=useState(40),[sort,order]=useState(panel==='dates'?'year':'default')
 const concerts=(mode||view)==='dates',saved=data.saved||new Set()
 const key='aq-titles-'+(window.aqTitleUser||'guest')
 const read=()=>{try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}}
 const [pref,setPref]=useState(read)
 R.useEffect(()=>{const refresh=()=>setPref(read());window.addEventListener('aq-titles',refresh);return ()=>window.removeEventListener('aq-titles',refresh)},[key])
 function titlePref(field,value){
  const next={...pref,[field]:value};setPref(next)
  try{localStorage.setItem(key,JSON.stringify(next));window.dispatchEvent(new Event('aq-titles'))}catch{}
 }
 const all=useMemo(()=>index(data,pref),[data,pref]),{songs,dates}=all
 const rows=find(all,f,concerts,saved)
 R.useEffect(()=>{if(gig){const c=dates.find(d=>d.id===gig);if(c)open(c)}},[])
 if(sort!=='default')rows.sort((a,b)=>sort==='year'?byDate(a,b):sort==='old'?Number(a.year)-Number(b.year)||(!a.day- !b.day)||(a.day||'').localeCompare(b.day||''):String(a[sort]||'').localeCompare(String(b[sort]||''),'pl',{numeric:true}))
 const update=patch=>{set({...f,...patch});limit(40)}
 function goto(tab,patch={},scroll=false){setView(tab);set({...blank,...patch});order(tab==='dates'?'year':'default');limit(tab==='dates'?Infinity:40)
 if(scroll)requestAnimationFrame(()=>document.querySelector('.catalog .aqtabs')?.scrollIntoView?.({block:'start'}))}
 function field(k,name,values,placeholder='Wszystkie'){
  const list=k+'-'+(mode||'profile')
  return <label>{name}<input type="search" value={f[k]} list={values?list:undefined} placeholder={placeholder} onChange={e=>update({[k]:e.target.value})}/>{values&&<datalist id={list}>{uniq(values).map(v=><option key={v} value={v}/>)}</datalist>}</label>
 }
 function select(k,label,options){return <label>{label}<select value={f[k]} onChange={e=>update({[k]:e.target.value})}>{options.map(([v,n])=><option value={v} key={v}>{n}</option>)}</select></label>}
 function like(t){if(!t.id||!heart)return null
  const on=data.myHearts?data.myHearts.has(t.id):t.heart
  return <button className="like" disabled={busy} aria-pressed={!!on} aria-label={(on?'Usuń serduszko · ':'Dodaj serduszko · ')+t.title} title={on?'Usuń moje serduszko':'Dodaj do moich serduszek'} onClick={()=>heart(t.id,!on)}>{on?'♥':'♡'}</button>
 }
 const totals=[['Serduszka',songs.filter(t=>t.heart).length,'songs',{mark:'heart'}],[data.readonly?'Koncerty':'Moje koncerty',dates.filter(c=>c.attended).length,'dates',{att:'yes'}]]
 return <div className="catalog">
 {selected&&<window.AniPlus.Setlist key={selected.id} R={R} c={selected} readonly={data.readonly} close={()=>open(null)}/>}
 {!mode&&<><div className="counts pair">{totals.map(([name,n,v,patch])=><button key={name} aria-expanded={patch.mark?stats:undefined} onClick={()=>{if(patch.mark)toggle(!stats);else toggle(false);goto(v,patch,!patch.mark)}}><strong>{n}</strong>{name}{patch.mark?(stats?" ↑":" ↓"):""}</button>)}</div>
 {!data.readonly&&heart&&<a className="spotLink" href="?profil&amp;panel=spotify">♥ Importuj ze Spotify</a>}<Insights {...{songs,dates,data,goto,stats,toggle}}/><div className="aqtabs"><button className={!concerts?'chosen':''} onClick={()=>goto('songs',{q:f.q})}>Utwory</button><button className={concerts?'chosen':''} onClick={()=>goto('dates',{q:f.q})}>Koncerty</button></div></>}
 <details className="encore"><summary>Język tytułów · {pref.song==='original'?'oryginalne utwory':'utwory po angielsku'} · {pref.anime==='original'?'anime w romaji':pref.anime==='pl'?'anime po polsku':'anime po angielsku'}</summary>
 <div className="actions"><label>Utwory<select value={pref.song||'en'} onChange={e=>titlePref('song',e.target.value)}><option value="en">Angielskie</option><option value="original">Oryginalne</option></select></label>
 <label>Anime<select value={pref.anime||'en'} onChange={e=>titlePref('anime',e.target.value)}><option value="en">Angielskie</option><option value="original">Oryginalne (romaji)</option><option value="pl">Polskie</option></select></label></div>
 <small>Wybór zapisujemy na tym urządzeniu. Gdy brakuje tłumaczenia, zobaczysz dostępną nazwę.</small></details>
 <div className={"filters "+(!mode&&!expanded?"compact":"")}>
 <div className="searchline"><input type="search" placeholder="Szukaj po artyście, mieście, wydarzeniu lub utworze…" aria-label="Szukaj w katalogu" value={f.q} onChange={e=>update({q:e.target.value})}/>{!mode&&<button aria-expanded={expanded} onClick={()=>expand(!expanded)}>{expanded?"Zwiń filtry":"Wszystkie filtry"}</button>}<button onClick={()=>{goto(mode||view);if(setPlayer)setPlayer('')}}>Wyczyść filtry</button></div>
 {field('artist','Artysta',[...dates,...songs].map(t=>t.artist),'Wszyscy wykonawcy')}
 {field('city','Miasto',dates.map(c=>c.city))}{field('event','Wydarzenie',dates.map(c=>c.title))}
 {select('year','Rok',[['','Wszystkie'],...uniq(dates.map(c=>c.year)).reverse().map(v=>[v,v])])}
 {field('title','Utwór lub numer',null,'Tytuł lub numer')}{field('anime','Anime',songs.map(t=>t.anime),'Tytuł serii')}
 {select('mark','Oznaczenia',marks)}
 {select('att','Obecność',[['','Wszystkie'],['yes','Z obecnością'],['no','Bez obecności']])}
 {setPlayer&&<label>Profil gracza<select value={player} onChange={e=>setPlayer(e.target.value)}><option value="">Wszyscy gracze</option>{people.map(p=><option key={p.player_id} value={p.player_id}>{p.display_name}</option>)}</select></label>}
 </div>
 {(f.exactArtist||f.exactAnime||f.eventId||f.noTicket)&&<button className="plain" onClick={()=>update({exactArtist:null,exactAnime:null,eventId:null,noTicket:false})}>{f.exactArtist||f.exactAnime||dates.find(c=>c.id===f.eventId)?.title||'Bez biletu'} ×</button>}
 <div className="aqtools"><strong aria-live="polite">{mode?rows.length+' z '+(concerts?dates.length:songs.length):concerts||rows.length!==songs.length?'Wyniki · '+rows.length:''}</strong>
 {save&&<button aria-pressed={f.saved} onClick={()=>update({saved:!f.saved})}>Moja baza</button>}
 <button aria-pressed={f.mark==='heart'} onClick={()=>update({mark:f.mark==='heart'?'':'heart'})}>♥ Serduszka</button>
 <button aria-pressed={f.att==='yes'} onClick={()=>!mode&&!concerts?goto('dates',{att:'yes'}):update({att:f.att==='yes'?'':'yes'})}>Potwierdzone koncerty</button>
 <select aria-label="Sortowanie" value={sort} onChange={e=>order(e.target.value)}><option value="default">Kolejność z bazy</option><option value="artist">Artysta A–Z</option><option value="title">Nazwa A–Z</option>{concerts&&<><option value="year">Od najnowszych</option><option value="old">Od najstarszych</option></>}</select>
 {!concerts&&save&&<button onClick={()=>exportRows(rows)}>Pobierz JSON</button>}</div>
 {!rows.length&&<div className="noresult">Brak wyników. Zmień wyszukiwanie lub wyczyść filtry.</div>}
 {concerts&&<div className="yearnote">Wpisy bez dokładnej daty są na końcu danego roku.</div>}
 {concerts?rows.slice(0,f.att==='yes'?Infinity:max).map((c,i)=><R.Fragment key={c.id}>{['old','year'].includes(sort)&&(i===0||rows[i-1].year!==c.year||!!rows[i-1].day!==!!c.day)&&<h3 className="yearline">{c.year}{!c.day?' · bez daty dziennej':''}</h3>}<div className="gig" id={"gig-"+c.id}><div className="gighead"><div><b>{c.artist} · {c.title}</b><small>{[c.city,c.venue,when(c)].filter(Boolean).join(' · ')}</small></div>
 <button type="button" className="openlist" aria-haspopup="dialog" onClick={()=>open(c)}>Pełna setlista →</button>
 {c.attended&&<span className="tag">{mode||data.readonly?'Potwierdzono':'✓ Na mojej liście'}</span>}
 {attend&&!(data.myConcerts?data.myConcerts.has(c.id):c.attended)&&<button className="blue" disabled={busy} onClick={()=>attend(c.id,c.title)}>+ Dodaj obecność</button>}</div>
 {c.people.length>0&&<p>{c.people.join(' · ')}</p>}
 <div className="quizsongs">{c.songs.map((t,i)=><div className="songline" key={i}><span>{i+1}.</span><div>{t.title}<small>{[t.artist,t.anime].filter(Boolean).join(' · ')}</small></div>{like(t)}</div>)}{!c.songs.length&&<p>Brak utworów do quizu.</p>}</div>{changeDate&&<DateEditor c={c} change={changeDate}/>}</div></R.Fragment>):
 !!rows.length&&<div className="tracktable"><div className="tr thead"><span>Utwór</span><span>Artysta</span><span>Anime</span><span>Oznaczenia</span></div>
 {rows.slice(0,max).map(t=><div className="tr" key={t.id}><div><b>{t.title}</b><small>{[t.number?'#'+t.number:'',t.original!==t.title?t.original:''].filter(Boolean).join(' · ')}</small>
 {!!t.events.length&&<details><summary>Koncerty ({t.events.length})</summary>{t.events.map(c=><div key={c.id}>{c.title} · {c.city} {c.year}{attend&&!(data.myConcerts?data.myConcerts.has(c.id):c.attended)&&<button disabled={busy} onClick={()=>attend(c.id,c.title)}>+ Obecność</button>}</div>)}</details>}</div><div>{t.artist}</div><div>{t.anime}<small>{t.pl}</small></div>
 <div className="controls">{t.ticket&&<span className="tag">Bilet</span>}{data.readonly&&t.heart&&<span className="liked">♥</span>}{like(t)}{save&&<button disabled={busy} title={saved.has(t.id)?'Usuń z mojej bazy':'Dodaj do mojej bazy'} onClick={()=>save(t.id,!saved.has(t.id))}>{saved.has(t.id)?'✓ W bazie':'+ Do bazy'}</button>}{data.owners?.[t.id]&&<small>{data.owners[t.id].join(' · ')}</small>}</div></div>)}</div>}
 {!(concerts&&f.att==="yes")&&rows.length>max&&<button className="more" onClick={()=>limit(max+40)}>Pokaż kolejne ({rows.length-max})</button>}</div>
}

