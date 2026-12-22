import {resolvePage,pages,pathFor} from './src/routes.mjs'
import {readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
const base='https://aniquiz.pl'
for(const [key,[slug,title]] of Object.entries(pages)){
 const url=base+pathFor(key)
 const page=resolvePage(url)
 assert.equal(page.key,key)
 assert.equal(page.href,url)
 const html=readFileSync('www/'+slug+'/index.html','utf8')
 assert(html.includes('<title>'+title+' · AniQuiz</title>'))
 for(const m of html.matchAll(/(?:src|href)="([^"]+)"/g))assert(existsSync('www'+new URL(m[1],url).pathname),m[1])
}
for(const [old,target] of [
 ['','/licznik/'],['?profil','/profil/'],['?profil&signup&pid=xyz#invite=abc','/rejestracja/?pid=xyz#invite=abc'],
 ['?profil&player=b','/profil/?player=b'],['?profil&gig=123','/profil/?gig=123'],
 ['?profil&reset#access_token=example','/ustawienia/?reset=#access_token=example'],
 ['?live=ABC123','/na-zywo/?live=ABC123'],['?display=1','/licznik/?display=1'],
 ...['dates','hearts','saved','spotify','admin','live','settings'].map(key=>['?profil&panel='+key,pathFor(key)])
]){
 const page=resolvePage(base+'/randomizer/'+old)
 assert.equal(page.href,base+target)
 assert.equal(resolvePage(page.href).key,page.key)
}
assert.equal(resolvePage(base+'/?tab=requests').key,undefined)
console.log('PASS static entries, assets, aliases, invites, profiles, live, reset')
