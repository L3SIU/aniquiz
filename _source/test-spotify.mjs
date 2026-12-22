import {match,parse,readSpotify} from './src/spotify.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const csv=parse('\ufeffTrack Name,Artist Name(s)\r\n"One, ""Two""",A\n炎,LiSA\n炎,LiSA\nNo artist,')
assert.equal(csv.duplicates,1)
assert.equal(csv.skipped,1)
assert.equal(csv.rows[0].title,'One, "Two"')
assert.equal(parse('Tytuł;Artysta\nA;B').rows.length,1)
assert.throws(()=>parse('[{"artistName":"x","trackName":"y","msPlayed":200}]'))
const songs=[{title:'Flame',original:'炎',artist:'LiSA'},{title:'A',artist:'B',heart:true}]
assert.equal(match(csv.rows,songs)[1].kind,'ready')
assert.equal(match(csv.rows,songs.concat(songs))[1].kind,'review')
assert.equal(match([{artist:'C',title:'Flame'}],songs)[0].kind,'review')
assert.equal(match([{artist:'LiSA',title:'Flame - Live'}],songs)[0].kind,'missing')
assert.equal(match(parse('{"items":[{"track":{"name":"A","artists":[{"name":"B"}]}}]}').rows,songs)[0].kind,'saved')
if(process.argv[2]){
 const file=new File([readFileSync(process.argv[2])],'spotify.zip')
 assert.deepEqual((await readSpotify(file)).rows,[{artist:'LiSA',title:'炎'}])
}
console.log('PASS Spotify')
const liked=parse('"Track URI","Track Name","Album Name","Artist Name(s)","Album Artist Name(s)"\r\n"spotify:track:1","炎","Album, One","LiSA","Various Artists"')
assert.equal(match(liked.rows,songs)[0].kind,'ready')
