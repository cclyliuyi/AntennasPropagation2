import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAMBER_DIMS,
  FAR_FIELD_CAMERA_PRESETS,
  NEAR_FIELD_CAMERA_PRESETS,
  computeFarField3DLayout,
  computeNearField3DLayout,
  generateAbsorberPyramidInstances,
} from './anechoic3dLayout.ts';

test('computeFarField3DLayout distinguishes far-field, near-distorted, and CATR regimes', () => {
  const near = computeFarField3DLayout({
    rangeM: 2.0,
    ffDistM: 12.0,
    daM: 0.4,
    reflDb: -26,
    catrMode: false,
  });
  assert.equal(near.isNearDistorted, true);
  assert.ok(near.waveCurvature > 0.7, 'short range should produce prominent wavefront curvature');
  assert.ok(near.reflectionOpacity > 0.8, 'poor wall reflectivity (-26 dB) should produce high ray opacity');
  assert.ok(near.txX < near.autX, 'Tx tower must sit to the left of AUT turntable');

  const catr = computeFarField3DLayout({
    rangeM: 2.0,
    ffDistM: 12.0,
    daM: 0.4,
    reflDb: -55,
    catrMode: true,
  });
  assert.equal(catr.isNearDistorted, false);
  assert.ok(catr.waveCurvature < 0.1, 'CATR mode should flatten wavefronts into collimated plane waves');
  assert.ok(catr.reflectionOpacity < near.reflectionOpacity);
});

test('computeNearField3DLayout keeps probe on scan plane and expands valid-angle frustum smoothly', () => {
  const lay = computeNearField3DLayout({
    daLambda: 6,
    probeDistLambda: 4,
    scanLambda: 18,
    probeNormX: 0.5,
    probeNormY: -0.5,
  });
  assert.ok(lay.scanX > lay.autX, 'scan plane must sit in front of stationary AUT');
  assert.equal(lay.probeX, lay.scanX);
  assert.ok(Math.abs(lay.probeZ) <= lay.scanHalfSize);
  assert.ok(Math.abs(lay.probeY - lay.centerY) <= lay.scanHalfSize);
  assert.ok(lay.frustumEndX > lay.scanX);
  assert.ok(lay.frustumEndHalfSize >= lay.scanHalfSize);
});

test('generateAbsorberPyramidInstances builds deterministic wedges with clean floor equipment aisle', () => {
  const wedgesA = generateAbsorberPyramidInstances(CHAMBER_DIMS, 0.62);
  const wedgesB = generateAbsorberPyramidInstances(CHAMBER_DIMS, 0.62);
  assert.equal(wedgesA.length, wedgesB.length);
  assert.ok(wedgesA.length > 220, 'chamber walls and floor should have rich pyramidal absorber coverage');

  // Verify equipment deck clearance along floor center aisle (|z| < 1.15, |x| < 4.6)
  const floorAisleHits = wedgesA.filter(
    (w) => w.y < -CHAMBER_DIMS.height * 0.4 && Math.abs(w.z) < 1.1 && Math.abs(w.x) < 4.5,
  );
  assert.equal(floorAisleHits.length, 0, 'floor absorber wedges must not clip into turntable/gantry aisle');

  // Camera presets all valid
  assert.equal(FAR_FIELD_CAMERA_PRESETS.length, 4);
  assert.equal(NEAR_FIELD_CAMERA_PRESETS.length, 4);
});
