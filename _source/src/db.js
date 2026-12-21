import {createClient} from '@supabase/supabase-js'
import {url,key} from './config'
export const db=createClient(url,key,{auth:{storageKey:'aq-account-v1'}})
export const demo=['localhost','127.0.0.1'].includes(location.hostname)&&new URLSearchParams(location.search).has('demo')
export async function ok(request){const {error,data}=await request;if(error)throw error;return data}
export const pending=id=>!!localStorage.getItem('aq-unsent-'+id)
export function markPending(id,v){if(v)localStorage.setItem('aq-unsent-'+id,'1');else localStorage.removeItem('aq-unsent-'+id)}
export async function gameApi(path,opts={}){
 const method=opts.method||'GET', data=JSON.parse(opts.body||'{}'), id=path.split('/').pop(), now=new Date().toISOString()
 try{
  if(demo)return Response.json(method==='GET'?{results:JSON.parse(localStorage.getItem('aq-r2-archive')||'[]')}:{ok:true})
  if(path.startsWith('/api/live')){
   if(method==='GET'){
    const result=await ok(db.rpc('aq_watch',{room:id}))
    return result?Response.json(result):Response.json({error:'Gra zamknięta lub nieznany kod.'},{status:404})
   }
   if(method==='DELETE')await ok(db.from('aq_live').update({closed:true}).eq('code',id).select('code').single())
   else {
    data.players=data.players.filter(p=>p.present&&p.teamId).map(({id,name,avatar,captain,inactive,teamId})=>({id,name,avatar,captain,inactive,teamId}))
    await ok(db.from('aq_live').upsert({code:data.code,data,updated:now}))
   }
  }else if(method==='GET'){
   const games=await ok(db.from('aq_results').select('data,deleted_at').order('finished',{ascending:false}))
   return Response.json({results:games.map(g=>({...g.data,deleted:!!g.deleted_at,deletedAt:g.deleted_at}))})
  }else if(method==='POST'){
   await ok(db.from('aq_results').insert({id:data.id,finished:data.finishedAt,data}))
  }else if(method==='PATCH'){
   await ok(db.from('aq_results').update({deleted_at:now}).eq('id',id).select('id').single())
  }else if(method==='DELETE'){
   if(!await ok(db.rpc('aq_admin')))throw Error('Tylko administrator')
   let del=db.from('aq_results').delete()
   await ok(path.endsWith('=deleted')?del.not('deleted_at','is',null):del.not('id','is',null))
  }
  return Response.json({ok:true})
 }catch(e){return Response.json({error:'Nie udało się połączyć z bazą gry.'},{status:503})}
}
