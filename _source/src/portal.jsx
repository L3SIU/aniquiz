import {createRoot} from 'react-dom/client'
import {useState} from 'react'
import Catalog from './catalog'
function Portal({snapshot:d,mine,mode,heart,attend}){
 const [player,setPlayer]=useState(''),[busy,wait]=useState(false)
 const who=id=>!player||String(id)===player
 const names=new Map(d.players.map(p=>[String(p.player_id),p.display_name]))
 const owners={},attendees={},hearts=new Set(),tickets=new Set(),present=new Set(),myHearts=new Set(),myConcerts=new Set()
 for(const m of d.marks){
 if(m.heart&&Number(m.player_id)===mine)myHearts.add(m.track_key)
 if(!who(m.player_id))continue
 if(m.heart)hearts.add(m.track_key)
 if(m.concert)tickets.add(m.track_key)
 if(m.heart||m.concert)(owners[m.track_key]??=[]).push((m.heart?'♥ ':'')+(m.concert?'Bilet · ':'')+names.get(String(m.player_id)))
 }
 for(const a of d.attendance){
 if(Number(a.player_id)===mine)myConcerts.add(a.concert_id)
 if(!who(a.player_id))continue
 present.add(a.concert_id)
 ;(attendees[a.concert_id]??=[]).push(names.get(String(a.player_id)))
 }
 const data={myHearts,myConcerts,owners,attendees,
 tracks:d.tracks.map(t=>[t.track_key,t.song_title_en||t.song_title,t.artist,t.anime_title,hearts.has(t.track_key),tickets.has(t.track_key)]),
 concerts:d.concerts.map(c=>[c.concert_id,c.artist,c.event_name,c.event_year,present.has(c.concert_id),c.city]),
 venues:Object.fromEntries(d.concerts.map(c=>[c.concert_id,c.venue])),
 info:Object.fromEntries(d.tracks.map(t=>[t.track_key,[t.track_number,t.song_title,t.anime_title_pl,t.anime_en,t.anime_romaji]])),
 setlist:d.setlist.map(t=>[t.concert_id,t.track_key,t.song_title,t.artist,t.anime_title])}
 return <Catalog {...{data,mode,player,setPlayer,attend,busy}} people={d.players} heart={async(...args)=>{wait(true);try{await heart(...args)}finally{wait(false)}}}/>
}
const roots={}
window.drawCatalog=(id,props)=>{const root=roots[id]??=createRoot(document.getElementById(id));root.render(<Portal {...props}/>)}
import {Dashboard,directory} from './dashboard'
import {db,ok} from './db'
const header=document.getElementById('portalDash')
window.aqAccount=db.auth.getSession().then(({data})=>{
 const u=data?.session?.user
 if(u)window.aqTitleUser=u.id
 return u?Promise.all([ok(db.rpc('aq_me')),ok(db.from('aq_roles').select('kind').maybeSingle()),directory()]).then(([id,role,rows])=>{
 const me=rows.find(p=>p.id===id)
 if(!me)return null
 return {me,role:role?.kind==='admin'?'admin':'viewer',token:async()=> (await ok(db.auth.getSession())).session?.access_token,logout:()=>db.auth.signOut({scope:'local'})}
 }):null
}).catch(()=>null)
db.auth.onAuthStateChange?.((event)=>{if(event==='SIGNED_OUT')location.reload()})
if(header){
 const root=createRoot(header)
 root.render(<Dashboard/>)
 ;(async()=>{
 const {session}=await ok(db.auth.getSession())
 if(!session)return
 const [profiles,id,role,claims]=await Promise.all([directory(),ok(db.rpc('aq_me')),ok(db.from('aq_roles').select('kind').maybeSingle()),ok(db.from('aq_claims').select('uid'))])
 window.AniPlus.setup(db,profiles.find(p=>p.id===id),role?.kind)
 window.aqLabels=new Map(profiles.filter(p=>p.legacy_id).map(p=>[String(p.legacy_id),p.name]))
 window.dispatchEvent(new Event('aq-labels'))
 root.render(<Dashboard profiles={profiles} me={profiles.find(p=>p.id===id)} user={session.user} role={role?.kind} claims={claims}/>)
 })().catch(()=>root.render(<Dashboard/>))
}
