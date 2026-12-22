window.AniPlus=(()=>{
const url="https://ywcckuiukerosgtsiwsr.supabase.co", key="sb_publishable_PCUAZcxHG8eX8R8VlEob3Q_DzAFystB";
let client,account,admin=false,cache
function setup(db,me,role){client=db;account=me;admin=role==='admin';cache=null}
async function ok(p){const r=await p;if(r.error)throw r.error;return r.data}
async function lists(){
 if(client)return ok(client.from('aq_encore').select('*').in('status',['pending','published']))
 const r=await fetch(url+'/rest/v1/aq_encore?select=gig,songs,source,status&status=eq.published',{headers:{apikey:key}})
 if(!r.ok)throw Error('setlist')
 return r.json()
}
function useLists(R){
 const [rows,set]=R.useState(null)
 R.useEffect(()=>{let mounted=true
 function refresh(){(cache??=lists()).then(x=>{if(mounted)set(x)}).catch(()=>{cache=null;if(mounted)set(false)})}
 refresh();window.addEventListener('aq-refresh',refresh)
 return ()=>{mounted=false;window.removeEventListener('aq-refresh',refresh)}},[])
 return rows
}
function refresh(){cache=null;window.dispatchEvent(new Event('aq-refresh'))}
function Setlist({R,c}){
 const h=R.createElement,rows=useLists(R),[open,toggle]=R.useState(false),[msg,info]=R.useState('')
 const full=rows&&rows.find(x=>x.gig===c.id&&x.status==='published')
 const pending=rows&&rows.find(x=>x.gig===c.id&&x.status==='pending'&&x.author===account?.id)
 const draft=pending||full
 const list=full?.songs?.split('\n').filter(Boolean)||[]
 const id=full?.source?.match(/-([a-f0-9]+)\.html$/i)?.[1]
 const link=(href,title)=>h('a',{href,target:'_blank',rel:'noreferrer'},title)
 async function submit(e){
 e.preventDefault();const f=new FormData(e.target),tracks=f.get('songs').trim(),link=f.get('source').trim()
 if(!tracks&&!link)return info('Podaj listę lub link.')
 if(link&&!/^https:\/\/(www\.)?setlist\.fm\/setlist\/[a-zA-Z0-9_/-]+\.html$/.test(link))return info('Wklej bezpośredni adres koncertu z setlist.fm.')
 try{info('Zapisywanie…');await ok(client.rpc('aq_propose',{g:c.id,tracks,link}));refresh();info(admin?'Opublikowano':'Wysłano do akceptacji')}catch{info('Nie udało się zapisać. Sprawdź profil i link.')}
 }
 return h('details',{onToggle:e=>toggle(e.currentTarget.open)},h('summary',null,'Pełna setlista ',list.length?'('+list.length+')':full?'· setlist.fm':''),
 open&&h('div',{className:'encore'},
 rows===false?h('p',null,'Nie udało się pobrać setlist.',h('button',{onClick:refresh},'Ponów')):!rows?'Wczytywanie…':
 list.length?h('ol',null,list.map((s,i)=>h('li',{key:i},s))):id?link(full.source,h('img',{loading:'lazy',alt:'Zobacz setlistę na setlist.fm',src:'https://www.setlist.fm/widgets/setlist-image-v1?id='+id})):h('p',null,'Brak pełnej listy. Znasz kolejność utworów?'),
 full?.source&&link(full.source,'Źródło · setlist.fm ↗'),
 link('https://www.setlist.fm/search?query='+encodeURIComponent([c.artist,c.title,c.city,c.year].filter(Boolean).join(' ')),'Szukaj na setlist.fm ↗'),
 pending&&h('p',null,'Twoja propozycja czeka na decyzję administratora.'),
 !account?h('a',{href:'./randomizer/?profil&gig='+encodeURIComponent(c.id)},'Dodaj z profilu gracza'):rows&&h('details',null,h('summary',null,admin?'Edytuj i opublikuj':pending?'Popraw propozycję':'Zaproponuj setlistę'),
 h('form',{onSubmit:submit,key:draft?.id},h('label',null,'Pełny program · jeden tytuł w wierszu',h('textarea',{rows:7,name:'songs',maxLength:16000,defaultValue:draft?.songs})),
 h('label',null,'Link do koncertu na setlist.fm',h('input',{name:'source',type:'url',maxLength:600,defaultValue:draft?.source})),
 h('button',{disabled:msg==='Zapisywanie…'},admin?'Opublikuj':'Wyślij do akceptacji'),h('p',{role:'status'},msg)))))
}
function Profile({R,data,profiles}){
 const h=R.createElement,rows=useLists(R),[msg,info]=R.useState('')
 const pending=(rows||[]).filter(x=>x.status==='pending')
 async function review(entry,approve){
 try{await ok(client.rpc('aq_review',{entry,approve}));refresh();info(approve?'Opublikowano':'Odrzucono')}catch{info('Odśwież kolejkę i spróbuj ponownie.')}
 }
 async function pack(download){
 try{
 const ticket=await ok(client.rpc('aq_package'))
 if(!download){location.href='aniquiz://requests/'+ticket;return info('Jeśli program się nie otworzył, zainstaluj łącznik lub pobierz plik.')}
 const r=await fetch(url+'/rest/v1/rpc/aq_download',{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({ticket})})
 if(!r.ok)throw Error()
 const a=document.createElement('a');a.href=URL.createObjectURL(await r.blob());a.download='AniQuiz-zgloszenia.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 }catch{info('Nie udało się utworzyć paczki. Sprawdź dostęp administratora.')}
 }
 return admin?h('div',{className:'encore'},
 h('button',{onClick:()=>pack(false)},'Otwórz zgłoszenia w AniQuiz'),h('button',{onClick:()=>pack(true)},'Pobierz JSON'),h('a',{href:'../AniQuiz.py',download:'AniQuiz.py'},'Łącznik Windows · Python 3'),
 h('small',null,'Pierwsze uruchomienie · pobierz łącznik, uruchom w Pythonie 3 i wskaż lokalny program AniQuiz. Paczka zawiera opisy zgłoszeń. Link działa raz przez 5 minut.'),h('p',{role:'status'},msg),h('details',null,h('summary',null,'Propozycje setlist ',rows?'('+pending.length+')':'· brak połączenia'),
 h('button',{onClick:refresh},'Odśwież'),pending.map(x=>h('section',{key:x.id},h('strong',null,data.concerts.find(c=>c[0]===x.gig)?.slice(1,4).join(' · '),' · ',profiles?.find(p=>p.id===x.author)?.name||'Gracz'),
 h('ol',null,x.songs.split('\n').filter(Boolean).map((s,i)=>h('li',{key:i},s))),
 x.source&&h('a',{href:x.source,target:'_blank',rel:'noreferrer'},'Zweryfikuj źródło ↗'),
 h('button',{onClick:()=>review(x.id,true)},'Zatwierdź'),h('button',{onClick:()=>review(x.id,false)},'Odrzuć'))))):null
}
function Highlights({R,data,goto}){
 const h=R.createElement,artists=new Map()
 for(const [,title,artist,,heart] of data.tracks)if(heart&&artist)artists.set(artist,(artists.get(artist)||0)+1)
 const top=[...artists].sort((a,b)=>b[1]-a[1]).slice(0,4)
 const gigs=data.concerts.filter(c=>c[4]).sort((a,b)=>b[3]-a[3]).slice(0,3)
 R.useEffect(()=>{const gig=new URLSearchParams(location.search).get('gig'),c=data.concerts.find(x=>x[0]===gig);if(c){goto('dates',{artist:c[1],event:c[2],year:String(c[3]||'')});requestAnimationFrame(()=>{const el=document.getElementById('gig-'+gig)?.querySelector('details');if(el){el.open=true;el.scrollIntoView?.({block:'center'})}})}},[])
 return h('div',{className:'highlights'},h('div',null,h('small',null,'Ulubieni artyści'),top.length?top.map(([artist,n])=>h('button',{key:artist,onClick:()=>goto('songs',{artist,mark:'heart'})},artist,' · ♥ ',n)):h('button',{onClick:()=>goto('songs')},'Wybierz pierwszy ulubiony utwór')),
 h('div',null,h('small',null,'Moje koncerty według roku'),gigs.length?gigs.map(([id,artist,event,year])=>h('button',{key:id,title:event,onClick:()=>goto('dates',{artist,event,att:'yes'})},artist,' · ',year)):h('button',{onClick:()=>goto('dates')},'Dodaj pierwszy koncert')))
}

function Password({R,db,user}){
 const h=R.createElement,[msg,info]=R.useState('')
 async function submit(e){
 e.preventDefault();const f=new FormData(e.target)
 try{
 if(!user){await ok(db.auth.resetPasswordForEmail(f.get('email'),{redirectTo:new URL('?profil&reset',location.href).href}));info('Sprawdź pocztę i otwórz link do zmiany hasła.')}
 else{const password=f.get('password'),email=f.get('email').trim()
 if(!password&&!email)return info('Podaj nowe hasło lub adres.')
 await ok(db.auth.updateUser({...(email?{email}:{}),...(password?{password}:{})}));info(email?'Sprawdź pocztę i potwierdź zmianę.':'Hasło zmienione.');e.target.reset()}
 }catch{info('Operacja nie powiodła się. Sprawdź dane i ważność sesji.')}
 }
 return h('details',{className:'encore',open:new URLSearchParams(location.search).has('reset')},h('summary',null,user?'Ustawienia konta · e-mail i hasło':'Nie pamiętasz hasła?'),
 h('form',{onSubmit:submit},h('label',null,user?'Nowy e-mail':'Adres e-mail',h('input',{name:'email',type:'email',placeholder:user?.email,required:!user})),
 user&&h('label',null,'Nowe hasło',h('input',{name:'password',type:'password',autoComplete:'new-password',minLength:10})),
 h('button',null,user?'Zapisz zmiany':'Wyślij link'),h('p',{role:'status'},msg)))
}
async function match(db,user,profiles,claims,me){
 if(me||claims.some(c=>c.uid===user.id))return claims
 const nick=user.user_metadata?.anilist
 if(typeof nick!=='string'||!nick||nick.length>140)return claims
 try{
 const name=nick.trim().replace(/^https?:\/\/anilist\.co\/user\//i,'').replace(/\/$/,'')
 const r=await fetch('https://graphql.anilist.co',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:'query($name:String){User(name:$name){id avatar{large}}}',variables:{name}}),signal:AbortSignal.timeout(6000)})
 const u=(await r.json()).data?.User
 if(!u||u.id===48857)return claims
 const p=profiles.find(x=>x.anilist===u.id)
 if(!p)return claims
 const entry=await ok(db.from('aq_claims').insert({profile:p.id,anilist:u.id,ani_avatar:u.avatar?.large}).select('*').single())
 await db.auth.updateUser({data:{anilist:null}})
 return [...claims,entry]
 }catch{return claims}
}
async function verify(){
 const {error}=await client.functions.invoke('aq-verify',{body:{}})
 if(error)throw Error('Nie potwierdzono kodu. Sprawdź publiczny opis AniList. Kod działa 24 godziny. Możesz też poczekać na administratora.')
 alert('Profil połączony. Możesz usunąć kod z opisu AniList.')
}
return {setup,Profile,Setlist,Highlights,Password,match,verify}
})()

