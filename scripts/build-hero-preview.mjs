// First run python scripts/check-hero-scenes.py --shots build/qa/openings
// Run this script with node --import tsx. Images are actual frames of the local offline book.
import { readFileSync, writeFileSync } from 'node:fs';
import { BOOK_CHAPTERS } from '../src/data/bookCatalog.ts';
import { HERO_STAGE_SPECS } from '../src/utils/heroStagePhysics.ts';
import { formatPublicationHash } from '../src/utils/urlHashRouter.ts';

const cards = BOOK_CHAPTERS.map(ch => {
  const id = 'ch' + ch.numStr;
  const lab = HERO_STAGE_SPECS[id];
  const png = readFileSync('build/qa/openings/' + id + '.png').toString('base64');
  return `<a href="全书试读.html${formatPublicationHash(ch.id, ch.id + '.0')}" target="_blank" rel="noopener">
    <h2><span>${ch.numStr}</span>${ch.title}<i aria-hidden="true">↗</i></h2>
    <img src="data:image/png;base64,${png}" alt="${lab.title}，打开第 ${ch.id} 章" />
  </a>`;
}).join('\n');
writeFileSync('build/章首实验总览.html', `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>章首三维实验 · 天线与电波传播</title>
<style>
*{box-sizing:border-box}
body{margin:0 auto;padding:clamp(18px,4vw,58px);max-width:1610px;background:#fcf9f2;color:#123f3e;font:16px/1.6 system-ui,sans-serif}
header{display:flex;flex-wrap:wrap;gap:8px 28px;align-items:last baseline;border-bottom:1px solid #aaab99;padding-bottom:19px}
h1,h2{margin:0;font-family:"Songti SC","Noto Serif SC","SimSun",serif;line-height:1.5}
h1{font-size:clamp(24px,2.45vw,38px)}
h2{display:flex;align-items:baseline;gap:12px;font-size:clamp(17px,1.46vw,22px);margin:0 0 12px}
p{margin:0;font-size:14px;color:#485d58}
main{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:32px;margin-top:25px}
a{color:inherit;text-decoration:none;display:block}
a:hover h2,a:focus-visible h2{color:#a2441b}
span,i{color:#a2441b;font:500 16px/1.2 ui-monospace,monospace}
i{margin-left:auto}
img{display:block;width:100%;border-radius:7px}
a:hover img{outline:1px solid #bd8966}
@media(max-width:950px){main{grid-template-columns:1fr;gap:20px}}
</style></head><body>
<header><h1>天线与电波传播 · 章首三维实验</h1><p>点击实验截图，在离线教材中旋转模型、调节参数。三维画面需要 WebGL 2。</p></header>
<main>${cards}</main></body></html>`);
