const local=document.getElementById('root'), base=local?'../':'./', params=new URLSearchParams(location.search)
const section=!local?'Portal':(!/\/(licznik|randomizer)\//.test(location.pathname)||params.has('profil')||params.has('signup')||params.has('panel'))?'Profil gracza':'Licznik punktów'
const icons=[
'M3 4h7v7H3z M14 4h7v7h-7z M3 15h7v6H3z M14 15h7v6h-7z',
'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2',
'M8 3h8v6a4 4 0 0 1-8 0z M8 5H3q0 7 6 6 M16 5h5q0 7-6 6 M12 13v7 M7 21h10']
const side=document.createElement('aside')
side.className='aqside'
side.innerHTML='<a class="aqbrand" href="'+base+'"><img alt="AniQuiz" src="'+base+'ani_quiz_logo.webp"></a><div class="over">Nawigacja</div><nav>'+['Portal','Profil gracza','Licznik punktów'].map((name,i)=>'<a class="'+(name===section?'current':'')+'" href="'+base+['','profil/','licznik/'][i]+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[i]+'"/></svg>'+name+'</a>').join('')+'</nav><div class="aqfoot">AniQuiz <span>ANISONG QUIZ</span></div>'
document.body.prepend(side)
if(params.has('live')||params.has('display'))document.body.classList.add('fullscreen')
