import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ANTENNA_GALLERY_LIST } from '../data/antennaGalleryData.ts';
import {
  ANTENNA_PATTERN_PROFILES,
  PLATE_FIGURE_OVERRIDES,
  buildRadiationPatternSvgData,
  evaluateNormalizedPattern,
  getPatternProfileForPlate,
} from './antennaRadiationPattern.ts';

describe('antennaRadiationPattern physics, photo-pose calibration & catalog coverage', () => {
  it('provides an explicit calibrated radiation pattern profile for every entry and every photo plate', () => {
    assert.ok(ANTENNA_GALLERY_LIST.length >= 20, 'Expected full textbook antenna catalog');
    let photoPlateCount = 0;

    for (const entry of ANTENNA_GALLERY_LIST) {
      const baseProfile = ANTENNA_PATTERN_PROFILES[entry.id];
      assert.ok(baseProfile, `Missing explicit radiation pattern profile for antennaId="${entry.id}"`);
      assert.equal(baseProfile.id, entry.id);

      let firstImageSeen = false;
      for (const plate of entry.plates) {
        if (plate.kind !== 'image') continue;
        photoPlateCount++;
        const resolved = getPatternProfileForPlate(entry.id, plate.figureCode);
        assert.ok(resolved.labelZh.length > 0);
        assert.ok(resolved.gainText.length > 0);
        assert.ok(resolved.hpbwText.length > 0);
        assert.ok(
          resolved.originX > 0.1 && resolved.originX < 0.9 && resolved.originY > 0.1 && resolved.originY < 0.9,
          `Phase center out of frame for ${plate.figureCode}: (${resolved.originX}, ${resolved.originY})`,
        );

        // Every second photo plate in a dual-photo entry must have explicit Plate-B calibration
        if (firstImageSeen) {
          assert.ok(
            PLATE_FIGURE_OVERRIDES[plate.figureCode],
            `Missing Plate-B pose/phase-center calibration override for ${entry.id} (${plate.figureCode})`,
          );
        }
        firstImageSeen = true;
      }
    }

    assert.equal(photoPlateCount, 35, 'Expected all 35 real photo plates to be verified');
  });

  it('builds finite, valid SVG geometry for every image plate in the textbook', () => {
    for (const entry of ANTENNA_GALLERY_LIST) {
      for (const plate of entry.plates) {
        const profile = getPatternProfileForPlate(entry.id, plate.figureCode);
        const svg = buildRadiationPatternSvgData(profile, 400, 300);

        assert.ok(svg.primaryPath.startsWith('M') && svg.primaryPath.endsWith('Z'));
        assert.ok(!svg.primaryPath.includes('NaN'), `NaN found in primaryPath for ${entry.id} ${plate.figureCode}`);
        assert.ok(!svg.corePath.includes('NaN'), `NaN found in corePath for ${entry.id} ${plate.figureCode}`);
        assert.ok(
          svg.peakNormalized >= 0.85 && svg.peakNormalized <= 1.0001,
          `Unexpected peakNormalized=${svg.peakNormalized} for ${entry.id} ${plate.figureCode} (${profile.kind})`,
        );
        for (const s of svg.samples) {
          assert.ok(Number.isFinite(s) && s >= 0 && s <= 1, `Out-of-bounds sample ${s} for ${entry.id}`);
        }
        assert.ok(Number.isFinite(svg.boresightEnd.x) && Number.isFinite(svg.boresightEnd.y));
      }
    }
  });

  it('matches physical photo poses and phase centers across canonical antennas', () => {
    // 图 2.A: horizontal copper half-wave dipole -> broadside peaks UP/DOWN (-94 deg) + independent right magnetic loop
    const p2a = getPatternProfileForPlate('dipole-loop', '图 2.A');
    assert.equal(p2a.boresightDeg, -94);
    assert.ok(Math.abs(p2a.originX - 0.32) < 0.02);
    const svg2a = buildRadiationPatternSvgData(p2a, 400, 300);
    assert.equal(svg2a.secondaryLobes.length, 1);
    assert.ok(svg2a.secondaryLobes[0].cx !== undefined && svg2a.secondaryLobes[0].cx > 280);

    // 图 4.C: Yagi-Uda directors point DOWN-RIGHT (+21 deg)
    const p4c = getPatternProfileForPlate('yagi-dipole', '图 4.C');
    assert.equal(p4c.boresightDeg, 21);

    // 图 4.E: vertical 6-turn copper helix shoots STRAIGHT UP (-90 deg)
    const p4e = getPatternProfileForPlate('helical-axial', '图 4.E');
    assert.equal(p4e.boresightDeg, -90);

    // 图 4.F: dual V-shaped rooftop helices -> right beam (-48 deg) + independent-origin left beam (-132 deg)
    const svg4f = buildRadiationPatternSvgData(getPatternProfileForPlate('helical-axial', '图 4.F'), 400, 300);
    assert.equal(svg4f.secondaryLobes.length, 1);
    assert.ok(svg4f.secondaryLobes[0].cx !== undefined && svg4f.secondaryLobes[0].cx < 160);

    // 图 4.G: LPDA fires toward short-element SMA feed apex DOWN-RIGHT (+35 deg)
    const p4g = getPatternProfileForPlate('log-periodic', '图 4.G');
    assert.equal(p4g.boresightDeg, 35);

    // 图 6.A: WR-90 pyramidal horn mouth opens LEFT (176 deg)
    const p6a = getPatternProfileForPlate('pyramidal-horn', '图 6.A');
    assert.equal(p6a.boresightDeg, 176);

    // 图 6.E: offset parabolic dish shoots UP-LEFT (-154 deg) above lower-left LNB
    const p6e = getPatternProfileForPlate('offset-parabolic', '图 6.E');
    assert.equal(p6e.boresightDeg, -154);

    // 图 2.B: Face-on vertical small magnetic loop -> E-plane omnidirectional circle + horizontal perspective H-plane figure-8
    const p2b = getPatternProfileForPlate('dipole-loop', '图 2.B');
    assert.equal(p2b.broadsideHeadOn, 'loop-eh-dual');
    const svg2b = buildRadiationPatternSvgData(p2b, 400, 300);
    assert.equal(svg2b.isHeadOnBroadside, true);
    assert.ok(svg2b.samples.every((s) => s === 1), 'Expected uniform omnidirectional E-plane circle in loop plane');
    assert.ok(
      svg2b.secondaryLobes.some((s) => s.renderOnTop === true && s.label?.includes('H 面')),
      'Expected perspective horizontal H-plane figure-8 overlay on 图 2.B',
    );

    // 90° straight-on planar broadside apertures radiate +z out of screen
    for (const [id, fig, expectedMode] of [
      ['planar-spiral', '图 4.I', 'circular-cp'],
      ['slotted-waveguide', '图 7.A', 'fan-vertical'],
      ['microstrip-patch', '图 7.C', 'fan-horizontal'],
      ['massive-mimo', '图 8.A', 'mimo-3d-front'],
    ] as const) {
      const prof = getPatternProfileForPlate(id, fig);
      assert.equal(prof.broadsideHeadOn, expectedMode, `Expected head-on broadside mode for ${fig}`);
      const svg = buildRadiationPatternSvgData(prof, 400, 300);
      assert.equal(svg.isHeadOnBroadside, true);
    }

    // 图 7.B: shipboard rotating marine radar bar -> non-head-on sweeping fan with mast halo
    const p7b = getPatternProfileForPlate('slotted-waveguide', '图 7.B');
    assert.equal(p7b.figureTag, '图 7.B');
    assert.equal(p7b.broadsideHeadOn, undefined);
    const svg7b = buildRadiationPatternSvgData(p7b, 400, 300);
    assert.equal(svg7b.isHeadOnBroadside, false);

    // 图 6.H: CubeSat deployable reflectarray override
    const p6h = getPatternProfileForPlate('reflectarray-transmitarray', '图 6.H');
    assert.equal(p6h.figureTag, '图 6.H');
    assert.equal(p6h.boresightDeg, -8);

    // 图 7.C: 77 GHz 3T4R asymmetric PCB -> Left wide TX (amber) + Right narrow RX (cyan)
    const svg7c = buildRadiationPatternSvgData(getPatternProfileForPlate('microstrip-patch', '图 7.C'), 400, 300);
    assert.equal(svg7c.isHeadOnBroadside, true);
    assert.ok(svg7c.cx < 160, `Expected left TX phase center (< 160), got ${svg7c.cx}`);
    const rx7c = svg7c.secondaryLobes.find((s) => s.label?.includes('RX'));
    assert.ok(rx7c && rx7c.cx !== undefined && rx7c.cx > 240, 'Expected right RX narrow beam centered > 240');

    // 图 7.D: Automotive bumper radar -> wide TX fan + narrower RX overlay beam
    const svg7d = buildRadiationPatternSvgData(getPatternProfileForPlate('microstrip-patch', '图 7.D'), 400, 300);
    assert.equal(svg7d.isHeadOnBroadside, false);
    const rx7d = svg7d.secondaryLobes.find((s) => s.label?.includes('RX'));
    assert.ok(rx7d && rx7d.renderOnTop === true, 'Expected 图 7.D RX narrow beam rendered on top of wide TX fan');

    // 图 8.B: rooftop 3-sector 5G AAU includes independent-origin left panel + right panel multi-beams
    const svg8b = buildRadiationPatternSvgData(getPatternProfileForPlate('massive-mimo', '图 8.B'), 400, 300);
    assert.equal(svg8b.isHeadOnBroadside, false);
    assert.equal(svg8b.secondaryLobes.length, 3);
    assert.ok(svg8b.secondaryLobes.some((s) => s.cx !== undefined && s.cx < 170));
  });

  it('honors core electromagnetic physics invariants across canonical antennas', () => {
    // 1. Half-wave dipole has unity peak at broadside (0 rad) and exact null along wire axis (±pi/2)
    assert.ok(evaluateNormalizedPattern('dipole-halfwave', 0) > 0.99);
    assert.ok(evaluateNormalizedPattern('dipole-halfwave', Math.PI / 2) < 0.01);
    assert.ok(evaluateNormalizedPattern('dipole-halfwave', -Math.PI / 2) < 0.01);

    // 2. High-gain parabolic dish is dramatically narrower than half-wave dipole at 20 deg off-axis
    const offAxis20 = (20 * Math.PI) / 180;
    const dishAt20 = evaluateNormalizedPattern('parabolic-dish', offAxis20);
    const dipoleAt20 = evaluateNormalizedPattern('dipole-halfwave', offAxis20);
    assert.ok(dishAt20 < 0.25 && dipoleAt20 > 0.85, `Expected dish (${dishAt20}) << dipole (${dipoleAt20}) at 20 deg`);

    // 3. Yagi-Uda has strong front-to-back asymmetry
    const yagiFwd = evaluateNormalizedPattern('yagi-endfire', 0);
    const yagiBack = evaluateNormalizedPattern('yagi-endfire', Math.PI);
    assert.ok(yagiFwd > 0.95 && yagiBack < 0.25, `Expected Yagi F/B contrast: fwd=${yagiFwd}, back=${yagiBack}`);

    // 4. HSR Luneburg lens (图 9.B) override produces symmetric bidirectional corridor beams centered on twin lenses
    const luneburgProfile = getPatternProfileForPlate('prop-los-hsr', '图 9.B');
    assert.equal(luneburgProfile.kind, 'luneburg-dual');
    assert.ok(luneburgProfile.originX > 0.72 && luneburgProfile.originY < 0.35);
    assert.ok(evaluateNormalizedPattern('luneburg-dual', 0) > 0.98);
    assert.ok(evaluateNormalizedPattern('luneburg-dual', Math.PI) > 0.98);
    assert.ok(evaluateNormalizedPattern('luneburg-dual', Math.PI / 2) < 0.1);
  });
});
