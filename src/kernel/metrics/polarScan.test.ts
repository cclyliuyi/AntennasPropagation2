import test from 'node:test';
import assert from 'node:assert/strict';
import { polarScan, parseScanCsv } from './polarScan.ts';

test('Linear receiver sweep agrees with the ideal, circular and coherent limits',()=>{
  const linear=polarScan(0,90);
  assert.ok(linear[90].power < 1e-25);
  assert.ok(Math.abs(linear[45].power-.5)<1e-12);
  assert.ok(polarScan(1,90).every(p=>Math.abs(p.power-1)<1e-12));
  assert.ok(polarScan(1,0)[135].power<1e-25);
  assert.deepEqual(polarScan(.4,90),polarScan(.4,-90));
  assert.ok(Math.abs(polarScan(.4,90)[90].power-.16)<1e-12);
});

test('CSV input handles BOM and header, converts dBm as power and rejects invalid samples',()=>{
  assert.deepEqual(parseScanCsv('\uFEFFangle_deg,power_dBm\r\n0,-30\r\n90,-40'),[{angle:0,power:1},{angle:90,power:.1}]);
  for(const t of ['0,-2','0,2\n0,3','0,-5\n181,-5','0,-2\n5,NaN','0,-3\n45,','0,-3\n45,=1+2']) assert.throws(()=>parseScanCsv(t));
});
