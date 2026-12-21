// Bind the reserved L3SIU profile for the existing AniQuiz administrator, never based on a client-supplied role.
const base=Deno.env.get("SUPABASE_URL")!
const key=Deno.env.get("ANIQUIZ_PUBLIC_KEY")!
const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
Deno.serve(async req=>{
 const origin=req.headers.get('origin')??''
 if(!['https://aniquiz.pl','https://www.aniquiz.pl','https://l3siu.github.io'].includes(origin))return new Response(null,{status:403})
 const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store','Vary':'Origin'}
 const reply=(status:number)=>Response.json({ok:status===200},{headers,status})
 if(req.method==='OPTIONS')return reply(200)
 if(req.method!=='POST'||!key||!service)return reply(403)
 try{
 const authorization=req.headers.get('authorization')??''
 if(!authorization.startsWith('Bearer '))return reply(401)
 const check=await fetch(base+'/auth/v1/user',{headers:{authorization,apikey:key}})
 if(!check.ok)return reply(401)
 const {id,email_confirmed_at}=await check.json()
 if(!id||!email_confirmed_at)return reply(403)
 const {portal}=await req.json()
 if(typeof portal!=='string'||portal.length>4096||!portal)return reply(403)
 const old=await fetch(base+'/functions/v1/aniquiz-api',{method:'POST',headers:{apikey:key,authorization:'Bearer '+portal,'content-type':'application/json'},body:JSON.stringify({action:'admin_pin_status'})})
 if(!old.ok||!Array.isArray((await old.json()).players))return reply(403)
 const grant=await fetch(base+'/rest/v1/rpc/aq_temporary_admin',{method:'POST',headers:{apikey:service,authorization:'Bearer '+service,'content-type':'application/json'},body:JSON.stringify({account:id})})
 return reply(grant.ok?200:503)
 }catch{return reply(403)}
})
