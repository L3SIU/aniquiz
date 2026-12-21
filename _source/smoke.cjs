const {chromium}=require('playwright'),assert=require('node:assert')
;(async()=>{
let b=await chromium.launch({executablePath:process.env.CHROME_BIN || '/usr/bin/chromium',args:['--no-sandbox']})
try{
for(let mobile of [false,true]){
let p=await b.newPage({viewport:mobile?{width:390,height:844}:{width:1400,height:940}})
let errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept())
p.setDefaultTimeout(4000)
await p.goto('http://127.0.0.1:8517/')
await p.getByText('Profil gracza',{exact:true}).click()
await p.getByText('Nie mam jeszcze konta').click()
await p.getByText('Utwórz konto',{exact:true}).waitFor()
await p.goto('http://127.0.0.1:8517/randomizer/?demo')
await p.getByText('Utwórz nową grę').click()
assert.equal(await p.locator('.playerMain').count(),27)
if(mobile)await p.getByText('Indywidualna',{exact:true}).click()
await p.getByText(mobile?'Rozpocznij grę indywidualną':'Losuj drużyny',{exact:true}).click()
await p.locator('button.plus').first().click()
await p.waitForFunction(()=>JSON.parse(localStorage['aq-r2-demo-state']).teams.some(t=>t.score===1))
await p.reload();await p.locator('button.plus').first().waitFor()
await p.getByText('Zakończ grę',{exact:true}).click()
await p.waitForFunction(()=>JSON.parse(localStorage['aq-r2-demo-archive']).length===1)
assert.deepEqual(errors,[]);console.log('PASS',mobile?'mobile':'desktop')
}
}finally{await b.close()}
})()
