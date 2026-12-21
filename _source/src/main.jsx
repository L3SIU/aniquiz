import {useState as state,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import Home,{freshPlayers} from './page'
import Live from './live'
import {db,ok,demo} from './db'
import './account.css'
const params=new URLSearchParams(location.search)
const avatar=p=>p.custom_avatar?db.storage.from('aq-avatars').getPublicUrl(p.custom_avatar).data.publicUrl+'?v='+stamp:p.ani_avatar||(p.preset&&p.preset!=='Zubek'?'./avatars/'+encodeURIComponent(p.preset)+'.png':'./brand/mustache.png')
const stamp=Date.now()
const root=createRoot(document.getElementById('root'))
function Auth(){
 const [signup,set]=state(false),[msg,info]=state(''),[busy,wait]=state(false)
 async function submit(e){
  e.preventDefault();wait(true)
  const {email,password}=Object.fromEntries(new FormData(e.target))
  try{
   const data=await ok(signup?db.auth.signUp({email,password,options:{emailRedirectTo:new URL('?profil',location.href).href}}):db.auth.signInWithPassword({email,password}))
   if(data.session)location.reload()
   else info('Sprawdź pocztę i potwierdź konto. Potem zaloguj się tutaj.')
  }catch{info(signup?'Nie udało się utworzyć konta. Sprawdź adres i hasło.':'Nie udało się zalogować. Sprawdź dane i potwierdzenie adresu e-mail.')}finally{wait(false)}
 }
 return <div className="account"><a href="../">← Portal AniQuiz</a><section><img src="./brand/mustache.png" width="72" alt=""/><small>ANIQUIZ / {params.has('profil')?'PROFIL GRACZA':'RANDOMIZER'}</small><h1>{signup?'Utwórz konto':'Zaloguj się'}</h1><p>{signup?'Po potwierdzeniu adresu wybierz swój profil gracza i podaj AniList.':'Użyj indywidualnego konta AniQuiz. Do prowadzenia gry potrzebne są uprawnienia prowadzącego.'}</p><form onSubmit={submit}><label>E-mail<input type="email" name="email" autoComplete="email" required/></label><label>Hasło<input name="password" type="password" minLength={signup?10:1} placeholder={signup?'Minimum 10 znaków':''} autoComplete={signup?'new-password':'current-password'} required/></label><button disabled={busy}>{signup?'Załóż konto':'Zaloguj się'}</button></form><p role="status">{msg}</p><button className="plain" onClick={()=>{set(!signup);info('')}}>{signup?'Mam już konto':'Nie mam jeszcze konta'}</button></section><Watch/></div>
}
function Watch(){return <form className="watch" method="get"><input aria-label="Kod gry" placeholder="Kod gry na żywo" name="live" required pattern="[a-zA-Z0-9]{6,12}"/><button>Oglądaj</button></form>}
async function upload(file,user){
 if(!file||!['image/jpeg','image/webp','image/png'].includes(file.type)||file.size>5242880)throw Error('Wybierz JPG, PNG lub WebP do 5 MB.')
 const img=await createImageBitmap(file),size=Math.min(img.width,img.height)
 const c=document.createElement('canvas');c.width=c.height=320
 c.getContext('2d').drawImage(img,(img.width-size)/2,(img.height-size)/2,size,size,0,0,320,320);img.close()
 const blob=await new Promise(r=>c.toBlob(r,'image/webp',.88)),name=user.id+'/avatar.webp'
 await ok(db.storage.from('aq-avatars').upload(name,blob,{upsert:true,contentType:'image/webp',cacheControl:'60'}))
 return name
}
async function loadLibrary(){
 const data=await ok(db.rpc('aq_library'))
 const saved=new Set()
 for(let start=0;;start+=500){
 const rows=await ok(db.from('aq_collection').select('track_key').order('track_key').range(start,start+499))
 for(const row of rows)saved.add(row.track_key)
 if(rows.length<500)break
 }
 return {...data,saved}
}
function Library({data,run,busy}){
 const [savedOnly,showSaved]=state(false)
 const [tracks,view]=state(true),[filter,search]=state(''),[only,toggle]=state(false),[max,limit]=state(40)
 const items=(data[tracks?'tracks':'concerts']||[]).filter(r=>(!tracks||!savedOnly||data.saved.has(r[0]))&&(!only||r[4])&&r.slice(1).join(' ').toLowerCase().includes(filter.toLowerCase()))
 function download(){
 const file=URL.createObjectURL(new Blob([JSON.stringify(items.map(([track_key,title,artist,anime,heart,concert])=>({track_key,title,artist,anime,heart,concert})),null,2)],{type:'application/json'}))
 const a=document.createElement('a');a.download='AniQuiz-utwory.json';a.href=file;a.click();setTimeout(()=>URL.revokeObjectURL(file),2000)
 }
 return <section><div className="actions">{['Utwory','Koncerty'].map((n,i)=><button key={n} className={tracks===!i?'':'plain'} onClick={()=>{view(!i);search('');toggle(false);showSaved(false);limit(40)}}>{n}</button>)}</div>
 <input type="search" placeholder={tracks?'Tytuł, wykonawca, anime':'Wykonawca, rok, miasto'} value={filter} onChange={e=>search(e.target.value)}/>
 <div className="actions"><button className="plain" aria-pressed={only} onClick={()=>toggle(!only)}>{only?'Pokaż wszystkie':tracks?'Tylko ♥':'Tylko moje'}</button>{tracks&&<button className="plain" aria-pressed={savedOnly} onClick={()=>showSaved(!savedOnly)}>{savedOnly?'Cały katalog':'Moja baza ('+data.saved.size+')'}</button>}{tracks&&<button className="plain" onClick={download}>Pobierz listę JSON</button>}<span>{items.length} poz.</span></div>
 {items.slice(0,max).map(([id,a,b,c,flag,d])=><article key={id}><div><strong>{a}</strong><p>{[b,c,tracks?(d?'🎟':''):d].filter(Boolean).join(' · ')}</p></div>{tracks&&<button disabled={busy} className="plain" onClick={()=>run(()=>ok(data.saved.has(id)?db.from('aq_collection').delete().eq('track_key',id):db.from('aq_collection').insert({track_key:id})))}>{data.saved.has(id)?'Usuń z bazy':'+ Do bazy'}</button>}<button disabled={busy||(!tracks&&flag)} className={flag?'liked':'plain'} aria-label={(tracks?(flag?'Usuń serce ':'Dodaj serce '):'Obecność ')+a} onClick={()=>{if(tracks||confirm('Potwierdzić obecność na tym koncercie i dodać bilety z setlisty?'))run(()=>ok(db.rpc('aq_mark',{item:id,heart_value:tracks?!flag:null})))}}>{tracks?(flag?'♥':'♡'):flag?'✓':'Dodaj'}</button></article>)}
 {items.length>max&&<button onClick={()=>limit(max+50)}>Pokaż więcej</button>}</section>
}
function Profile({profiles,me,user,role,claims,initial}){
 const [msg,info]=state(''),[busy,wait]=state(false),[data,set]=state(initial)
 async function run(fn,reload=false){wait(true);info('');try{await fn();if(reload)location.reload();else set(await loadLibrary())}catch(e){info(e.message||'Nie udało się zapisać.')}finally{wait(false)}}
 const mine=claims.find(c=>c.uid===user.id)
 async function claim(e){
 e.preventDefault()
 const values=Object.fromEntries(new FormData(e.target))
 await run(async()=>{
 const n=values.nick.trim().replace(/^https?:\/\/anilist\.co\/user\//i,'').replace(/\/$/,'')
 const r=await fetch('https://graphql.anilist.co',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:'query($name:String){User(name:$name){id name avatar{large}}}',variables:{name:n}})})
 const u=(await r.json()).data?.User
 if(!u)throw Error('Nie znaleziono użytkownika AniList. Sprawdź nick i spróbuj ponownie.')
 const profile=profiles.find(p=>p.id===values.profile)
 if((profile.anilist&&profile.anilist!==u.id)||profiles.some(p=>p.anilist===u.id&&p.id!==profile.id))throw Error('Ten nick AniList nie pasuje do wybranego profilu. Sprawdź listę lub skontaktuj się z administratorem.')
 await ok(db.from('aq_claims').insert({profile:profile.id,anilist:u.id,ani_avatar:u.avatar.large}))
 },true)
 }
 async function picture(file){await run(async()=>{let custom_avatar=file?await upload(file,user):null;await ok(db.from('aq_profiles').update({custom_avatar}).eq('id',me.id).select('id').single())},true)}
 return <div className="account wide"><div className="actions"><a href="../">← Portal AniQuiz</a>{role&&<a href="./">Randomizer ↗</a>}<button className="plain" onClick={async()=>{await db.auth.signOut({scope:'local'});location.reload()}}>Wyloguj</button></div>
 {!me&&!role&&sessionStorage.getItem('aniquiz_role')==='admin'&&<section><h2>Panel prowadzącego</h2><p>Przypisz profil L3SIU i uprawnienia administratora do konta {user.email}. Wymaga aktywnej sesji administratora portalu.</p><button disabled={busy} onClick={()=>confirm('Przypisać profil L3SIU i uprawnienia administratora do '+user.email+'?')&&run(()=>ok(db.functions.invoke('aq-organizer',{body:{portal:sessionStorage.getItem('aniquiz_token')}})),true)}>Połącz L3SIU z kontem</button></section>}
 {!role&&!params.has('profil')&&<p>Aby prowadzić grę, zaloguj się też jako administrator w portalu i wróć tutaj w tej samej karcie.</p>}
 {msg&&<p role="alert">{msg}</p>}
 {me?<section><article><img className="face" src={avatar(me)} alt=""/><div><small>MÓJ PROFIL</small><h1>{me.name}</h1></div></article>
 <label>Własny awatar · widoczny także w wynikach live<input type="file" accept="image/png,image/webp,image/jpeg" disabled={busy} onChange={e=>e.target.files[0]&&picture(e.target.files[0])}/></label>
 {me.custom_avatar&&<button onClick={()=>picture(null)}>Przywróć domyślny awatar</button>}</section>:
 <section><small>KONTO GRACZA</small><h1>Połącz profil</h1>{mine?<><p>Wniosek o profil {profiles.find(p=>p.id===mine.profile)?.name} czeka na potwierdzenie. Umieść ten kod tymczasowo w opisie swojego profilu AniList, aby administrator mógł sprawdzić, czy to Ty.</p><code>AniQuiz-{mine.challenge}</code><p><button className="plain" onClick={()=>run(()=>ok(db.from('aq_claims').delete().eq('uid',user.id)),true)}>Wycofaj wniosek</button></p></>:<form onSubmit={claim}><label>Profil gracza<select name="profile" required defaultValue=""><option disabled value="">Wybierz z listy</option>{profiles.filter(p=>p.legacy_id!==48857).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>Nick lub link AniList<input name="nick" required/></label><p>Po wysłaniu otrzymasz kod do potwierdzenia tożsamości na AniList.</p><button disabled={busy}>Poproś o przypisanie</button></form>}</section>}
 {role==='admin'&&<section><h2>Uprawnienia prowadzącego</h2><form onSubmit={e=>{e.preventDefault();const target=new FormData(e.target).get('target');if(confirm('Przyznać dostęp do prowadzenia i wyników na 24 godziny?'))run(async()=>{await ok(db.rpc('aq_host_for_day',{target}));info('Dostęp do prowadzenia przyznany na 24 godziny.')})}}><select name="target" defaultValue="" required><option disabled value="">Wybierz gracza z kontem</option>{profiles.filter(p=>p.id!==me?.id).map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select><button disabled={busy}>Przyznaj na 24 godziny</button></form></section>}
 {role==='admin'&&<section><h2>Wnioski o profil ({claims.length})</h2>{claims.map(c=><article key={c.uid}><div>{profiles.find(p=>p.id===c.profile)?.name} · <a target="_blank" rel="noreferrer" href={'https://anilist.co/user/'+c.anilist}>AniList #{c.anilist}</a><p>AniQuiz-{c.challenge}</p></div><button disabled={busy} onClick={()=>{if(confirm('Czy sprawdziłeś kod w opisie AniList i zgodność osoby z profilem?'))run(()=>ok(db.rpc('aq_accept',{account:c.uid,target:c.profile,ani:c.anilist,proof:c.challenge})),true)}}>Zatwierdź</button><button className="plain" onClick={()=>run(()=>ok(db.from('aq_claims').delete().eq('uid',c.uid)),true)}>Odrzuć</button></article>)}</section>}
 {data&&<Library {...{data,busy,run}}/>}<Watch/></div>
}
async function boot(){
 if(!window.isSecureContext)return <div className="account"><h1>Wymagane HTTPS</h1><a href={'https://aniquiz.pl/randomizer/'+location.search}>Otwórz bezpieczne połączenie</a></div>
 if(params.has('live'))return <Live/>
 if(demo){window.aqHost='demo';return <Home roster={freshPlayers()}/>}
 const {session}=await ok(db.auth.getSession())
 if(!session)return <Auth/>
 const user=session.user
 const role=(await ok(db.from('aq_roles').select('kind').maybeSingle()))?.kind
 const profiles=await ok(db.from('aq_profiles').select('id,name,preset,ani_avatar,custom_avatar,anilist,legacy_id').order('name'))
 if(role&&!params.has('profil')){
 window.aqHost=user.id
 const roster=profiles.map(p=>({...freshPlayers()[0],id:p.id,name:p.name,avatar:avatar(p)}))
 return <Home roster={roster}/>
 }
 const id=await ok(db.rpc('aq_me')),me=profiles.find(p=>p.id===id)
 const claims=await ok(db.from('aq_claims').select('*'))
 const initial=me?.legacy_id?await loadLibrary():null
 return <Profile {...{profiles,me,user,role,claims,initial}}/>
}
root.render(<div className="account">Wczytuję AniQuiz…</div>)
boot().then(view=>root.render(view)).catch(()=>root.render(<div className="account"><a href="../">← Portal AniQuiz</a><p>Nie udało się pobrać profili. Sprawdź połączenie i odśwież stronę.</p><button onClick={()=>location.reload()}>Odśwież</button></div>))
