import {useState} from 'react'
function groups(rows,key){
 const sums=new Map()
 for(const row of rows){let name=row[key]?.trim();if(name)sums.set(name,(sums.get(name)||0)+1)}
 return [...sums].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'pl'))
}
export const when=c=>c.day?c.day===c.end?c.day.split('-').reverse().join('.'):c.day.slice(8)+'–'+c.end.split('-').reverse().join('.'):c.year||'Brak daty'
export const byDate=(a,b)=>Number(b.year||0)-Number(a.year||0)||(b.end||'').localeCompare(a.end||'')||a.artist.localeCompare(b.artist,'pl')
function Ranking({label,rows,open}){
 return <details className="ranking"><summary>{label} · {rows.length}</summary>{rows.map(([name,n],i)=><button key={name} onClick={()=>open(name)} style={{'--value':n/rows[0][1]*100+'%'}}><span>{i+1}. {name}</span><b>{n}</b></button>)}</details>
}
export function Insights({songs,dates,data,goto,stats,toggle}){
 const likes=songs.filter(t=>t.heart),artists=groups(likes,'artist'),series=groups(likes,'anime')
 const attended=dates.filter(c=>c.attended).sort(byDate),recent=attended.filter(c=>c.day&&c.end<=new Date().toISOString().slice(0,10)).slice(0,3)
 const both=likes.filter(t=>t.ticket).length,stored=likes.filter(t=>data.saved?.has(t.id)).length
 const hit=likes.flatMap(t=>t.events.filter(c=>c.attended)),pct=(n,d)=>d?(n/d*100).toLocaleString('pl',{maximumFractionDigits:1})+'%':'—'
 const filter=x=>goto('songs',{mark:'heart',...x},true)
 const highlights=[['Udział w katalogu',pct(likes.length,songs.length)],['Wykonawcy',artists.length],['Serie anime',series.length],['Z biletem',both],['Bez biletu',likes.length-both],['Występy z ulubionymi',new Set(hit.map(c=>c.id)).size]]
 if(!data.readonly)highlights.push(['W mojej bazie',stored])
 return <><div className="highlights"><div><div className="stathead"><strong>Ulubieni artyści</strong><button className="link" aria-expanded={stats} onClick={()=>toggle(!stats)}>{stats?'Zwiń ↑':'Statystyki ↓'}</button></div>
 {artists.slice(0,4).map(([artist,n])=><button key={artist} onClick={()=>filter({exactArtist:artist})}>{artist} · ♥ {n}</button>)}
 {!likes.length&&<p>Brak serduszek.</p>}</div>
 <div><div className="stathead"><strong>Ostatnie koncerty z datą</strong><button className="link" onClick={()=>goto('dates',{att:'yes'},true)}>Wszystkie ({attended.length}) →</button></div>
 {recent.map(c=><button title={c.title} key={c.id} onClick={()=>goto('dates',{eventId:c.id,att:'yes'},true)}>{c.artist} · {when(c)}</button>)}
 {!recent.length&&<p>{attended.length?'Znany jest tylko rok występów.':'Brak potwierdzonych obecności.'}</p>}</div></div>
 {stats&&<section className="insights"><div className="stathead"><h2>Serduszka · {likes.length}</h2><button onClick={()=>filter({})}>Zobacz utwory ↓</button></div>
 <div className="metrics">{highlights.map(([label,value])=><div key={label}><strong>{value}</strong>{label}</div>)}</div>
 {!!likes.length&&<details className="deeper"><summary>Więcej statystyk i pełne rankingi</summary>
 <p>{artists.filter(([,n])=>n===1).length} wykonawców z jednym serduszkiem · {pct(artists.slice(0,3).reduce((s,a)=>s+a[1],0),likes.length)} serduszek przypada na pierwszą trójkę · {pct(both,likes.length)} utworów ma też bilet.</p>
 <Ranking label="Artyści" rows={artists} open={exactArtist=>filter({exactArtist})}/>
 <Ranking label="Anime" rows={series} open={exactAnime=>filter({exactAnime})}/>
 <Ranking label="Ulubione utwory na koncertach według roku" rows={groups(hit.map(c=>({year:String(c.year||'')})),'year')} open={year=>filter({year,att:'yes'})}/>
 <p>W zestawieniu rocznym utwór liczy się raz na każdy potwierdzony występ.</p>
 <button onClick={()=>filter({mark:'both'})}>♥ Z biletem · {both}</button> <button onClick={()=>filter({noTicket:true})}>Bez biletu · {likes.length-both}</button>
 </details>}</section>}</>
}
export function DateEditor({c,change}){
 const [msg,set]=useState('')
 return <details><summary>Ustaw datę koncertu</summary><form onSubmit={async e=>{e.preventDefault();try{await change(c.id,new FormData(e.target).get('date')||null);set('Zapisano')}catch(err){set(err.message)}}}>
 <label>Data występu · puste pole usuwa datę<input type="date" name="date" min={c.year+'-01-01'} max={c.year+'-12-31'} defaultValue={c.day===c.end?c.day:''}/></label>
 <button>Zapisz datę</button> <span role="status">{msg}</span></form></details>
}
