import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const result = await build({ entryPoints:['src/flight/view.ts'],bundle:true,write:false,minify:true,
  format:'iife',target:'es2022',legalComments:'inline' });
const shell=readFileSync('src/flight/index.html','utf8');
mkdirSync('build',{recursive:true});
const js=result.outputFiles[0].text.replaceAll('</script','<\\/script');
const license=readFileSync('node_modules/three/LICENSE','utf8');
writeFileSync('build/电波之旅3D.html',shell.replace('<script type="module" src="./view.ts"></script>',()=>'<script>/* Three.js\n'+license+'*/\n'+js+'</script>'));
