import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CH01_ANTENNA_SPECS,
  CH01_CINEMA_DURATION_SEC,
  VHF_DIPOLE_AXIS,
  evaluateAntennaGain3D,
  evaluateCinemaState,
  gainToHeatmapRgb,
  gainToVisualRadius,
  orbitPoseToCartesian,
} from './ch01ScalePhysics';

test('AM monopole tower has horizon maximum, zenith null, and zero below ground', () => {
  const horizonGain = evaluateAntennaGain3D('am-tower', 1, 0, 0);
  const horizonGainZ = evaluateAntennaGain3D('am-tower', 0, 0, 1);
  const zenithGain = evaluateAntennaGain3D('am-tower', 0, 1, 0);
  const undergroundGain = evaluateAntennaGain3D('am-tower', 0.5, -0.5, 0.5);

  assert.ok(horizonGain > 0.99, `expected horizon gain ~1, got ${horizonGain}`);
  assert.ok(Math.abs(horizonGain - horizonGainZ) < 1e-6, 'expected 360° azimuthal omnidirectionality');
  assert.equal(zenithGain, 0, 'expected exact null straight overhead');
  assert.equal(undergroundGain, 0, 'expected ground plane to block lower hemisphere');
});

test('VHF half-wave dipole has equatorial torus peak and deep axial nulls along its rod', () => {
  const axialNullPos = evaluateAntennaGain3D(
    'vhf-dipole',
    VHF_DIPOLE_AXIS.x,
    VHF_DIPOLE_AXIS.y,
    VHF_DIPOLE_AXIS.z,
  );
  const axialNullNeg = evaluateAntennaGain3D(
    'vhf-dipole',
    -VHF_DIPOLE_AXIS.x,
    -VHF_DIPOLE_AXIS.y,
    -VHF_DIPOLE_AXIS.z,
  );
  const upPerp = evaluateAntennaGain3D('vhf-dipole', 0, 1, 0);
  // Perpendicular vector in XZ plane: (-z, 0, x)
  const sidePerp = evaluateAntennaGain3D('vhf-dipole', -VHF_DIPOLE_AXIS.z, 0, VHF_DIPOLE_AXIS.x);

  assert.equal(axialNullPos, 0, 'expected zero gain along +rod axis');
  assert.equal(axialNullNeg, 0, 'expected zero gain along -rod axis');
  assert.ok(upPerp > 0.99, `expected peak perpendicular upward, got ${upPerp}`);
  assert.ok(sidePerp > 0.99, `expected peak perpendicular horizontally, got ${sidePerp}`);
});

test('3.5 GHz microstrip patch projects broadside dome along +Z with shielded back hemisphere', () => {
  const boresight = evaluateAntennaGain3D('uhf-patch', 0, 0, 1);
  const off45 = evaluateAntennaGain3D('uhf-patch', Math.SQRT1_2, 0, Math.SQRT1_2);
  const back = evaluateAntennaGain3D('uhf-patch', 0, 0, -1);

  assert.ok(boresight > 0.99, `expected boresight peak ~1, got ${boresight}`);
  assert.ok(off45 > 0.45 && off45 < 0.72, `expected broadside ~45° decay, got ${off45}`);
  assert.equal(back, 0, 'expected ground plane to shield -Z');
});

test('28/77 GHz 4x4 mmWave AiP produces sharper pencil beam than patch plus real sidelobes', () => {
  const boresight = evaluateAntennaGain3D('mmwave-aip', 0, 0, 1);
  // Check 25° off boresight: mmWave 4x4 should be much narrower than single patch
  const angle25 = (25 * Math.PI) / 180;
  const aipAt25 = evaluateAntennaGain3D('mmwave-aip', Math.sin(angle25), 0, Math.cos(angle25));
  const patchAt25 = evaluateAntennaGain3D('uhf-patch', Math.sin(angle25), 0, Math.cos(angle25));

  assert.ok(boresight > 0.99, `expected peak 1 at +Z, got ${boresight}`);
  assert.ok(
    aipAt25 < patchAt25 * 0.45,
    `expected sharper mmWave pencil beam (${aipAt25}) vs patch (${patchAt25})`,
  );

  // Sample sidelobe region (35°..65° in XZ plane) to confirm real sidelobe petal exists
  let maxSidelobe = 0;
  for (let deg = 35; deg <= 65; deg += 1) {
    const rad = (deg * Math.PI) / 180;
    const g = evaluateAntennaGain3D('mmwave-aip', Math.sin(rad), 0, Math.cos(rad));
    if (g > maxSidelobe) maxSidelobe = g;
  }
  assert.ok(
    maxSidelobe > 0.14 && maxSidelobe < 0.36,
    `expected physical ~-13 dB sidelobe (~0.22), got ${maxSidelobe}`,
  );
  assert.ok(
    gainToVisualRadius('mmwave-aip', maxSidelobe) > maxSidelobe,
    'expected visual compression to make sidelobes legible in 3D',
  );
});

test('9.2s cinema reel cycles through all 4 antennas and uses oblique views for +Z broadside faces', () => {
  assert.ok(
    CH01_CINEMA_DURATION_SEC >= 5 && CH01_CINEMA_DURATION_SEC <= 10,
    'cinema loop should be between 5 and 10 seconds',
  );

  const visited = new Set<string>();
  const beatDuration = CH01_CINEMA_DURATION_SEC / CH01_ANTENNA_SPECS.length;

  for (let i = 0; i < CH01_ANTENNA_SPECS.length; i++) {
    const midTime = (i + 0.45) * beatDuration;
    const state = evaluateCinemaState(midTime);
    visited.add(state.activeId);
    assert.ok(
      state.bloomWeights[state.activeId] > 0.9,
      `expected active antenna ${state.activeId} bloomed near 1`,
    );

    const spec = CH01_ANTENNA_SPECS[i];
    if (spec.facesFrontNormal) {
      assert.ok(
        Math.abs(state.camera.azimuthDeg) >= 32,
        `expected oblique camera azimuth (>=32°) for +Z antenna ${spec.id}, got ${state.camera.azimuthDeg}`,
      );
    }
  }

  assert.equal(visited.size, 4, 'expected all 4 antennas to be visited in one loop');
});

test('color ramp and orbit-to-cartesian helpers stay finite and bounded', () => {
  for (const v of [0, 0.25, 0.5, 0.75, 1]) {
    const [r, g, b] = gainToHeatmapRgb(v);
    assert.ok(r >= 0 && r <= 1 && g >= 0 && g <= 1 && b >= 0 && b <= 1);
  }
  const p = orbitPoseToCartesian({
    azimuthDeg: 45,
    elevationDeg: 30,
    distance: 5,
    target: { x: 1, y: 0.5, z: 0 },
  });
  assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z));
  assert.ok(p.y > 2.5, 'expected positive height above target for +30° elevation');
});
