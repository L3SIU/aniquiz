import {build} from 'esbuild'
await build({entryPoints:['src/main.jsx'],outfile:'www/randomizer/app.js',jsx:'automatic',bundle:true,minify:true,legalComments:'inline',define:{'process.env.NODE_ENV':'"production"'}})
