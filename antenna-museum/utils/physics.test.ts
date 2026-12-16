import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PatternSchematicSvg } from '../components/PatternSchematicSvg.tsx';
import { detectCurrentBookAnchor, formatNavLabels } from '../../src/utils/navHistory.ts';
import { formatPublicationHash, parsePublicationHash } from '../../src/utils/urlHashRouter.ts';
import {
  ANTENNA_CATEGORIES,
  PLANNED_100_ROADMAP,
  SPECIMENS,
} from '../data/catalog.ts';
import {
  computeWavelengthM,
  computeWavenumber,
  countSpecimensByTag,
  eval3DRadiationGain,
  filterSpecimens,
  formatWavenumberRange,
  sample3DRadiationMesh,
  samplePolarPattern,
} from './physics.ts';

test('catalog taxonomy holds 10 categories, 100 roadmap entries, and all 100/100 live specimens (10/10 per category)', () => {
  assert.equal(ANTENNA_CATEGORIES.length, 10);
  assert.equal(PLANNED_100_ROADMAP.length, 100);
  assert.equal(SPECIMENS.length, 100);

  const uniqueRoadmapIds = new Set(PLANNED_100_ROADMAP.map((r) => r.id));
  assert.equal(uniqueRoadmapIds.size, 100);

  const implementedRoadmap = PLANNED_100_ROADMAP.filter((r) => r.implemented);
  assert.equal(implementedRoadmap.length, 100);

  // Every single one of the 10 major categories must now be 10/10 COMPLETE!
  for (const cat of ANTENNA_CATEGORIES) {
    const count = SPECIMENS.filter((s) => s.categoryId === cat.id).length;
    assert.equal(count, 10, `Category ${cat.code} (${cat.id}) should be 10/10 complete, got ${count}`);
  }

  // Verify Cassegrain (#042) boresight is strictly perpendicular to parabolic reflector (~150 deg up-left)
  const cassegrain = SPECIMENS.find((s) => s.id === '042');
  assert.ok(cassegrain);
  assert.ok(
    cassegrain.schematic.boresightAngleDeg >= 145 && cassegrain.schematic.boresightAngleDeg <= 155,
    `Cassegrain boresight must point perpendicular to dish (~150 deg), got ${cassegrain.schematic.boresightAngleDeg}`
  );

  // Every specimen must declare valid SVG phase center coordinates inside 400x300 viewBox
  for (const spec of SPECIMENS) {
    assert.ok(
      implementedRoadmap.some((r) => r.id === spec.id),
      `Live specimen ${spec.id} must match roadmap entry`
    );
    const { x, y } = spec.schematic.phaseCenter;
    assert.ok(x >= 80 && x <= 320, `Specimen ${spec.id} phaseCenter.x=${x} in bounds`);
    assert.ok(y >= 60 && y <= 240, `Specimen ${spec.id} phaseCenter.y=${y} in bounds`);
  }
});

test('wavenumber k = 2*pi/lambda and wavelength physics calculations across VLF to THz', () => {
  const lam300 = computeWavelengthM(300);
  assert.ok(Math.abs(lam300 - 0.9993) < 0.002);

  const k300 = computeWavenumber(300);
  assert.ok(Math.abs(k300 - 2 * Math.PI) < 0.01);

  // VLF 20 kHz (0.02 MHz) -> wavelength ~ 15 km and formatted in mrad/m
  const lamVlf = computeWavelengthM(0.02);
  assert.ok(lamVlf > 14900 && lamVlf < 15100);
  const vlfLabel = formatWavenumberRange(0.014, 0.03);
  assert.match(vlfLabel, /mrad\/m$/);

  const label = formatWavenumberRange(300000, 1000000);
  assert.match(label, /rad\/m$/);
});

test('cross-category tag filter spans multiple categories including radar, UWB, and vertical pol', () => {
  const broadband = filterSpecimens(SPECIMENS, {
    categoryId: 'all',
    activeTags: ['宽带 / UWB'],
    query: '',
  });
  const categories = new Set(broadband.map((s) => s.categoryId));
  assert.ok(broadband.length >= 20);
  assert.ok(categories.size >= 7);

  const radarFamily = filterSpecimens(SPECIMENS, {
    categoryId: 'radar',
    activeTags: [],
    query: '',
  });
  assert.equal(radarFamily.length, 10); // Full 10/10 radar category live!

  const verticalPol = filterSpecimens(SPECIMENS, {
    categoryId: 'all',
    activeTags: ['垂直线极化'],
    query: '',
  });
  assert.ok(verticalPol.length >= 15, 'Vertical polarization tag must include GP, Sleeve, VLF, Discone, TEM Horn, Potter, Brick AESA, etc.');

  const counts = countSpecimensByTag(SPECIMENS);
  assert.equal(counts['宽带 / UWB'], broadband.length);
});

