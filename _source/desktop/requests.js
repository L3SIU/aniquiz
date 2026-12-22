// Append to library_ui.js. No sync credentials leave the local Python backend.
;(() => {
 let queue=null, error='', busy=false
 const path='/api/online/requests'
 function mount(){
   if(state.screen!=='downloads')return
   const target=document.querySelector('.online-track-diff')||document.getElementById('themesSearchForm')?.closest('section')
   if(!target||document.getElementById('aq-requests'))return
   const panel=document.createElement('section')
   panel.className='panel';panel.id='aq-requests'
   target.before(panel);paint()
 }
 function paint(){
   const panel=document.getElementById('aq-requests')
   if(!panel)return
   const node=(name,text,style='')=>{const el=document.createElement(name);el.className=style;el.textContent=text;return el}
   const head=node('div','','panel-header'),refresh=node('button','Odśwież','subtle-btn')
   refresh.disabled=busy;refresh.onclick=()=>load(true)
   head.append(node('strong','Zgłoszenia z AniQuiz · '+(queue?.tracks.length??'…'),'panel-title'),refresh)
   panel.replaceChildren(head)
   if(error)panel.append(node('p',error,'note'))
   if(!queue)return
   if(!queue.tracks.length)panel.append(node('p','Brak utworów do sprawdzenia.','note'))
   for(const t of queue.tracks){
     const line=node('div','','panel-header'),label=node('div','')
     label.append(node('strong',t.song_title||t.subject),node('p',[t.anime_title,t.artist,t.details].filter(Boolean).join(' · '),'note'))
     const find=node('button','Wybierz do pobrania','btn-primary')
     find.onclick=async()=>{
       if(downloads.searching||downloads.loading)return
       const query=t.anime_title||t.song_title||t.subject
       const box=document.getElementById('themesQuery')
       if(!box||!query)return
       box.value=query
       downloads.detail=null;downloads.results=[]
       await searchThemes(1)
       if(state.screen!=='downloads'||downloads.query!==query)return
       const matches=downloads.results.filter(a=>tidySearch(a.name)===tidySearch(t.anime_title))
       if(matches.length===1&&matches[0].slug){
         await openThemeAnime(matches[0].slug)
         if(state.screen!=='downloads')return
         const hits=(downloads.detail?.tracks||[]).map((song,i)=>({song,i})).filter(({song})=>
           t.song_title&&tidySearch(song.song)===tidySearch(t.song_title)&&(!t.artist||tidySearch(song.artist)===tidySearch(t.artist)))
         if(hits.length===1){
           const action=document.querySelector('[data-theme-download="'+hits[0].i+'"]')
           if(action){action.scrollIntoView({block:'center'});action.focus();return}
         }
       }
       document.getElementById('themesResults')?.scrollIntoView({block:'start'})
     }
     line.append(label,find);panel.append(line)
   }
   if(queue.other.length){
     const other=node('details','')
     other.append(node('summary','Korekty i pozostałe zgłoszenia · '+queue.other.length))
     for(const t of queue.other)other.append(node('p',[t.subject,t.details].filter(Boolean).join(' — ')))
     panel.append(other)
   }
 }
 async function load(refresh=false){
   if(busy)return
   busy=true;paint()
   try{
     const r=await api(path,refresh?{}:undefined)
     if(!r.requests||r.requests.version!==1||!Array.isArray(r.requests.tracks)||!Array.isArray(r.requests.other))throw Error()
     queue=r.requests;error=r.stale?'Tryb offline · ostatnia zapisana kolejka.':''
   }catch{error='Nie można odświeżyć zgłoszeń. Sprawdź synchronizację online.'}
   finally{busy=false;mount();paint()}
 }
 new MutationObserver(mount).observe(document.querySelector('.main')||document.body,{subtree:true,childList:true})
 mount();load()
})()
