import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { groundArrival, initialGround, S2GroundImage, type S2State } from '../../components/ch04/S2GroundImage.tsx';
import { elevationPattern } from '../../kernel/wire/ground.ts';
import { resolveSectionDomIds } from '../../utils/sectionAnchorResolver.ts';
import { imageComponents } from './MirrorTrial.tsx';
import { roofReading, roofSweep } from './RoofDesign.tsx';

test('4.2 镜像电荷的速度与电流分别反转法向分量和切向分量',()=>{
  for (const a of [0,31,45,68,90]) {
    const {vx,vz,jx,jz}=imageComponents(a);
    assert.ok(Math.abs(vx-Math.cos(a*Math.PI/180)) < 1e-12);
    assert.ok(Math.abs(vz+Math.sin(a*Math.PI/180)) < 1e-12);
    assert.equal(jx,-vx);
    assert.equal(jz,-vz);
  }
});

test('S2 在同一观察方向从相长到相消再到相长，干土保留残余场',()=>{
  for (const [h,expected] of [[.5,2],[1,0],[1.5,2]]) {
    const a=groundArrival({...initialGround,h});
    assert.ok(Math.abs(a.distance-h)<1e-12);
    assert.ok(Math.abs(a.mag-expected)<1e-12);
    assert.ok(Math.abs(Math.abs(a.lag)-(expected ? 0:180))<1e-9);
    assert.ok(Math.abs(a.mag-elevationPattern('horizontal_halfwave',h).samples[30].mag)<1e-12);
  }
  const dry = groundArrival({...initialGround,ground:'dry',h:1});
  assert.ok(dry.mag>0 && dry.mag<1);
  const vertical = groundArrival({...initialGround,type:'vertical_short',h:1});
  assert.ok(Math.abs(vertical.mag-2)<1e-12);
});

test('S2 单极子仅在 PEC 下报输入阻抗，方向图零点与传播相消分开解释',()=>{
  const render=(patch:Partial<S2State>)=>renderToStaticMarkup(
    <S2GroundImage state={{...initialGround,...patch}} onChange={()=>{}}/>);
  for (const type of ['horizontal_halfwave','vertical_halfwave','vertical_short','monopole_qwave'] as const) {
    const real = render({type,ground:'custom'});
    assert.doesNotMatch(real,/NaN|Infinity|单极子输入阻抗/);
    assert.match(real,/电导率/);
  }
  assert.match(render({type:'vertical_short',probeDeg:90}),/轴线/);
  assert.match(render({type:'monopole_qwave',h:0}),/36\.54/);
  assert.match(render({h:1}),/等幅反相/);
  assert.match(render({viewMode:'ripple'}),/<canvas/);
});

test('4.8 固定实物参数扫 88–108 MHz，单点通过不代表整段通过',()=>{
  const values=roofSweep(75);
  assert.equal(values.length,201);
  for (const i of [0,20,120,170,200]) {
    const freq=88+i/10;
    assert.equal(values[i].frequency,freq);
    assert.equal(values[i].vswr,roofReading(freq,75).vswr);
  }
  assert.ok(values[120].vswr<2 && values[200].vswr>2);
  assert.ok(values.every(v=>Number.isFinite(v.vswr)));
});

test('第四章原有八台实验均可直接访问，各自仅出现一次，正文推导之后无需展开',()=>{
  const source=readFileSync('src/chapters/Chapter04.tsx','utf8');
  const ids=['s4-1','s4-2','s4-1','s4-3','s4-4','s4-5','s4-6','chu-limit'];
  ids.forEach((id,i)=>{
    const lab='S'+(1+i);
    assert.deepEqual(resolveSectionDomIds(4,lab).slice(0,2),[lab,id]);
    const part=source.split('<section id="'+id+'"')[1].split('</section>')[0];
    const pattern=new RegExp('<'+lab+'[A-Z][a-zA-Z0-9]+ state=');
    assert.equal(source.split(pattern).length,2);
    const before=part.split(pattern)[0];
    assert.ok(before.includes("derive('D"+[1,3,2,4,5,6,7,8][i]+"')"));
    assert.equal((before.match(/<More /g)??[]).length,(before.match(/<\/More>/g)??[]).length);
    assert.match(before,/<(?:WireAtlas|YagiAtlas) /);
    assert.ok(part.split(pattern)[1].includes('practice('));
  });
});

