import {index,find} from './src/search.mjs'
import assert from 'node:assert/strict'
const data={tracks:[['a','A','LiSA','Anime',true,true],['b','B','LiSA','Beta',false,false],['c','C','Inny','Beta',true,false]],info:{a:[142,'Hana','Próba']},concerts:[['1','LiSA','Wiosna',2025,true,'Łódź'],['2','LiSA','Jesień',2026,false,'Kraków']],setlist:[['1','a'],['2','a'],['1','b'],['2',null,'Brak klucza','LiSA','Beta']]}
const all=index(data)
function check(f,want,dates=false){assert.deepEqual(find(all,f,dates,new Set(['b'])).map(t=>t.id),want)}
check({q:'lisa lodz'},['a','b'])
check({q:'wiosna krakow'},[])
check({city:'Lodz',event:'jesien'},[])
check({city:'Lodz',att:'yes',mark:'both'},['a'])
check({mark:'heart'},['a','c'])
check({mark:'ticket'},['a'])
check({mark:'none'},['b'])
check({saved:true},['b'])
check({title:'142',anime:'proba'},['a'])
check({title:'Hana',year:'2026'},['a'])
check({q:'lisa krakow'},['2'],true)
check({q:'brak klucza'},['2'],true)
check({mark:'both',anime:'Beta'},[],true)
console.log('PASS 13 combined filter cases')