test('far-field models cover the collection and agree with selected limiting cases', () => {
  // 1. Half-wave dipole E-plane nulls along axis, maxima broadside
  const dipE = samplePolarPattern('dipole', 'E', 360);
  assert.ok(dipE[0].normGain < 0.01);
  assert.ok(dipE[90].normGain > 0.99);

  // 2. Slotted waveguide 3D fan-blade anisotropy: narrow along propagation (phi=0), wide perpendicular (phi=pi/2)
  const theta25 = (25 * Math.PI) / 180;
  const slotNarrow = eval3DRadiationGain('slotted_waveguide', theta25, 0);
  const slotWide = eval3DRadiationGain('slotted_waveguide', theta25, Math.PI / 2);
  assert.ok(slotNarrow < 0.25, `Slotted waveguide must be narrow along propagation axis at 25 deg, got ${slotNarrow}`);
  assert.ok(slotWide > 0.78, `Slotted waveguide must remain wide perpendicular to propagation at 25 deg, got ${slotWide}`);

  // 3. OAM vortex l=1 has strict central phase-singularity null along boresight (theta=0) and off-axis ring
  assert.ok(eval3DRadiationGain('oam_vortex', 0, 0) < 0.01, 'OAM 3D vortex must have central null');
  assert.ok(eval3DRadiationGain('oam_vortex', (24 * Math.PI) / 180, 0) > 0.85, 'OAM 3D vortex must peak off-axis');

  // 4. Cosecant-squared reflector (#046): strong upward csc^2(theta) sky shoulder at +20 deg elevation (phi=0)
  //    and sharp below-horizon ground clutter cutoff at -15 deg elevation (phi=pi)
  const cscUp20 = eval3DRadiationGain('cosecant_reflector', (20 * Math.PI) / 180, 0);
  const cscDown15 = eval3DRadiationGain('cosecant_reflector', (15 * Math.PI) / 180, Math.PI);
  assert.ok(cscUp20 > 0.35, `Cosecant-squared reflector must sustain sky coverage at +20 deg, got ${cscUp20}`);
  assert.ok(cscDown15 < 0.05, `Cosecant-squared reflector must cut off sharply below horizon at -15 deg, got ${cscDown15}`);

  // 5. Choke-ring GNSS (#087): strong upper-hemisphere zenith gain and extreme below-horizon anti-multipath rejection (<0.02)
  const chokeZenith = eval3DRadiationGain('choke_ring_gnss', 0, 0);
  const chokeBelow = eval3DRadiationGain('choke_ring_gnss', (115 * Math.PI) / 180, 0);
  assert.ok(chokeZenith > 0.95, `Choke-ring GNSS must peak near zenith, got ${chokeZenith}`);
  assert.ok(chokeBelow < 0.02, `Choke-ring GNSS must strongly reject below-horizon multipath, got ${chokeBelow}`);

  // 6. NVIS dipole (#016): strong skyward zenith dome (theta=0) and sharp below-ground suppression (theta=120 deg)
  const nvisZenith = eval3DRadiationGain('nvis_dipole', 0, 0);
  const nvisGround = eval3DRadiationGain('nvis_dipole', (120 * Math.PI) / 180, 0);
  assert.ok(nvisZenith > 0.98, `NVIS dipole must peak straight up toward ionosphere, got ${nvisZenith}`);
  assert.ok(nvisGround < 0.02, `NVIS dipole must suppress below-ground radiation, got ${nvisGround}`);

  // 7. Full-wave quad loop (#008): bidirectional broadside maxima perpendicular to loop (theta=0, pi) and an in-plane null along the fed edge
  assert.ok(eval3DRadiationGain('fullwave_quad_loop', 0, 0) > 0.99, '1-lambda quad loop peaks perpendicular to loop plane');
  assert.ok(eval3DRadiationGain('fullwave_quad_loop', Math.PI, 0) > 0.99, '1-lambda quad loop is bidirectional broadside');
  assert.ok(eval3DRadiationGain('fullwave_quad_loop', Math.PI / 2, 0) < 0.01, 'quad loop null along the fed edge');

  // 8. Hertzian dipole (#001): exact sin(theta) law is strictly broader at 45 deg than half-wave dipole
  const hertz45 = eval3DRadiationGain('hertzian_dipole', Math.PI / 4, 0);
  const halfwave45 = eval3DRadiationGain('dipole', Math.PI / 4, 0);
  assert.ok(Math.abs(hertz45 - Math.SQRT1_2) < 1e-6, `Hertzian dipole must follow exact sin(theta), got ${hertz45}`);
  assert.ok(hertz45 > halfwave45 + 0.05, 'Hertzian dipole 90-deg HPBW must be broader than half-wave 78-deg HPBW');

  // 9. Potter dual-mode horn (#033): rotational E/H beam symmetry (phi=0 equals phi=pi/2)
  const potterE = eval3DRadiationGain('potter_dual_mode_horn', (20 * Math.PI) / 180, 0);
  const potterH = eval3DRadiationGain('potter_dual_mode_horn', (20 * Math.PI) / 180, Math.PI / 2);
  assert.ok(Math.abs(potterE - potterH) < 1e-6, 'Potter dual-mode horn must have rotationally symmetric E/H cuts');

  // 10. H-plane sectoral horn (#034): wide vertical E-plane fan (phi=0) vs narrow horizontal H-plane (phi=pi/2)
  const secE = eval3DRadiationGain('sectoral_horn', (25 * Math.PI) / 180, 0);
  const secH = eval3DRadiationGain('sectoral_horn', (25 * Math.PI) / 180, Math.PI / 2);
  assert.ok(secE > 0.78 && secH < 0.55, `Sectoral horn must be wide in E-plane (${secE}) and narrow in H-plane (${secH})`);

  // 11. Magnetically coupled NFC readers have a separate near-field illustration.
  assert.throws(() => eval3DRadiationGain('nfc_ferrite_coil', 0, 0), /near-field/);

  // 12. Ingestible medical capsule (#100): quasi-isotropic coverage (> 0.55 everywhere) to survive GI tumbling
  assert.ok(eval3DRadiationGain('ingestible_capsule', 0, 0) > 0.55, 'Capsule must avoid deep axial nulls');
  assert.ok(eval3DRadiationGain('ingestible_capsule', Math.PI / 2, 0) > 0.95, 'Capsule peaks broadside');

  // 13. Beverage traveling-wave wire (#017): strong unidirectional end-fire F/B ratio (> 20:1 field ratio)
  assert.ok(eval3DRadiationGain('beverage_wire', 0, 0) > 0.99, 'Beverage wire peaks toward terminated far end');
  assert.ok(eval3DRadiationGain('beverage_wire', Math.PI, 0) < 0.05, 'Beverage terminating resistor suppresses rear wave');

  // 14. Cavity-backed conformal slot (#040): strictly unidirectional upper radiation, zero fuselage leakage
  assert.ok(eval3DRadiationGain('cavity_backed_slot', 0, 0) > 0.98, 'Cavity-backed slot peaks outward broadside');
  assert.ok(eval3DRadiationGain('cavity_backed_slot', (130 * Math.PI) / 180, 0) < 0.02, 'Metallic cavity blocks rear leakage');

  // 15. 28 GHz Smartphone 1x4 AiP module (#079): narrow along 1x4 row (phi=0), broad perpendicular fan (phi=pi/2)
  const aipNarrow = eval3DRadiationGain('mmwave_aip_module', (28 * Math.PI) / 180, 0);
  const aipWide = eval3DRadiationGain('mmwave_aip_module', (28 * Math.PI) / 180, Math.PI / 2);
  assert.ok(aipNarrow < 0.35 && aipWide > 0.72, `1x4 AiP must be narrow along array (${aipNarrow}) and wide orthogonal (${aipWide})`);

  // 15b. SIW staggered slot array (#039): true 3D fan-blade anisotropy (narrow along propagation u, wide across v)
  const siwNarrow = eval3DRadiationGain('siw_slotted_array', theta25, 0);
  const siwWide = eval3DRadiationGain('siw_slotted_array', theta25, Math.PI / 2);
  assert.ok(siwNarrow < 0.28 && siwWide > 0.75, `SIW slot array must be narrow along waveguide (${siwNarrow}) and wide across (${siwWide})`);

  // 15c. Electrically small magnetic loop (#007): deep axial null along loop normal (theta=0) and max torus in loop plane (theta=pi/2)
  assert.ok(eval3DRadiationGain('magnetic_loop', 0, 0) < 0.01, 'Magnetic loop must have strict axial null along loop normal');
  assert.ok(eval3DRadiationGain('magnetic_loop', Math.PI / 2, 0) > 0.99, 'Magnetic loop peaks in loop plane');

  // 16. All far-field models have finite, non-empty meshes and 2D cuts.
  for (const spec of SPECIMENS) {
    if (spec.schematic.kind === 'nfc_ferrite_coil') continue;
    const mesh = sample3DRadiationMesh(spec.schematic.kind, {
      cx: spec.schematic.phaseCenter.x,
      cy: spec.schematic.phaseCenter.y,
      radius: spec.schematic.patternRadius,
      boresightAngleDeg: spec.schematic.boresightAngleDeg,
      boresightTiltDeg: spec.schematic.boresightTiltDeg,
      rollDeg: spec.schematic.rollDeg,
      secondaryScanDeg: spec.schematic.secondaryScanDeg,
    });
    assert.ok(mesh.quads.length > 20, `Specimen ${spec.id} should produce >20 3D quads`);
    assert.ok(mesh.eCutPath.startsWith('M'), `Specimen ${spec.id} eCutPath valid`);
    assert.ok(mesh.hCutPath.startsWith('M'), `Specimen ${spec.id} hCutPath valid`);
    assert.ok(Number.isFinite(mesh.boresightTip.x) && Number.isFinite(mesh.boresightTip.y));

    // The top and bottom strips cover y=0..34 and 258..300.
    const shapes = [mesh.eCutPath, mesh.hCutPath, ...mesh.secondaryWireCurves, ...mesh.quads.map(q => q.points)];
    for (const path of shapes) {
      for (const [, x, y] of path.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)) {
        assert.ok(+x >= 1 && +x <= 399 && +y >= 35 && +y <= 257, `${spec.id}: clipped point (${x}, ${y})`);
      }
    }
    for (const plane of ['E', 'H'] as const) {
      const pts = samplePolarPattern(spec.schematic.kind, plane, 180);
      assert.equal(pts.length, 180);
      for (const p of pts) {
        assert.ok(Number.isFinite(p.normGain));
        assert.ok(p.normGain >= 0 && p.normGain <= 1.0001);
      }
    }
  }
});

