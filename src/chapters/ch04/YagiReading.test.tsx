import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { YagiAperture, YagiAtlas, apertureReading } from './YagiReading.tsx';
import { smallYagi } from './YagiTrial.tsx';
import { twoRods } from './WireTrials.tsx';
import { directorSeries } from '../../components/ch04/S5YagiStudio.tsx';

test('4.4 导入用同功率、同距离的单振子作基准，场相量与方向图给出同一前后比', () => {
  const source = smallYagi('single',.50);
  assert.ok(Math.abs(source.front-1)<1e-8 && Math.abs(source.back-1)<1e-8);
  for (const length of [.40,.44,.47,.50,.56]) {
    const {front,back,result} = smallYagi('with_reflector',length);
    const fields = twoRods(length,true,.25);
    assert.ok(Math.abs(front/back - (fields.front.amplitude/fields.back.amplitude)**2) < 1e-9);
    assert.ok(Math.abs(10*Math.log10(front/back) - result.fbDb)<1e-9);
    assert.ok(Math.abs(fields.before.separation - Math.abs(fields.passive!.iRelPhaseDeg))<1e-9);
  }
  const symmetric = smallYagi('yagi3',.44);
  assert.ok(Math.abs(symmetric.front - symmetric.back)<1e-9);
  const opposite = smallYagi('with_director',.5);
  assert.ok(opposite.front>opposite.back && opposite.back>1);
});

test('4.4 固定主梁跨度时比较根数与间距，端面观察沿用实际阵列的正前方增益', () => {
  const best = (pitch:number) => directorSeries(pitch,.003).filter(r=>r.boomLambda<=1.25)
    .sort((a,b)=>b.dForwardDbi-a.dForwardDbi)[0];
  assert.equal(best(.25).elements.length,6);
  assert.equal(best(.20).elements.length,7);
  assert.equal((best(.20).dForwardDbi-best(.25).dForwardDbi).toFixed(3),'0.126');
  const {config} = smallYagi('yagi3',.5);
  assert.equal(apertureReading(config).area.toFixed(2),'5.49');
  const reversed = smallYagi('with_reflector',.40);
  assert.equal(apertureReading(reversed.config).dB,reversed.result.dForwardDbi);
  assert.ok(reversed.result.directivityDbi>reversed.result.dForwardDbi);
  const html = renderToStaticMarkup(<YagiAperture state={config}/>);
  assert.match(html,/5\.49 m²/);
});

test('4.4 工程图谱区分现场照片、结构渲染和应用图，保留来源与部件说明',()=>{
  const html=renderToStaticMarkup(<YagiAtlas photo="yagi-in-service.jpg"/>);
  for (const s of ['yagi-in-service.jpg','File:YagiAntenna.jpg','CC0','结构渲染图','放大结构图','反射器','有源振子','引向器','应用场景']) {
    assert.ok(html.includes(s),s);
  }
});
