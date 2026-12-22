const max=32*1024*1024
const decoder=new TextDecoder()
const badZip='Rozpakuj ZIP i wybierz plik YourLibrary.json z danych konta Spotify.'
const check=(ok,message=badZip)=>{if(!ok)throw Error(message)}
async function library(zip){
 const tail=new DataView(await zip.slice(Math.max(0,zip.size-65557)).arrayBuffer())
 let end=tail.byteLength-22
 while(end>=0&&tail.getUint32(end,true)!==0x06054b50)end--
 check(end>=0)
 const offset=tail.getUint32(end+16,true),size=tail.getUint32(end+12,true)
 check(size<=4*1024*1024)
 const dir=new DataView(await zip.slice(offset,offset+size).arrayBuffer())
 for(let i=0;i+46<=dir.byteLength;){
  check(dir.getUint32(i,true)===0x02014b50)
  const n=dir.getUint16(i+28,true),name=decoder.decode(new Uint8Array(dir.buffer,i+46,n))
  if(/(^|\/)YourLibrary\.json$/i.test(name)){
   const method=dir.getUint16(i+10,true),bytes=dir.getUint32(i+20,true),length=dir.getUint32(i+24,true),start=dir.getUint32(i+42,true)
   check(!(dir.getUint16(i+8,true)&1)&&[0,8].includes(method)&&bytes<=max&&length<=max)
   const head=new DataView(await zip.slice(start,start+30).arrayBuffer())
   check(head.getUint32(0,true)===0x04034b50)
   const pos=start+30+head.getUint16(26,true)+head.getUint16(28,true)
   let stream=zip.slice(pos,pos+bytes).stream()
   if(method===8)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'))
   const reader=stream.getReader(),out=new Uint8Array(length)
   let cursor=0
   try{while(true){
    const {value,done}=await reader.read()
    if(done)break
    check(cursor+value.length<=length)
    out.set(value,cursor);cursor+=value.length
   }}finally{await reader.cancel()}
   check(cursor===length)
   return decoder.decode(out)
  }
  i+=46+n+dir.getUint16(i+30,true)+dir.getUint16(i+32,true)
 }
 throw Error(badZip)
}
export async function readSpotify(file){
 let source
 if(/\.zip$/i.test(file.name)){
  try{source=await library(file)}catch{throw Error(badZip)}
 }else{
  check(file.size<=max,'Plik może mieć najwyżej 32 MB.')
  source=await file.text()
 }
 return parse(source)
}
function csv(s){
 const header=s.split(/\r?\n/,1)[0],sep=header.includes('\t')?'\t':header.includes(';')?';':','
 const rows=[]
 let row=[],value='',quote=false
 for(let i=0;i<=s.length;i++){
  const c=s[i]??'\n'
  if(c==='"'){
   if(quote&&s[i+1]==='"'){value+='"';i++}else quote=!quote
  }else if(!quote&&(c===sep||c==='\n'||c==='\r')){
   row.push(value.trim());value=''
   if(c!==sep){if(row.some(Boolean))rows.push(row);row=[]}
  }else value+=c
  check(row.length<500&&rows.length<=100001,'Za duży plik CSV.')
 }
 check(!quote,'Niedomknięty cudzysłów w CSV.')
 const fields=rows.shift()?.map(v=>v.toLowerCase())||[]
 const t=fields.findIndex(v=>['track name','track','title','song','name','tytuł','utwór','nazwa utworu'].includes(v))
 const a=fields.findIndex(v=>['artist name(s)','artist names','artists','artist','artist name','wykonawca','artysta','artyści'].includes(v))
 check(t>=0&&a>=0&&!fields.includes('ms_played'),'Wybierz CSV z kolumnami Track Name i Artist Name(s) lub Tytuł i Artysta.')
 return rows.map(r=>({track:r[t],artist:r[a]}))
}
export function parse(input){
 const s=input.trim()
 let list
 if(/^[{[]/.test(s)){
  let obj
  try{obj=JSON.parse(s)}catch{throw Error('Nie można odczytać JSON. Wybierz YourLibrary.json.')}
  list=Array.isArray(obj)?obj:obj.tracks??obj.items
 }else list=csv(s)
 check(Array.isArray(list)&&list.length<=100000,'Wybierz bibliotekę z maksymalnie 100 000 utworów.')
 const rows=[],seen=new Set()
 let skipped=0
 for(const item of list){
  const t=item?.track&&typeof item.track==='object'?item.track:item
  const title=typeof t?.track==='string'?t.track:t?.name
  const artist=t?.artist??(Array.isArray(t?.artists)?t.artists.map(a=>a?.name||a).join(', '):null)
  if(![title,artist].every(v=>typeof v==='string'&&v.trim()&&v.length<=1000)||item?.msPlayed!=null||item?.ms_played!=null){skipped++;continue}
  const key=JSON.stringify([title.trim(),artist.trim()])
  if(!seen.has(key)){seen.add(key);rows.push({title:title.trim(),artist:artist.trim()})}
 }
 check(rows.length,'Brak zapisanych utworów. Wybierz bibliotekę zamiast historii odtwarzania.')
 return {rows,skipped,duplicates:list.length-skipped-rows.length}
}
const norm=v=>(v||'').normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/[‐‑–—]/g,'-').replace(/\s+/g,' ').trim()
export function match(rows,songs){
 const titles=new Map()
 for(const song of songs)for(const key of new Set([song.title,song.original,song.english].map(norm))){
  if(!key)continue
  if(!titles.has(key))titles.set(key,[])
  titles.get(key).push(song)
 }
 return rows.map((r,i)=>{
  const candidates=titles.get(norm(r.title))||[]
  const exact=candidates.filter(t=>norm(t.artist)===norm(r.artist))
  const hit=exact.length===1?exact[0]:null
  return {...r,i,hit,candidates,kind:hit?(hit.heart?'saved':'ready'):candidates.length?'review':'missing'}
 })
}
