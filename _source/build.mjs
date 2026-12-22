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
