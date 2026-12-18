import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { solveYagi, YAGI_PRESETS } from '../../kernel/wire/yagi.ts';
import { currentPhase, directorSeries, rodBounds, rodCurrent, S5YagiStudio } from './S5YagiStudio.tsx';

function render(preset: keyof typeof YAGI_PRESETS) {
  return renderToStaticMarkup(
    <S5YagiStudio state={{...YAGI_PRESETS[preset], foldedDriven:false, z0:50}} onChange={() => {}} />,
  );
}

test('S5 两杆和三杆的电流相位都相对有源振子，沿杆分布按中心电流归一', () => {
  const pair = solveYagi(YAGI_PRESETS.with_reflector.elements);
  const trio = solveYagi(YAGI_PRESETS.yagi3.elements);
  assert.equal(currentPhase(pair.elements[0]), '超前 115.4°');
  assert.equal(currentPhase(trio.elements[0]), '超前 138.7°');
  assert.equal(currentPhase(trio.elements[1]), '相位参考 0°');
  assert.equal(currentPhase(trio.elements[2]), '滞后 160.2°');
  for (const e of trio.elements) {
    assert.equal(rodCurrent(e, -1), 0);
    assert.ok(Math.abs(rodCurrent(e, 0) - e.iRelMag) < 1e-10);
    assert.equal(rodCurrent(e, 1), 0);
  }
  assert.equal((trio.fbDb-pair.fbDb).toFixed(2), '0.51');
  assert.equal((trio.dForwardDbi-pair.dForwardDbi).toFixed(2), '3.17');
});

test('S5 引向器数目对照只改变末端，固定间距下第 5 根反而降低正向方向性', () => {
  const series = directorSeries(.25, .003);
  assert.deepEqual(series.map(p => p.dForwardDbi.toFixed(2)), ['5.68','8.85','9.61','10.61','11.89','11.69','12.80']);
  for (let i=1; i<series.length; i++) {
    const row = series[i];
    assert.deepEqual(row.elements.slice(0,-1), series[i-1].elements);
    assert.equal(row.elements[i+1].L, .44);
    assert.equal(row.boomLambda, (i+1)*.25);
  }
  const wider = directorSeries(.30,.003);
  assert.equal(wider[6].boomLambda,2.05);
  assert.equal(wider[6].dForwardDbi.toFixed(2),'12.89');
  assert.deepEqual(rodBounds(wider[6].elements,2), [.05,.55]);
});

test('S5 单振子 H 面不显示零度波束，双杆挑战区分正前方与峰值', () => {
  assert.match(render('single'), /面内全向/);
  const html = render('gate_g3');
  assert.match(html, /2\.61 dBi/);
  assert.match(html, /峰值为 5\.86 dBi/);
  assert.match(html, /-3\.25 dB/);
  assert.match(html, /只调左杆长度/);
  assert.match(html, /慢放电流/);
  assert.match(html, /3D 结构/);
});

test('S5 旗舰同时呈现拖杆相量、两幅方向图、实时读数和逐杆编辑表', () => {
  const html = render('yagi3');
  assert.equal((html.match(/id="S5"/g) ?? []).length, 1);
  assert.ok(html.includes('S5 · 旗舰'));
  assert.ok(html.includes('八木-宇田寄生阵设计台'));
  assert.ok(html.includes('[Z][I] = [V]'));
  assert.ok(html.includes('class="yg-boom"'));
  assert.equal((html.match(/class="yg-pattern"/g) ?? []).length, 2);
  assert.ok(html.includes('class="yg-stats"'));
  for (const label of ['三单元八木', '六单元八木', '反射器间距扫描', '与双杆反射器对照', 'P6 功率守恒核验', '单元尺寸与电流相量表']) {
    assert.ok(html.includes(label), label);
  }
  for (let i = 1; i <= 3; i++) {
    assert.ok(html.includes('aria-label="单元 '+i+' 长度"'));
    assert.ok(html.includes('aria-label="单元 '+i+' 位置"'));
  }
  assert.doesNotMatch(html, /<details[^>]*>[\s\S]*单元尺寸与电流相量表/);
});
