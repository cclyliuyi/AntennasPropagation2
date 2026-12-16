// Run after vite build (default root base). This alternative edition needs no HTTP server.
import { build } from 'esbuild';
import './build-flight.mjs';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { extname } from 'node:path';

const read = file => readFileSync(file, 'utf8');
const types = { '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png',
  '.mp4': 'video/mp4', '.vtt': 'text/vtt',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf' };
function dataUrl(file) {
  if (!types[extname(file)]) throw new Error('Missing offline media type for ' + file);
  return 'data:' + types[extname(file)] + ';base64,' + readFileSync(file).toString('base64');
}

const assets = {
  '/field-engraving.webp': dataUrl('dist/field-engraving.webp'),
  'src/flight/index.html': 'data:text/html;charset=utf-8;base64,' + readFileSync('build/电波之旅3D.html').toString('base64'),
};
for (const directory of ['src/assets/images', 'videos', 'frontispieces']) {
  for (const file of readdirSync('dist/' + directory)) {
    const path = '/' + directory + '/' + file;
    if (types[extname(file)]) assets[path] = dataUrl('dist' + path);
  }
}
const inlineScript = js => js.replaceAll(/<\/script/gi, '<\\/script');
const ch05 = read('dist/ch05/index.html')
  .replace(/<link rel="stylesheet" href="\.\.\/(assets\/aistudio\/[^"]+)">/g,
    (_, file) => '<style>' + read('dist/' + file) + '</style>')
  .replace(/<script src="\.\.\/(assets\/aistudio\/[^"]+)"><\/script>/g,
    (_, file) => '<script>' + inlineScript(read('dist/' + file)) + '</script>');
// Vite combines all entry and lazy chapter styles (cssCodeSplit: false).
const cssFiles = readdirSync('dist/assets').filter(f => f.endsWith('.css'));
if (cssFiles.length !== 1) throw new Error('Expected one Vite stylesheet. Rebuild with cssCodeSplit: false.');
const styles = read('dist/assets/' + cssFiles[0])
  .replace(/url\(\/?(assets\/[^)]+)\)/g, (_, file) => 'url(' + dataUrl('dist/' + file) + ')');
const result = await build({
  entryPoints: ['src/main.tsx'], write: false, target: 'es2022', bundle: true,
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env.BASE_URL': '"/"' },
  minify: true, charset: 'utf8', format: 'esm', loader: { '.css': 'empty', '.webp': 'dataurl', '.jpg': 'dataurl', '.png': 'dataurl' },
  plugins: [{
    name: 'single-file-assets',
    setup(builder) {
      // Vite resolves static import.meta.url references, while a single inline
      // script would look beside the HTML file. Let esbuild embed and dedupe them.
      builder.onLoad({ filter: /[\\/]atlas3d[\\/].+\.ts$/ }, ({path}) => {
        const imports = [];
        const source = read(path).replace(/new URL\(['"](\.[^'"]+\.(?:webp|jpg|png))['"],\s*import\.meta\.url\)\.href/g, (_, file) => {
          const id = '__offlineTexture' + imports.length;
          imports.push('import ' + id + ' from ' + JSON.stringify(file) + ';');
          return id;
        });
        if (!imports.length) return;
        return { contents: imports.join('\n') + '\n' + source, loader: 'ts' };
      });
      builder.onLoad({ filter: /\.css$/ }, ({path,suffix}) =>
        suffix === '?raw' ? {contents:read(path),loader:'text'} : undefined);
      builder.onLoad({ filter: /[\\/]assetUrl\.ts$/ }, () => ({
        contents: 'export const withBaseUrl = path => window.bookAssets[path] ?? window.bookAssets["/" + path] ?? path;',
        loader: 'ts',
      }));
      builder.onLoad({ filter: /[\\/]Chapter05\.tsx$/ }, ({ path }) => {
        const source = read(path);
        const contents = source.replace("src={withBaseUrl('ch05/index.html')}", 'srcDoc={window.bookChapter05}');
        if (contents === source) throw new Error('Chapter 5 iframe source changed');
        return { contents, loader: 'tsx' };
      });
    }
  }],
});
const boot = 'window.bookAssets=' + JSON.stringify(assets) + ';window.bookChapter05=' + JSON.stringify(ch05) + ';';
const html = '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">' +
  '<title>天线与电波传播 · 交互式数字教材</title><style>' + styles +
  '</style></head><body><div id="root"></div><script type="module">' +
  inlineScript(boot + result.outputFiles[0].text) + '</script></body></html>';
writeFileSync('dist/AntennasPropagation.html', html);
