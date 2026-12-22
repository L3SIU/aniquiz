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
 const rows=await fetch(base+'/rest/v1/aq_claims?select=challenge,anilist&uid=eq.'+encodeURIComponent(id),{headers:{authorization,apikey:key}})
 if(!rows.ok)return reply(403)
 const [c]=await rows.json()
 if(!c||!Number.isSafeInteger(c.anilist)||c.anilist===48857)return reply(403)
 const a=await fetch('https://graphql.anilist.co',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:'query($id:Int){User(id:$id){id about(asHtml:false) avatar{large}}}',variables:{id:c.anilist}}),signal:AbortSignal.timeout(9000)})
 if(!a.ok)return reply(503)
 const u=(await a.json()).data?.User
 if(u?.id!==c.anilist||!u.about?.includes('AniQuiz-'+c.challenge))return reply(409)
 const photo=/^https:\/\/(s4|s)\.anilist\.co\//.test(u.avatar?.large)?u.avatar.large:null
 const grant=await fetch(base+'/rest/v1/rpc/aq_confirm_identity',{method:'POST',headers:{apikey:service,authorization:'Bearer '+service,'content-type':'application/json'},body:JSON.stringify({account:id,ani:c.anilist,proof:c.challenge,photo})})
 return reply(grant.ok?200:409)
 }catch{return reply(503)}
})