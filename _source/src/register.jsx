import {useEffect,useState} from 'react'
import {db,ok} from './db'
import {url,key} from './config'
const params=new URLSearchParams(location.search)
const invite=new URLSearchParams(location.hash.slice(1)).get('invite')
const label=p=>p.nick+(p.handle!==p.nick?' · '+p.handle:'')
const find=(rows,s)=>rows.find(p=>[p.nick,p.handle,label(p),String(p.ani||'-')].some(x=>x.toLowerCase()===s.trim().replace(/^https?:\/\/(www\.)?anilist\.co\/user\//i,'').split(/[/?#]/)[0].toLowerCase()))
export function usePlayers(){
 const [rows,set]=useState(null)
 useEffect(()=>{ok(db.rpc('aq_join_list')).then(set).catch(()=>set(false))},[])
 return rows
}
export function Invites(){
 const rows=usePlayers(),[link,set]=useState(''),[busy,wait]=useState(false)
 async function issue(e){
 e.preventDefault();wait(true)
 const id=new FormData(e.target).get('pid')
 try{const t=await ok(db.rpc('aq_invite',{pid:id}));set(location.origin+location.pathname+'?profil&signup&pid='+id+'#invite='+t)}
 catch{set('Nie udało się utworzyć linku. Odśwież listę i sprawdź, czy profil jest wolny.')}finally{wait(false)}
 }
 return <section><h2>Zaproszenia graczy</h2><p>Wyślij link prywatnie właściwej osobie. Pozwala ustawić hasło bez AniList i e-maila. Działa raz przez 24 godziny. Kolejny link unieważnia poprzedni dla tego gracza.</p>
 {rows?<form onSubmit={issue}><select required disabled={busy} name="pid" defaultValue="" onChange={()=>set('')}><option value="" disabled>Wybierz wolny profil</option>{rows.filter(p=>p.free).map(p=><option key={p.pid} value={p.pid}>{label(p)}</option>)}</select><button disabled={busy}>Utwórz link</button></form>:rows===false?'Nie udało się pobrać profili.':'Wczytywanie…'}
 {link.startsWith('https:')?<><input readOnly aria-label="Prywatny link" value={link} onFocus={e=>e.target.select()}/><button onClick={async e=>{const b=e.currentTarget;try{await navigator.clipboard.writeText(link);b.textContent='Skopiowano'}catch{b.textContent='Skopiuj z pola powyżej'}}} key={link}>Kopiuj link</button></>:link}</section>
}
export function Join({login}){
 const rows=usePlayers(),[nick,set]=useState(params.get('nick')||''),[msg,info]=useState(''),[busy,wait]=useState(false),[proof,show]=useState(null)
 const p=rows&&(invite?rows.find(x=>x.pid===params.get('pid')):find(rows,nick))
 useEffect(()=>{
 show(null);info('')
 if(!p?.free||invite||!p.ani)return
 let active=true
 const k='aq-proof-'+p.pid,secret=sessionStorage.getItem(k)||crypto.randomUUID()
 sessionStorage.setItem(k,secret)
 crypto.subtle.digest('SHA-256',new TextEncoder().encode(p.pid+':'+secret)).then(b=>{if(active)show({secret,pid:p.pid,code:'AniQuiz-'+Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('')})})
 return ()=>{active=false}
 },[p])
 async function submit(e){
 e.preventDefault();wait(true);info('')
 const password=new FormData(e.target).get('password')
 try{
 const r=await fetch(url+'/functions/v1/aq-register',{method:'POST',headers:{apikey:key,'content-type':'application/json'},body:JSON.stringify({pid:p.pid,password,...(invite?{invitation:invite}:{ani:p.ani,secret:proof.secret})})})
 const {code}=await r.json()
 if(!r.ok||code!=='ok')return info(({missing:'Nie widzę kodu w opisie AniList. Zapisz opis, odczekaj chwilę i spróbuj ponownie.',expired:'Profil jest już zajęty lub link stracił ważność. Zaloguj się albo poproś o nowy link.',password:'Hasło zostało odrzucone. Spróbuj dłuższego hasła z cyframi i literami.'})[code]||'Usługa jest chwilowo niedostępna. Spróbuj ponownie lub poproś administratora o link.')
 sessionStorage.removeItem('aq-proof-'+p.pid)
 history.replaceState(null,'','?profil')
 try{
 const player=(await ok(db.rpc('aq_join_list'))).find(x=>x.pid===p.pid)
 await ok(db.auth.signInWithPassword({email:player.login,password}))
 location.replace('?profil')
 }catch{login();alert('Konto utworzone. Zaloguj się nickiem i hasłem.')}
 }catch{info('Przerwano połączenie. Odśwież stronę i sprawdź, czy możesz się zalogować.')}finally{wait(false)}
 }
 return <><h1>{invite?'Aktywuj profil':'Załóż konto gracza'}</h1>
 {!invite&&<><p>Wybierz swój profil. Potwierdzisz go na AniList bez czekania na e-mail.</p><label>Nick gracza lub link AniList<input list="players" disabled={busy} value={nick} placeholder="np. Bulit" onChange={e=>set(e.target.value)}/></label>
 <datalist id="players">{(rows||[]).map(x=><option key={x.pid} value={x.handle}>{label(x)}</option>)}</datalist></>}
 {!rows?<p>{rows===false?'Nie udało się pobrać graczy. Odśwież stronę.':'Wczytywanie profili…'}</p>:!p?<p>{invite?'Nieprawidłowe zaproszenie. Poproś o nowy link.':nick?'Wybierz profil z listy lub wpisz pełny nick.':''}</p>:!p.free?<p>Profil ma już konto. Zaloguj się poniżej.</p>:<>
 <h2>{label(p)}</h2>
 {!invite&&(!p.ani?<p>Ten profil nie ma powiązanego AniList. Poproś administratora o prywatny link aktywacyjny.</p>:proof?.pid===p.pid&&<>
 <p>1. Skopiuj kod i dodaj go tymczasowo do opisu „About” w <a target="_blank" rel="noreferrer" href="https://anilist.co/settings">ustawieniach AniList ↗</a> na koncie {p.handle}. Zapisz opis i wróć do tej karty.</p>
 <code style={{display:'block',overflowWrap:'anywhere',whiteSpace:'normal',userSelect:'all'}}>{proof.code}</code>
 <button className="plain" onClick={()=>navigator.clipboard.writeText(proof.code).then(()=>info('Kod skopiowany.')).catch(()=>info('Zaznacz kod i skopiuj go ręcznie.'))}>Kopiuj kod</button>
 <p>2. Ustaw hasło. Po aktywacji usuń kod z opisu. Jeśli wolisz pominąć zmianę opisu, poproś administratora o prywatny link.</p></>)}
 {(invite||proof?.pid===p.pid)&&<form onSubmit={submit}><p>Logowanie nickiem <strong>{p.nick}</strong> i hasłem. Zapisz je w menedżerze haseł. To konto nie ma odzyskiwania przez e-mail.</p><label>Ustaw hasło<input type="password" autoComplete="new-password" name="password" required minLength={10} maxLength={128} placeholder="Minimum 10 znaków"/></label><button disabled={busy}>{busy?'Sprawdzam…':invite?'Aktywuj konto':'Sprawdź kod i załóż konto'}</button></form>}
 </>}
 <p role="status">{msg}</p><button disabled={busy} className="plain" onClick={login}>Mam już konto</button></>
}
