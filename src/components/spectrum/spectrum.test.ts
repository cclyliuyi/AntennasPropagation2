import test from 'node:test';
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Box3, Mesh } from 'three';
import { BOOK_CHAPTERS } from '../../data/bookCatalog.ts';
import { makeAir } from './airModels.ts';
import { makeSurface } from './surfaceModels.ts';
import { ids, platforms, preview } from './platforms.ts';
import { beamSpan, missions, reading, ridgeAmplitude, seaPower, sinrDb } from './missions.ts';
import { sources } from './sources.ts';
import { formatPublicationHash, parsePublicationHash } from '../../utils/urlHashRouter.ts';
import { formatNavLabels } from '../../utils/navHistory.ts';

test('全景任务、平台与天线均有可回查的资料和教材入口',()=>{
  for(const key of [...ids,'panorama','cloud'] as const) assert.ok(existsSync('public'+preview(key)), key);
  const hash = formatPublicationHash('book','spectrum');
  assert.equal(hash,'#book/spectrum');
  assert.deepEqual(parsePublicationHash(hash),{view:'book',section:'spectrum'});
  assert.equal(formatNavLabels('book','spectrum').label,'电磁空间大作战');
  const lessons = new Set(BOOK_CHAPTERS.flatMap(ch=>ch.sections.map(s=>s.num)));
  const references = new Set<string>();
  function checkRefs(keys:string[]) {
    assert.ok(keys.length);
    for (const k of keys) {
      assert.ok(sources[k], k);
      assert.equal(new URL(sources[k].url).protocol,'https:');
      references.add(k);
    }
  }
  assert.equal(new Set(missions.map(m=>m.id)).size,missions.length);
  for (const m of missions) {
    assert.ok(lessons.has(m.lesson));
    assert.ok(m.targets.every(id=>ids.includes(id)));
    checkRefs(m.refs);
  }
  for (const id of ids) for (const a of platforms[id].antennas) checkRefs(a[3]);
  assert.deepEqual([...references].sort(),Object.keys(sources).sort());
});

test('滑块全域均有明确判定，零雨强和零干扰保留为观察基线',()=>{
  for (const m of missions) {
    const [,lo,hi,x0] = m.knob;
    assert.ok(lo <= x0 && x0 <= hi);
    for (let x=lo;x<=hi;x++){
      const results=m.choices.map((_,i)=>reading(m.id,x,i));
      const baseline = x===0 && (m.id==='rain'||m.id==='noise');
      const tie = m.id==='air' && x===45;
      assert.equal(results.filter(r=>r.ok).length, baseline?0:tie?2:1, m.id+' at '+x);
      for (const r of results) assert.ok(!/NaN|Infinity/.test(r.value+r.note));
    }
  }
});

test('传播条件变化引起频点、站址和气象波束选择翻转',()=>{
  assert.equal(reading('rain',50,0).value,'2.910 dB/km');
  assert.equal(reading('rain',50,1).value,'0.00263 dB/km');
  assert.ok(reading('sky',60,0).ok && reading('sky',62,1).ok);
  assert.ok(Math.abs(ridgeAmplitude(0)-.5)<1e-10);
  assert.ok(reading('ridge',0,0).ok && reading('ridge',1,1).ok);
  assert.ok(Math.abs(seaPower(180)-.09)<1e-10);
  assert.ok(Math.abs(seaPower(360)-2.89)<1e-10);
  assert.ok(beamSpan(12,7.8)<beamSpan(100,.95));
  assert.ok(beamSpan(13,7.8)>beamSpan(100,.95));
  assert.equal(sinrDb(0),20);
  assert.equal(sinrDb(9),10);
  assert.equal(reading('image',10,1).value,'23.79 cm');
});

test('每一组天线都能在轻量模型中独立定位，两个保护罩均可拆分',()=>{
  for (const id of ids) {
    const model = id==='truck'||id==='ship'||id==='weather'||id==='coast' ? makeSurface(id) : makeAir(id);
    const antennas = platforms[id].antennas;
    for (let i=0;i<antennas.length;i++) {
      const mesh = model.getObjectByName('antenna-'+i);
      assert.ok(mesh instanceof Mesh,id+' / '+i);
      const bb = new Box3().setFromObject(mesh,true);
      assert.ok(!bb.isEmpty() && [...bb.min,...bb.max].every(Number.isFinite));
    }
    assert.equal(!!model.getObjectByName('radome'),id==='plane'||id==='weather');
    let faces=0;
    model.traverse(part=>{
      if(part instanceof Mesh) {
        faces+=(part.geometry.index?.count ?? part.geometry.attributes.position.count)/3;
        part.geometry.dispose();
        part.material.dispose();
      }
    });
    assert.ok(faces>0 && faces<30000,id+' triangles '+faces);
  }
});
