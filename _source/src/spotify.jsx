import {useMemo,useState} from 'react'
import {db,ok} from './db'
import {index,clean,matches} from './search.mjs'
import {match,readSpotify} from './spotify.mjs'

const labels={all:'Wszystkie',ready:'Dopasowane',review:'Do sprawdzenia',missing:'Bez dopasowania',saved:'Już polubione',selected:'Wybrane'}
const name=t=>[t.title,t.artist,t.anime,t.number&&'#'+t.number].filter(Boolean).join(' · ')
function Picker({row,songs,pick}){
 const [query,search]=useState(''),[limit,more]=useState(8)
 const q=clean(query)
 const results=q?songs.filter(t=>matches(t.key,q)):row.candidates
 return <div className="spotPicker">
 <input autoFocus type="search" aria-label="Szukaj w AniQuiz" placeholder="Wpisz tytuł, artystę lub anime…" value={query} onChange={e=>{search(e.target.value);more(8)}}/>
 {results.slice(0,limit).map(t=><button key={t.id} disabled={!!t.heart} onClick={()=>pick(t)}>{t.heart?'♥ Już polubione · ':''}{name(t)}</button>)}
 {results.length>limit&&<button onClick={()=>more(limit+20)}>Więcej wyników</button>}
 {q&&!results.length&&<small>Brak wyników w AniQuiz. Spróbuj krótszej nazwy.</small>}
 </div>
}
export default function Spotify({data,me}){
 const songs=useMemo(()=>index(data).songs,[data])
 const [file,setFile]=useState(null),[busy,wait]=useState(false),[error,warn]=useState(''),[done,finish]=useState(null)
 const [filter,tab]=useState('all'),[query,search]=useState(''),[limit,more]=useState(30),[open,edit]=useState(null)
 const [drag,dragging]=useState(false)
 const [choices,set]=useState(new Map())
 async function load(f){
  if(!f)return
  wait(true);warn('')
  try{
   const parsed=await readSpotify(f),rows=match(parsed.rows,songs)
   setFile({...parsed,rows,name:f.name})
   set(new Map(rows.filter(r=>r.kind==='ready').map(r=>[r.i,r.hit])))
   change('all');search('')
  }catch(e){warn(e.message)}finally{wait(false)}
 }
 function change(key){tab(key);more(30);edit(null)}
 function choose(r,t){
  const next=new Map(choices)
  if(t)next.set(r.i,t);else next.delete(r.i)
  set(next);edit(null)
 }
 const keys=[...new Set(Array.from(choices.values(),t=>t.id))]
 async function save(){
  wait(true);warn('');edit(null)
  try{finish(await ok(db.rpc('aq_import_hearts',{keys,expected_profile:me.id})))}
  catch{warn('Nie udało się potwierdzić zapisu. Sprawdź połączenie i zalogowane konto. Możesz ponowić zapis bez duplikatów.')}
  finally{wait(false)}
 }
 const rows=file?.rows||[],counts={all:rows.length,selected:choices.size,review:0,missing:0,ready:0,saved:0}
 for(const r of rows)counts[r.kind]++
 const q=clean(query)
 const visible=rows.filter(r=>(filter==='all'||filter===r.kind||filter==='selected'&&choices.has(r.i))&&(!q||matches(clean([r.title,r.artist]),q)))
 return <section className="spot">
 <a href="/serduszka/">← Moje serduszka</a>
 <h1>Import ze Spotify</h1>
 {done?<div role="status"><h2>Dodano ♥ {done.added}</h2><p>Już polubione · {done.existing} {done.missing>0&&' · Niedostępne w katalogu · '+done.missing}</p><a href="/serduszka/">Zobacz wszystkie serduszka →</a></div>:<>
 <p>Plik zostaje na Twoim urządzeniu. Po zatwierdzeniu wybrane serduszka będą widoczne na profilu {me.name}. Zachowasz dotychczasowe oznaczenia.</p>
 {!file&&<div className="spotFast">
 <h2>Polubione bez czekania na archiwum</h2>
 <p>Exportify to zewnętrzna aplikacja. Poprosi o dostęp do odczytu biblioteki i playlist. AniQuiz nie otrzyma dostępu do Twojego konta Spotify.</p>
 <a href="https://exportify.app/" target="_blank" rel="noopener noreferrer">Otwórz Exportify ↗</a>
 <ol><li>Kliknij <b>Get Started</b>, zaloguj się przez Spotify i sprawdź uprawnienia.</li>
 <li>W wierszu <b>Liked Songs</b> wybierz <b>Export</b>. Opcja „Export All” pobiera również inne playlisty.</li>
 <li>Wróć tutaj, wybierz pobrany CSV i sprawdź dopasowania przed kliknięciem „Dodaj ♥”.</li></ol>
 <small>To jednorazowy import. Możesz go powtórzyć, gdy polubisz kolejne utwory.</small>
 </div>}
 <details><summary>Import bez Exportify · archiwum Spotify lub własny CSV</summary>
 <ol><li>Otwórz <a href="https://www.spotify.com/account/privacy/" target="_blank" rel="noreferrer">ustawienia prywatności Spotify ↗</a> i poproś o pobranie danych konta.</li>
 <li>Gdy paczka będzie gotowa, wybierz tu ZIP lub wypakowany plik <b>YourLibrary.json</b>. Użyj biblioteki, pomiń historię słuchania.</li>
 <li>Masz już CSV z polubionymi? Wystarczą kolumny „Tytuł” i „Artysta” lub „Track Name” i „Artist Name(s)”.</li></ol></details>
 <fieldset disabled={busy}>
 <label className="spotDrop" data-active={drag}
 onDragOver={e=>{e.preventDefault();if(!busy)dragging(true)}}
 onDragLeave={()=>dragging(false)}
 onDrop={e=>{
  e.preventDefault();dragging(false)
  if(busy)return
  const files=e.dataTransfer.files
  if(files.length===1)load(files[0])
  else warn('Przeciągnij jeden plik z polubionymi utworami.')
 }}>
 {file?'Zmień plik':'Wybierz lub przeciągnij plik z polubionymi'}
 <input type="file" accept=".zip,.json,.csv,.tsv" onChange={e=>{load(e.target.files[0]);e.target.value=''}}/>
 </label>
 {error&&<p role="alert">{error}</p>}
 {file&&<>
 <p>{file.name} · Pominięte duplikaty · {file.duplicates} · Niepełne wpisy · {file.skipped}</p>
 <p>Zaznaczyliśmy tylko jednoznaczne dopasowania tytułu i artysty. Pozostałe możesz przypisać ręcznie. Filtry zmieniają widok, zachowując wybór z innych zakładek.</p>
 <div className="spotBar">{Object.keys(labels).map(k=><button key={k} aria-pressed={k===filter} onClick={()=>change(k)}>{labels[k]} · {counts[k]}</button>)}</div>
 <input type="search" aria-label="Szukaj w pliku" placeholder="Szukaj w pliku po tytule lub wykonawcy…" value={query} onChange={e=>{search(e.target.value);more(30)}}/>
 <div className="spotBar spotSave">
 <button onClick={()=>{const n=new Map(choices);for(const r of rows)if(r.kind==='ready'&&!n.has(r.i))n.set(r.i,r.hit);set(n)}}>Zaznacz wszystkie dopasowane</button>
 <button onClick={()=>set(new Map())}>Wyczyść wybór</button>
 <button className="primary" disabled={!keys.length||keys.length>10000} onClick={save}>Dodaj ♥ {keys.length}</button>
 </div>
 {keys.length>10000&&<p>Wybierz do 10 000 utworów jednocześnie.</p>}
 {!visible.length&&<p>Brak pozycji w tym widoku.</p>}
 {visible.slice(0,limit).map(r=>{
  const selected=choices.get(r.i),t=selected||r.hit
  return <article key={r.i}>
   <div><strong>{r.title}</strong> · {r.artist}<br/>
    <small>{r.kind==='saved'?'♥ Już polubione':selected&&selected!==r.hit?'Wybrano ręcznie':labels[r.kind]} {t&&' → '+name(t)}</small></div>
   {r.kind!=='saved'&&<>
   {t&&<label><input type="checkbox" checked={!!selected} onChange={()=>choose(r,selected?null:t)}/> Dodaj</label>}
   <button aria-expanded={open===r.i} onClick={()=>edit(open===r.i?null:r.i)}>{open===r.i?'Zamknij':t?'Zmień':'Dopasuj'}</button>
   {open===r.i&&<Picker row={r} songs={songs} pick={t=>choose(r,t)}/>}</>}
  </article>
 })}
 {visible.length>limit&&<button onClick={()=>more(limit+50)}>Pokaż więcej · {limit} z {visible.length}</button>}
 </>}
 </fieldset>{busy&&<p role="status">Przetwarzanie…</p>}</>}
 </section>
}
