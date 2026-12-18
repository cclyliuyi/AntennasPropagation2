import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { analyzeHelix, designLpda, solveLpdaCarrel } from '../../kernel/wire/index.ts';
import { probeHelix, S6HelixSandbox } from './S6HelixSandbox.tsx';
import { bandSamples, LPDA_PRESETS, S7LpdaScanner } from './S7LpdaScanner.tsx';

const axial = { cLambda:1, alphaDeg:13, turns:10, sense:'RHCP', showUnrolled:false } as const;

test('S6 目标移到轴线外时，目标方向性与轴上峰值可给出不同选型', () => {
  const series = [5,10,20].map(turns=>analyzeHelix({...axial,turns}));
  assert.deepEqual(series.map(a=>probeHelix(a,0)?.dbi?.toFixed(2)), ['11.60','14.22','16.58']);
  assert.deepEqual(series.map(a=>probeHelix(a,20)?.dbi?.toFixed(2)), ['9.76','10.71','8.35']);
  for (const a of series) {
    const probe = probeHelix(a,20)!;
    assert.ok(Math.abs(probe.mag - a.patternCut.find(p=>p.thetaDeg===20)!.mag) < 1e-12);
    assert.ok(Math.abs(probeHelix(a,0)!.phase!+360+180/a.geometry.turns)<1e-9);
    assert.equal(probeHelix(a,90)!.dbi, null);
  }
  const lh = analyzeHelix({...axial,sense:'LHCP'});
  assert.deepEqual(probeHelix(lh,20),probeHelix(series[1],20));
});

test('S6 轴比、方向图和极化交互保留，过渡区和过长法向模不显示失效模型的读数', () => {
  const render = (patch:{ cLambda?:number; turns?:number }) =>
    renderToStaticMarkup(<S6HelixSandbox state={{...axial,...patch}} onChange={()=>{}}/>);
  const html = render({});
  for (const label of ['S6 · 旗舰','目标偏离螺旋轴的角度','右旋 RHCP','播放行波与电场','10.71 dBi','Kraus','展开一圈','全屏']) {
    assert.ok(html.includes(label),label);
  }
  for (const patch of [{cLambda:.65,turns:10},{cLambda:1.4,turns:10},{cLambda:.3,turns:30}]) {
    assert.doesNotMatch(render(patch),/Kraus|dBi|播放行波/);
  }
  assert.match(render({cLambda:.2,turns:4}),/侧向极化/);
});

test('S7 三种预设在同频点比较几何代价和匹配，保持 75 Ω 馈电', () => {
  const cases = LPDA_PRESETS.slice(0,3).map(p=>{
    const design = designLpda(p);
    const result = solveLpdaCarrel({design,freqMhz:p.scanFreqMhz});
    return [result.freqMhz,result.z0Feed,design.nElements,design.boomLengthM.toFixed(2),result.vswr.toFixed(2)];
  });
  assert.deepEqual(cases,[[150,75,16,'3.81','1.27'],[150,75,10,'2.07','2.45'],[150,75,29,'8.23','1.11']]);
});

test('S7 抽样、逐杆表与单点扫描使用同一阵列，接近整波长和截断会提示复核', () => {
  const design = designLpda(LPDA_PRESETS[0]);
  const rows = bandSamples(design);
  assert.equal(rows.length,11);
  assert.deepEqual([rows[0].freqMhz,rows.at(-1)?.freqMhz],[100,300]);
  const sample = rows.find(row=>row.freqMhz===240)!;
  assert.equal(sample.vswr.toFixed(2),'2.28');
  assert.equal(sample.uncertain,true);
  assert.equal(sample.activeElementIndex,solveLpdaCarrel({design,freqMhz:240}).activeElementIndex);
  const html = renderToStaticMarkup(<S7LpdaScanner state={{ ...LPDA_PRESETS[0], fMaxMhz:980, tau:.96 }} onChange={()=>{}}/>);
  for (const label of ['S7 · 旗舰','当前只对最长的 32 根求解','与经典几何对照','自动扫频','3D 立体结构','各单元尺寸与电流相量表','相位','抽样可能漏掉窄峰']) {
    assert.ok(html.includes(label),label);
  }
  assert.equal((html.match(/aria-label="调到 /g) ?? []).length,11);
});
