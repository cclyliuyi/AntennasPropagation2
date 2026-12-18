import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { S2VDipole, type S2State } from '../../components/S2VDipole.tsx';
import { computeVDipole } from '../../kernel/vdipole.ts';
import { WireLesson } from './Wire.tsx';

function experiment(gamma: number, patch: Partial<S2State> = {}) {
  const state: S2State = { gamma, armLambda: 0.25, s: 0.01, patternScale: 'linear', showSamples: false, ...patch };
  return <S2VDipole state={state} onChange={() => {}}/>;
}

function read(gamma: number, patch?: Partial<S2State>) {
  const html = renderToStaticMarkup(experiment(gamma, patch));
  assert.doesNotMatch(html, /katex-error|NaN|Infinity/);
  return html.replace(/<[^>]+>/g, '');
}

test('1.6 在正文中依次展示实物、预判、投影、整球积分、S2 与新情境', () => {
  const html = renderToStaticMarkup(<WireLesson opening={<div id="opening"/>} lab={experiment(180)}
    value={180} setValue={()=>{}} checks={<div id="checks"/>} extras={<div id="extras"/>}/>);
  const visible = html.replace(/<details\b[^>]*>.*?<\/details>/gs, '');
  let previous = -1;
  for (const marker of ['wire-objects','id="opening"','ch1-projection','1.6-2','id="sb-S2"','把张角改为 60°','id="checks"','id="extras"','ch1-bridge']) {
    const current = visible.indexOf(marker);
    assert.ok(current > previous, marker);
    previous = current;
  }
});

test('S2 区分法向强度、整球功率和辐射电阻，切换刻度不改变绝对读数', () => {
  assert.match(read(180), /复位到拉直.*36\.54 W.*73\.08 Ω/);
  assert.match(read(90), /法向强度50\.0%.*20\.02 W.*54\.8%.*40\.03 Ω/);
  assert.match(read(60,{patternScale:'db',showSamples:true}), /−30 dB.*法向强度25\.0%.*10\.49 W.*28\.7%/);
  assert.match(read(90,{armLambda:0.5}), /电流节点.*调回 0\.25λ/);
});

test('S2 以整度筛选同时符合电阻和跨度条件的最大功率方案', () => {
  const candidates = Array.from({length:180}, (_, i) => computeVDipole(i + 1))
    .filter(m => m.rRadOhm >= 48 && m.rRadOhm <= 52 && 15*Math.sin(m.gammaDeg*Math.PI/360) <= 12);
  const best = candidates.reduce((a,b) => a.pRadW > b.pRadW ? a : b);
  assert.equal(best.gammaDeg, 106);
  assert.match(read(106), /24\.89 W.*49\.78 Ω.*11\.98 cm.*两项都合格/);
  assert.match(read(107), /50\.36 Ω.*12\.06 cm.*跨度超过/);
  assert.match(read(105), /两项都合格.*1\.00 mm.*试试收拢一度/);
  assert.match(read(104), /11\.82 cm.*两项都合格.*1\.80 mm.*能再留出/);
});

test('S2 在零度单独切换至有间距双线，不再显示重合模型的功率或电阻', () => {
  const closed = read(0);
  assert.match(closed, /有限间距双线.*残余场幅比0\.0628/);
  assert.doesNotMatch(closed, /总辐射功率|辐射电阻/);
  assert.match(read(0,{s:0.005}), /残余场幅比0\.0314/);
});

test('S2 双线结构、固定标尺与归一化方向图并列，换挡不改变单线基准', () => {
  for (const [s, mm, ratio] of [[.01, 3, .0628], [.005, 1.5, .0314], [.5, 150, 2]]) {
    const html = renderToStaticMarkup(experiment(0, {s, patternScale:'db'}));
    assert.ok(html.includes('沿 z 轴相距 ' + mm + ' mm，电流方向相反'));
    assert.match(html, /间距夸张示意.*按本档峰值归一.*固定单线为 1/);
    assert.match(html, /单线<\/span>.*width:50%.*1\.0000.*0\.0628.*0\.0314/);
    assert.ok(html.includes('当前 ' + s + 'λ'));
    assert.ok(html.includes(ratio.toFixed(4)));
  }
  assert.doesNotMatch(read(90), /间距夸张示意|固定单线/);
});
