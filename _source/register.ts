const base=Deno.env.get('SUPABASE_URL')!
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const headers={apikey:service,authorization:'Bearer '+service,'content-type':'application/json'}
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/
Deno.serve(async req=>{
 const origin=req.headers.get('origin')??''
 if(!['https://aniquiz.pl','https://www.aniquiz.pl','https://l3siu.github.io'].includes(origin))return new Response(null,{status:403})
 function reply(code:string,status=200){return Response.json({code},{status,headers:{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store','Vary':'Origin'}})}
 if(req.method==='OPTIONS')return reply('ok')
 if(req.method!=='POST'||!service||Number(req.headers.get('content-length'))>4096)return reply('invalid',400)
 try{
 const {pid,password,invitation=null,ani=null,secret}=await req.json()
 if(typeof pid!=='string'||!uuid.test(pid)||typeof password!=='string'||password.length<10||password.length>128)return reply('invalid',400)
 const check=async(account:string|null)=>{
 const r=await fetch(base+'/rest/v1/rpc/aq_join_check',{method:'POST',headers,body:JSON.stringify({pid,ani,invitation,account})})
 if(!r.ok)throw Error()
 return await r.json()===true
 }
 if(ani===null){
 if(typeof invitation!=='string'||!uuid.test(invitation))return reply('expired',403)
 }else if(!Number.isSafeInteger(ani)||ani<=0||ani===48857||invitation!==null||typeof secret!=='string'||!uuid.test(secret))return reply('invalid',400)
 if(!await check(null))return reply('expired',409)
 if(ani!==null){
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(pid+':'+secret))
 const proof='AniQuiz-'+Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')
 const r=await fetch('https://graphql.anilist.co',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({query:'query($id:Int){User(id:$id){id about(asHtml:false)}}',variables:{id:ani}}),signal:AbortSignal.timeout(10000)})
 if(!r.ok)return reply('offline',503)
 const u=(await r.json()).data?.User
 if(u?.id!==ani||!u.about?.includes(proof))return reply('missing',409)
 }
 const email=crypto.randomUUID()+'@players.aniquiz.invalid'
 const created=await fetch(base+'/auth/v1/admin/users',{method:'POST',headers,body:JSON.stringify({email,password,email_confirm:true,app_metadata:{aq_pid:pid}})})
 if(!created.ok)return reply(created.status===422?'password':'offline',created.status===422?422:503)
 const {id}=await created.json()
 if(!uuid.test(id))throw Error()
 if(!await check(id)){
 await fetch(base+'/auth/v1/admin/users/'+id,{method:'DELETE',headers})
 return reply('expired',409)
 }
 return reply('ok')
 }catch{return reply('offline',503)}
})
