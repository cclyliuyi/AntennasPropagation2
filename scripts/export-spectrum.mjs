// Run on its own, or as part of export-offline.mjs. Only the scene and its assets
// are embedded. Textbook links open the full offline edition in the same folder.
import { build } from 'esbuild';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';

const images = 'public/spectrum/';
const assets = Object.fromEntries(readdirSync(images)
  .filter(file => file.endsWith('.webp'))
  .map(file => ['/spectrum/'+file, 'data:image/webp;base64,' + readFileSync(images+file).toString('base64')]));
const {outputFiles} = await build({
  stdin: {
    contents: `import {createRoot} from 'react-dom/client';
      import Spectrum from './src/components/spectrum/Spectrum.tsx';
      const go = hash => location.assign('./AntennasPropagation.html#' + hash);
      createRoot(document.getElementById('root')).render(
        <Spectrum onHome={()=>go('book')} onChapter={(ch,s)=>go('ch'+String(ch).padStart(2,'0')+'/'+s)}/>
      );`,
    resolveDir:process.cwd(),loader:'tsx',
  },
  outdir:'dist', write:false, bundle:true, minify:true, charset:'utf8',format:'esm',
  jsx:'automatic',target:'es2022',define:{'process.env.NODE_ENV':'"production"'},
  plugins:[{
    name:'scene-assets',
    setup(builder) {
      builder.onLoad({filter:/[\\/]assetUrl\.ts$/},()=>({
        contents:'const images='+JSON.stringify(assets)+';export const withBaseUrl = path => images[path];',loader:'ts'
      }));
    },
  }],
});
const code = outputFiles.find(f=>f.path.endsWith('.js')).text.replaceAll(/<\/script/gi,'<\\/script');
const styles = outputFiles.find(f=>f.path.endsWith('.css')).text;
const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>电磁空间大作战 · 天线与电波传播</title>
<style>body{margin:0;background:#071521}a{color:inherit}button{font:inherit}img{display:block}${styles}</style>
</head><body><div id="root"></div><script type="module">${code}</script></body></html>`;
mkdirSync('dist',{recursive:true});
writeFileSync('dist/Spectrum.html',html);
console.log('dist/Spectrum.html',Buffer.byteLength(html),'bytes');