test('museum URL, history label and restoration anchor agree', () => {
  const hash = formatPublicationHash('book', 'antenna-museum');
  assert.equal(hash, '#book/antenna-museum');
  assert.deepEqual(parsePublicationHash(hash), {view: 'book', section: 'antenna-museum'});
  assert.equal(formatNavLabels('book', 'antenna-museum').label, '天线博物馆');
  const doc = {getElementById: (id: string) => id === 'antenna-museum' ? {} : null} as Document;
  assert.equal(detectCurrentBookAnchor(doc), 'antenna-museum');
});

test('polar and projected cuts use the same local frame and the correct plane', () => {
  for (const kind of ['dipole', 'folded_dipole', 'hertzian_dipole', 'gp_monopole'] as const) {
    assert.ok(samplePolarPattern(kind, 'H').every(p => Math.abs(p.normGain - 1) < 1e-9));
    assert.equal(samplePolarPattern(kind, 'E')[0].normGain, 0);
  }
  const mesh = sample3DRadiationMesh('dipole', {cx: 200, cy: 150, radius: 80, boresightAngleDeg: 0, boresightTiltDeg: 0});
  assert.ok(mesh.hCutPath.startsWith('M200.0,70.0'));
  assert.ok(mesh.eCutPath.startsWith('M200.0,150.0'));
  assert.ok(samplePolarPattern('magnetic_loop', 'E').every(p => p.normGain === 1));
  assert.equal(samplePolarPattern('magnetic_loop', 'H')[0].normGain, 0);
  assert.ok(Math.abs(samplePolarPattern('magnetic_loop', 'H')[45].normGain - Math.SQRT1_2) < 1e-9);
  assert.ok(Math.abs(samplePolarPattern('fullwave_quad_loop', 'H')[90].normGain - Math.SQRT1_2) < 1e-9);
  for (const kind of ['slotted_waveguide', 'siw_slotted_array'] as const) {
    assert.ok(samplePolarPattern(kind, 'E')[25].normGain > 0.75);
    assert.ok(samplePolarPattern(kind, 'H')[25].normGain < 0.3);
  }
});

test('fixed Butler ports and near-field NFC labels are represented separately', () => {
  const primary = samplePolarPattern('butler_matrix', 'E', 3600);
  const other = samplePolarPattern('butler_matrix', 'E', 3600, -48.6);
  assert.ok(primary[145].normGain > 0.999 && other[3114].normGain > 0.999);
  assert.ok(primary[0].normGain < 0.7);
  const specimen = SPECIMENS.find(s => s.id === '090')!;
  for (const mode of ['overlay', 'standalone'] as const) {
    const html = renderToStaticMarkup(createElement(PatternSchematicSvg, {specimen, mode}));
    assert.match(html, /近场磁耦合/);
    assert.doesNotMatch(html, /E 面|H 面|参考点|增益|相位中心/);
  }
});
