import {resolvePage,pages} from './routes.mjs'
const result=resolvePage(location.href)
export const route=result.params
if(result.key){
 if(result.href!==location.href)history.replaceState(history.state,'',result.href)
 document.title=pages[result.key][1]+' · AniQuiz'
}
