import {useEffect,useRef,useState} from 'react'
import {clean} from './search.mjs'
import {db,ok} from './db'
const base=()=>document.getElementById('root')?'./':'./randomizer/'
const profile=()=>base()+'?profil'
const portal=()=>document.getElementById('root')?'../':'./'
export const route=new URLSearchParams(location.search)
export const section=route.get('panel')
export async function directory(){
 const rows=await ok(db.from('aq_profiles').select('id,name,nickname,aka,mal,mal_avatar,ani_handle,preset,ani_avatar,custom_avatar,anilist,legacy_id'))
 return rows.map(p=>({...p,ani_avatar:p.ani_avatar&&!p.ani_avatar.includes("/default.")?p.ani_avatar:p.mal_avatar||p.ani_avatar,handle:p.ani_handle||(p.anilist?p.name:''),name:p.nickname||p.name})).sort((a,b)=>a.name.localeCompare(b.name,'pl'))
}
function Face({p}){
 const [broken,set]=useState(false)
 const src=p?.custom_avatar?db.storage.from('aq-avatars').getPublicUrl(p.custom_avatar).data.publicUrl:p?.ani_avatar
 return src&&!broken?<img referrerPolicy="no-referrer" className="mini" src={src} onError={()=>set(true)} alt=""/>:<span className="mini">{p?.name?.[0]||'♙'}</span>
}
export function Names({p}){
 return <>{p.aka?.length>0&&<div className="aliases">{p.aka.join(' · ')}</div>}{p.handle&&<a href={'https://anilist.co/user/'+encodeURIComponent(p.anilist||p.handle)} target="_blank" rel="noreferrer">AniList · {p.handle} ↗</a>} {p.mal&&<a href={'https://myanimelist.net/animelist/'+encodeURIComponent(p.mal)} target="_blank" rel="noreferrer">MAL · {p.mal} ↗</a>}</>
}
export function EditName({p}){
 const [msg,set]=useState('')
 return <details className="encore"><summary>Edytuj nick i aliasy · administrator</summary>
 <form onSubmit={async e=>{e.preventDefault();const f=new FormData(e.target)
 try{await ok(db.rpc('aq_edit_names',{target:p.id,nick:f.get('nick').trim(),aliases:[...new Set(f.get('aliases').split(/[\n/]+/).map(x=>x.trim()).filter(Boolean))]}));location.reload()}catch(err){set(err.message)}}}>
 <label>Główny nick<input name="nick" defaultValue={p.name} required maxLength={90}/></label>
 <label>Aliasy · każdy w nowym wierszu<textarea name="aliases" rows="4" defaultValue={p.aka?.join('\n')}/></label>
 <p>Zmiana nie wpływa na powiązanie z AniList.</p><button>Zapisz nazwy</button><span role="alert">{msg}</span></form></details>
}
export function Dashboard({profiles=[],me,user,role,claims=[]}){
 const [menu,show]=useState(''),[q,set]=useState(''),[active,pick]=useState(0),[pending,count]=useState(0)
 const box=useRef(null),input=useRef(null)
 useEffect(()=>{const outside=e=>{if(!box.current?.contains(e.target))show('')}
 document.addEventListener('pointerdown',outside);return ()=>document.removeEventListener('pointerdown',outside)},[])
 useEffect(()=>{if(role==='admin')db.from('aq_encore').select('id',{head:true,count:'exact'}).eq('status','pending').then(r=>count(r.count||0))},[role])
 const term=clean(q)
 const list=profiles.filter(p=>term.split(' ').every(w=>clean([p.name,p.handle,p.mal,...(p.aka||[])]).includes(w))).sort((a,b)=>Number(clean(b.name)===term)-Number(clean(a.name)===term))
 const url=p=>profile()+(p.id===me?.id?'':'&player='+encodeURIComponent(p.id))
 const jump=(k,label,icon)=> <a href={profile()+k}><span>{icon}</span>{label}</a>
 const total=pending+claims.length
 return <div className="dash" ref={box} onKeyDown={e=>{if(e.key==='Escape'){show('');input.current?.blur()}}}>
 {me&&<div className="lookup"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/></svg>
 <input type="search" autoComplete="off" ref={input} value={q} placeholder="Znajdź gracza…" aria-label="Znajdź gracza po nicku, aliasie lub AniList" role="combobox" aria-controls="aqresults" aria-expanded={menu==='search'} aria-activedescendant={menu==='search'&&list[active]?'match'+active:undefined} onFocus={()=>show('search')} onClick={()=>show('search')} onChange={e=>{set(e.target.value);show('search');pick(0)}} onKeyDown={e=>{
 if(e.key==='Enter'&&list[active])location.href=url(list[active])
 if(['ArrowDown','ArrowUp'].includes(e.key)&&list.length){e.preventDefault();show('search');let i=(active+(e.key==='ArrowDown'?1:-1)+list.length)%list.length;pick(i);document.getElementById('match'+i)?.scrollIntoView?.({block:'nearest'})}}}/>
 {menu==='search'&&<div className="fly" role="listbox" id="aqresults">{!list.length&&<p>Nie znaleziono gracza</p>}{list.map((p,i)=><a id={'match'+i} key={p.id} href={url(p)} role="option" aria-selected={i===active}><Face p={p}/><div><b>{p.name}</b><small>{[p.handle&&'@'+p.handle,p.mal&&'MAL · '+p.mal,...p.aka||[]].filter(Boolean).join(' · ')}</small></div></a>)}</div>}</div>}
 {!user?<a href={profile()}>Konto gracza</a>:<><button className="userdrop" aria-label="Menu konta" aria-expanded={menu==='account'} onClick={()=>show(menu==='account'?'':'account')}><Face p={me}/>{role==='admin'&&total>0&&<b>{total}</b>}⌄</button>
 {menu==='account'&&<div className="fly userlinks"><strong>{me?.name||'Konto AniQuiz'}</strong>
 {jump('','Mój profil','♙')}{me&&<>{jump('&panel=hearts','Serduszka i statystyki','♥')}{me.legacy_id&&jump('&panel=spotify','Import ze Spotify','♫')}{jump('&panel=dates','Moje koncerty','♫')}{jump('&panel=saved','Moja baza','☆')}
 <button onClick={()=>{show('search');input.current?.focus()}}>⌕　Gracze</button></>}
 <a href={portal()}>▤　Portal</a><a href={portal()+'?tab=requests'}>＋　Zgłoś utwór lub poprawkę</a>
 <a href={base()}>⚑　Licznik punktów</a>
 {jump('&panel=live','Oglądaj grę','▶')}
 {jump('&panel=settings','Ustawienia konta','⚙')}
 {role==='admin'&&jump('&panel=admin','Administracja'+(total?' · '+total:''),'◆')}
 <button onClick={async()=>{await db.auth.signOut({scope:'local'});location.href=profile()}}>↪　Wyloguj</button></div>}</>}
 </div>
}
export async function visitor(data,p){
 const v=await ok(db.rpc('aq_visit',{target:p.id})),hearts=new Set(v.hearts),tickets=new Set(v.tickets),gigs=new Set(v.gigs)
 return {...data,readonly:true,saved:new Set(),tracks:data.tracks.map(([id,t,a,s])=>[id,t,a,s,hearts.has(id),tickets.has(id)]),concerts:data.concerts.map(([id,a,t,y,x,c])=>[id,a,t,y,gigs.has(id),c])}
}
