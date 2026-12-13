import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SPECIMEN_3D_CONFIGS,
  besselJ1,
  evaluateAiryPattern,
  evaluateSpecimenCinema,
  evaluateSpecimenGain3D,
  type Specimen3DId,
} from './specimenPhysics';
import { ANTENNA_GALLERY_LIST } from '../../data/antennaGalleryData';

test('dipole-loop demonstrates exact orthogonal E-dipole and H-loop 3D duality', () => {
  // Electric dipole (vertical Y): peak on horizon, exact null along ±Y
  assert.ok(evaluateSpecimenGain3D('dipole-loop', 1, 0, 0, 'primary') > 0.99);
  assert.ok(evaluateSpecimenGain3D('dipole-loop', 0, 0, 1, 'primary') > 0.99);
  assert.equal(evaluateSpecimenGain3D('dipole-loop', 0, 1, 0, 'primary'), 0);

  // Shielded magnetic loop (XY plane, normal ±Z): peak in XY plane, exact null along ±Z
  assert.ok(evaluateSpecimenGain3D('dipole-loop', 1, 0, 0, 'secondary') > 0.99);
  assert.ok(evaluateSpecimenGain3D('dipole-loop', 0, 1, 0, 'secondary') > 0.99);
  assert.equal(evaluateSpecimenGain3D('dipole-loop', 0, 0, 1, 'secondary'), 0);
});

test('yagi-dipole concentrates energy forward along +Z with strong front-to-back suppression', () => {
  const forward = evaluateSpecimenGain3D('yagi-dipole', 0, 0, 1);
  const backward = evaluateSpecimenGain3D('yagi-dipole', 0, 0, -1);
  const sideTipNull = evaluateSpecimenGain3D('yagi-dipole', 1, 0, 0);

  assert.ok(forward > 0.99, `expected peak along +Z, got ${forward}`);
  assert.ok(backward < 0.25, `expected strong back suppression, got ${backward}`);
  assert.equal(sideTipNull, 0, 'expected dipole tip null along ±X');
});

test('helical-axial produces forward axial beam along +Z with shielded back hemisphere', () => {
  const boresight = evaluateSpecimenGain3D('helical-axial', 0, 0, 1);
  const off20 = evaluateSpecimenGain3D(
    'helical-axial',
    Math.sin((20 * Math.PI) / 180),
    0,
    Math.cos((20 * Math.PI) / 180),
  );
  const back = evaluateSpecimenGain3D('helical-axial', 0, 0, -1);

  assert.ok(boresight > 0.99);
  assert.ok(off20 > 0.4 && off20 < 0.85, `expected ~38° HPBW decay at 20°, got ${off20}`);
  assert.equal(back, 0, 'expected ground reflector cup to shield -Z');
});

test('parabolic-dish uses accurate Bessel J1 Airy diffraction with narrow pencil beam and concentric sidelobes', () => {
  // Known math benchmark: J1(3.8317) ≈ 0 (first zero of J1)
  assert.ok(Math.abs(besselJ1(3.83170597)) < 1e-4);
  assert.equal(evaluateAiryPattern(0), 1);

  const boresight = evaluateSpecimenGain3D('parabolic-dish', 0, 0, 1);
  // 15° off-axis should be far down from main pencil beam
  const deg15 = (15 * Math.PI) / 180;
  const off15 = evaluateSpecimenGain3D('parabolic-dish', Math.sin(deg15), 0, Math.cos(deg15));
  assert.ok(boresight > 0.99);
  assert.ok(off15 < 0.25, `expected narrow parabolic pencil beam at 15°, got ${off15}`);

  // Confirm first Airy sidelobe exists (~0.132 amplitude at u ≈ 5.136 -> sinθ ≈ 0.458 -> ~27°)
  let maxSidelobe = 0;
  for (let deg = 22; deg <= 34; deg += 0.5) {
    const rad = (deg * Math.PI) / 180;
    const g = evaluateSpecimenGain3D('parabolic-dish', Math.sin(rad), 0, Math.cos(rad));
    if (g > maxSidelobe) maxSidelobe = g;
  }
  assert.ok(
    maxSidelobe > 0.1 && maxSidelobe < 0.2,
    `expected physical first Airy sidelobe (~0.13), got ${maxSidelobe}`,
  );
});

