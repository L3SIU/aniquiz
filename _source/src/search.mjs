export const clean=v=>String(v??'').toLowerCase().replace(/ł/g,'l').normalize('NFD').replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
export const matches=(s,q)=>!q||clean(q).split(' ').every(w=>s.includes(w))
export function index(data){
 const songs=(data.tracks||[]).map(([id,title,artist,anime,heart,ticket])=>{
   const [number,original,pl]=data.info?.[id]||[]
   const name=clean([title,number,original]),series=clean([anime,pl])
   return {id,title,artist,anime,heart,ticket,number,original,pl,name,series,events:[],key:clean([name,series,artist])}
 })
 const bySong=new Map(songs.map(t=>[t.id,t]))
 const dates=(data.concerts||[]).map(([id,artist,title,year,attended,city])=>{
  const venue=data.venues?.[id], people=data.attendees?.[id]||[]
  return {day:data.calendar?.[id]?.first_day,end:data.calendar?.[id]?.last_day,id,artist,title,year,attended,city,venue,people,songs:[],key:clean([artist,title,year,city,venue,people])}
 })
 const byDate=new Map(dates.map(c=>[c.id,c]))
 for(const [cid,id,title,artist,anime] of data.setlist||[]){
  const c=byDate.get(cid);if(!c)continue
  const t=bySong.get(id)
  c.songs.push(t||{title,artist,anime,key:clean([title,artist,anime]),name:clean(title),series:clean(anime)})
  if(t&&!t.events.includes(c))t.events.push(c)
 }
 return {songs,dates}
}
export function find({songs,dates},f,concerts,saved){
 const event=c=>(!f.eventId||c.id===f.eventId)&&matches(clean(c.city),f.city)&&matches(clean(c.title),f.event)&&(!f.year||String(c.year)===f.year)&&(!f.att||c.attended===(f.att==='yes'))
 const track=t=>(!f.exactArtist||t.artist?.trim()===f.exactArtist)&&(!f.exactAnime||t.anime?.trim()===f.exactAnime)&&(!f.noTicket||!t.ticket)&&matches(t.name,f.title)&&matches(t.series,f.anime)&&(!f.saved||saved.has(t.id))&&(!f.mark||({heart:t.heart,ticket:t.ticket,both:t.heart&&t.ticket,any:t.heart||t.ticket,none:!t.heart&&!t.ticket})[f.mark])
 const artist=(t,c)=>matches(clean([t?.artist,c?.artist]),f.artist)
 const pair=(t,c)=>artist(t,c)&&matches((t?.key||'')+' '+(c?.key||''),f.q)
 if(concerts)return dates.filter(c=>event(c)&&((!f.title&&!f.anime&&!f.mark&&!f.saved&&pair(null,c))||c.songs.some(t=>track(t)&&pair(t,c))))
 const needsDate=f.eventId||f.city||f.event||f.year||f.att
 return songs.filter(t=>track(t)&&((!needsDate&&pair(t,null))||t.events.some(c=>event(c)&&pair(t,c))))
}
