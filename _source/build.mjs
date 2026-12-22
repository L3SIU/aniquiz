import {build} from 'esbuild'
import {copyFile} from 'node:fs/promises'
const config={bundle:true,minify:true,jsx:'automatic',legalComments:'inline',define:{'process.env.NODE_ENV':'"production"'}}
await build({...config,entryPoints:['src/portal.jsx'],outfile:'www/catalog.js'})
await build({...config,entryPoints:['src/main.jsx'],outfile:'www/randomizer/app.js'})
if(process.argv.includes('--preview')){
 const dir='../podglad/dist/'
 for(const file of ['catalog.js','sidebar.js','ani_quiz_logo.webp','theme.css'])await copyFile('www/'+file,dir+file)
 await build({...config,entryPoints:['preview/main.jsx'],outfile:dir+'randomizer/app.js'})
}

import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {pages} from './src/routes.mjs'
const shell=await readFile('www/randomizer/index.html','utf8')
for(const [slug,title] of Object.values(pages)){
 await mkdir('www/'+slug,{recursive:true})
 await writeFile('www/'+slug+'/index.html',shell.replace(/<title>.*?<\/title>/,'<title>'+title+' · AniQuiz</title>'))
}