test('monopole-ground radiates strictly in upper hemisphere with exact zenith null', () => {
  assert.ok(evaluateSpecimenGain3D('monopole-ground', 1, 0, 0) > 0.99);
  assert.ok(evaluateSpecimenGain3D('monopole-ground', 0, 0, 1) > 0.99);
  assert.equal(evaluateSpecimenGain3D('monopole-ground', 0, 1, 0), 0);
  assert.equal(evaluateSpecimenGain3D('monopole-ground', 0.5, -0.2, 0.5), 0);
});

test('slotted-waveguide produces razor-narrow azimuth (X) and broad elevation (Y) fan beam', () => {
  const boresight = evaluateSpecimenGain3D('slotted-waveguide', 0, 0, 1);
  const deg25 = (25 * Math.PI) / 180;
  const offAz = evaluateSpecimenGain3D('slotted-waveguide', Math.sin(deg25), 0, Math.cos(deg25));
  const offEl = evaluateSpecimenGain3D('slotted-waveguide', 0, Math.sin(deg25), Math.cos(deg25));

  assert.ok(boresight > 0.99);
  assert.ok(offEl > 0.75, `expected wide elevation blade at 25°, got ${offEl}`);
  assert.ok(offAz < 0.25, `expected narrow azimuth blade at 25°, got ${offAz}`);
});

test('microstrip-patch 77 GHz 3T4R has wider TX azimuth than RX azimuth', () => {
  const deg20 = (20 * Math.PI) / 180;
  const txAz = evaluateSpecimenGain3D('microstrip-patch', Math.sin(deg20), 0, Math.cos(deg20), 'primary');
  const rxAz = evaluateSpecimenGain3D('microstrip-patch', Math.sin(deg20), 0, Math.cos(deg20), 'secondary');
  assert.ok(txAz > rxAz + 0.2, `expected TX azimuth (${txAz}) wider than RX (${rxAz})`);
});

test('pifa-terminal favors rear +Z hemisphere over front screen -Z for low SAR', () => {
  const rear = evaluateSpecimenGain3D('pifa-terminal', 0, 0, 1);
  const frontScreen = evaluateSpecimenGain3D('pifa-terminal', 0, 0, -1);
  assert.ok(rear > frontScreen + 0.2, `expected low-SAR rear bias (${rear} > ${frontScreen})`);
});

test('all 24 atlas catalog entries have complete 3D configs, finite patterns, and 5-10s oblique cinema loops', () => {
  const specimenIds = Object.keys(SPECIMEN_3D_CONFIGS) as Specimen3DId[];
  // 1 (ch01-electrical-scale) + 23 specimen IDs = all 24 atlas cards
  assert.equal(specimenIds.length + 1, ANTENNA_GALLERY_LIST.length);

  for (const entry of ANTENNA_GALLERY_LIST) {
    if (entry.id === 'ch01-electrical-scale') continue;
    assert.ok(
      entry.id in SPECIMEN_3D_CONFIGS,
      `missing 3D config for gallery entry ${entry.id}`,
    );
  }

  for (const id of specimenIds) {
    const cfg = SPECIMEN_3D_CONFIGS[id];
    assert.ok(
      cfg.cinemaDurationSec >= 5 && cfg.cinemaDurationSec <= 10,
      `${id} cinema duration should be 5-10s`,
    );
    assert.ok(cfg.parts.length >= 3, `${id} should have at least 3 focus parts`);

    // Verify finite bounded far-field evaluation on cardinal axes
    for (const [dx, dy, dz] of [
      [0, 0, 1],
      [0, 0, -1],
      [1, 0, 0],
      [0, 1, 0],
      [0.577, 0.577, 0.577],
    ]) {
      const g = evaluateSpecimenGain3D(id, dx, dy, dz);
      assert.ok(Number.isFinite(g) && g >= 0 && g <= 1, `${id} gain out of bounds: ${g}`);
    }

    const beat0 = evaluateSpecimenCinema(id, cfg.cinemaDurationSec * 0.12);
    assert.ok(Number.isFinite(beat0.camera.distance) && beat0.camera.distance > 2);
    if (cfg.facesFrontNormal) {
      assert.ok(
        Math.abs(beat0.camera.azimuthDeg) >= 20,
        `${id} should open on an oblique azimuth (>=20°) to reveal +Z 3D beam depth`,
      );
    }
  }
});
