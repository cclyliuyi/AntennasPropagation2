import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ANTENNA_GALLERY_LIST,
  ANTENNA_GALLERY_CATALOG,
  ANTENNA_FAMILIES,
  getAntennasByChapter,
  getAntennaById,
  getPrimaryImagePlate,
  hasAntennaVideo,
} from './antennaGalleryData';
import { findActiveCue, parseVtt } from '../utils/vttParser';

test('every chapter (Ch01–Ch12, 100% book coverage) has dedicated showcase entries', () => {
  const expectedChapters = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  for (const ch of expectedChapters) {
    const items = getAntennasByChapter(ch);
    assert.ok(items.length >= 1, `Chapter ${ch} should have at least one showcase entry`);
  }
  assert.equal(
    ANTENNA_GALLERY_LIST.length,
    24,
    'Textbook should contain all 19 upper-part antenna/bench entries + 5 radiowave propagation scene entries',
  );
});

test('every showcase entry has at least 2 visual plates and unique figure codes', () => {
  const seenCodes = new Set<string>();
  for (const entry of ANTENNA_GALLERY_LIST) {
    assert.ok(
      entry.plates.length >= 2,
      `Entry ${entry.id} must have at least 2 plates (hardware/scene + companion), got ${entry.plates.length}`,
    );
    for (const plate of entry.plates) {
      assert.ok(plate.title.trim().length > 0, `Plate ${plate.figureCode} must have a non-empty title`);
      assert.ok(plate.caption.trim().length >= 20, `Plate ${plate.figureCode} must have a detailed caption`);
      assert.ok(plate.alt.trim().length > 0, `Plate ${plate.figureCode} must have accessible alt text`);
      assert.ok(!seenCodes.has(plate.figureCode), `Duplicate figureCode detected: ${plate.figureCode}`);
      seenCodes.add(plate.figureCode);
    }
  }
  assert.equal(seenCodes.size, 48, '24 entries x 2 plates should yield 48 unique figure codes');
});

test('every showcase entry provides structured distinctive features, reading guide, and valid family metadata', () => {
  const validFamilies = new Set<string>(ANTENNA_FAMILIES);
  for (const entry of ANTENNA_GALLERY_LIST) {
    assert.ok(validFamilies.has(entry.family), `${entry.id} must belong to a valid family`);
    assert.ok(entry.sectionAnchor.trim().length >= 3, `${entry.id} needs a sectionAnchor for TOC jumping`);
    assert.ok(entry.readingGuide.trim().length >= 12, `${entry.id} needs a pedagogical readingGuide`);
    assert.ok(entry.distinctive.band.trim().length > 0, `${entry.id} needs band`);
    assert.ok(entry.distinctive.gain.trim().length > 0, `${entry.id} needs gain`);
    assert.ok(entry.distinctive.polarization.trim().length > 0, `${entry.id} needs polarization`);
    assert.ok(entry.distinctive.signature.trim().length >= 12, `${entry.id} needs distinctive signature`);
    assert.ok(entry.distinctive.strengths.length >= 2, `${entry.id} needs at least 2 engineering strengths`);
    assert.ok(entry.distinctive.tradeoff.trim().length >= 10, `${entry.id} needs physical tradeoff`);
    const primary = getPrimaryImagePlate(entry);
    assert.ok(primary.svgId, `${entry.id} primary plate should resolve cleanly with an SVG fallback/identifier`);
  }
});

test('all 35 photorealistic image assets exist on disk and match catalog 1:1', () => {
  const rootDir = process.cwd();
  const imagePlates = ANTENNA_GALLERY_LIST.flatMap((entry) =>
    entry.plates.filter((p) => p.kind === 'image'),
  );
  assert.equal(imagePlates.length, 35, 'Expected exactly 35 generated photorealistic image plates');

  const uniquePaths = new Set<string>();
  for (const plate of imagePlates) {
    assert.ok(plate.imageSrc, `Image plate ${plate.figureCode} missing imageSrc`);
    assert.ok(
      plate.imageSrc.startsWith('/src/assets/images/'),
      `Image path ${plate.imageSrc} must be rooted at /src/assets/images/`,
    );
    assert.ok(!uniquePaths.has(plate.imageSrc), `Image asset reused across multiple entries: ${plate.imageSrc}`);
    uniquePaths.add(plate.imageSrc);
    const absPath = path.join(rootDir, plate.imageSrc.slice(1));
    assert.ok(fs.existsSync(absPath), `Generated image file missing on disk: ${absPath}`);
    const stat = fs.statSync(absPath);
    assert.ok(stat.size > 10_000, `Generated image ${absPath} unexpectedly small (${stat.size} bytes)`);
  }

  const imagesDir = path.join(rootDir, 'src', 'assets', 'images');
  const allDiskImages = fs.readdirSync(imagesDir).filter((f) => /\.(jpg|jpeg|png|webp)$/i.test(f));
  const coverImages = allDiskImages.filter((f) => f.startsWith('cover_plate_'));
  assert.ok(coverImages.length >= 1, 'Expected generated homepage cover Plate I artwork on disk');
  const workshopImages = allDiskImages.filter((f) => f.startsWith('workshop_'));
  assert.ok(workshopImages.length >= 6, 'Expected generated capstone workshop plates on disk');
  const hwImages = allDiskImages.filter((f) => f.startsWith('hw_'));
  assert.ok(hwImages.length >= 6, 'Expected generated interactive hardware realism renders on disk');
  const diskImages = allDiskImages.filter(
    (f) => !f.startsWith('cover_plate_') && !f.startsWith('workshop_') && !f.startsWith('hw_'),
  );
  assert.equal(
    diskImages.length,
    uniquePaths.size,
    `Expected exact 1:1 match between gallery disk images (${diskImages.length}) and catalog image plates (${uniquePaths.size})`,
  );

  // Verify all 11 dual-photo spreads (10 antennas + Ch09 LOS/HSR Luneburg)
  for (const id of [
    'dipole-loop',
    'monopole-ground',
    'helical-axial',
    'log-periodic',
    'planar-spiral',
    'phased-array',
    'slotted-waveguide',
    'reflectarray-transmitarray',
    'microstrip-patch',
    'massive-mimo',
    'prop-los-hsr',
  ]) {
    const entry = getAntennaById(id);
    assert.ok(entry, `Missing entry ${id}`);
    assert.equal(
      entry.plates.every((p) => p.kind === 'image' && Boolean(p.imageSrc)),
      true,
      `${id} should have photorealistic renders for both plates`,
    );
    assert.equal(entry.plates[1].hasSchematicToggle, true, `${id} second plate should retain schematic toggle`);
  }

  assert.equal(getAntennaById('ch01-electrical-scale')?.chapter, 1);
  assert.equal(getAntennaById('ch01-electrical-scale')?.plates[0].figureCode, '图 1.A');
  assert.equal(getAntennaById('ch01-electrical-scale')?.plates[1].figureCode, '图 1.B');
  assert.equal(getAntennaById('ch03-vna-metrics')?.chapter, 3);
  assert.equal(getAntennaById('ch03-vna-metrics')?.plates[0].figureCode, '图 3.A');
  assert.equal(getAntennaById('ch03-vna-metrics')?.plates[1].figureCode, '图 3.B');
  assert.equal(getAntennaById('planar-spiral')?.chapter, 4);
  assert.equal(getAntennaById('log-periodic')?.chapter, 4);
  assert.equal(getAntennaById('offset-parabolic')?.chapter, 6);
  assert.equal(getAntennaById('reflectarray-transmitarray')?.chapter, 6);
  assert.equal(getAntennaById('reflectarray-transmitarray')?.plates[0].figureCode, '图 6.G');
  assert.equal(getAntennaById('reflectarray-transmitarray')?.plates[1].figureCode, '图 6.H');
  assert.equal(getAntennaById('slotted-waveguide')?.chapter, 7);
  // Ch07 reading order: §7.1 slotted-waveguide (图 7.A/7.B) -> §7.2 microstrip-patch (图 7.C/7.D) -> §7.6 pifa-terminal (图 7.E/7.F)
  const ch07Entries = getAntennasByChapter(7);
  assert.equal(ch07Entries[0]?.id, 'slotted-waveguide');
  assert.equal(ch07Entries[0]?.plates[0].figureCode, '图 7.A');
  assert.equal(ch07Entries[0]?.plates[1].figureCode, '图 7.B');
  assert.equal(ch07Entries[1]?.id, 'microstrip-patch');
  assert.equal(ch07Entries[1]?.plates[0].figureCode, '图 7.C');
  assert.equal(ch07Entries[1]?.plates[1].figureCode, '图 7.D');
  assert.equal(ch07Entries[2]?.id, 'pifa-terminal');
  assert.equal(ch07Entries[2]?.plates[0].figureCode, '图 7.E');
  assert.equal(ch07Entries[2]?.plates[1].figureCode, '图 7.F');
  assert.equal(getAntennaById('anechoic-chamber')?.chapter, 8);
  assert.equal(getAntennaById('prop-los-hsr')?.chapter, 9);
  assert.equal(getAntennaById('prop-ground-wave')?.chapter, 9);
  assert.equal(getAntennaById('prop-troposcatter')?.chapter, 10);
  assert.equal(getAntennaById('prop-skywave-hf')?.chapter, 11);
  // Ch12 reading order: §12.2 urban multipath (图 12.A / 12.B) precedes §12.5 RIS/MSA (图 12.C / 12.D)
  const ch12Entries = getAntennasByChapter(12);
  assert.equal(ch12Entries[0]?.id, 'prop-urban-multipath');
  assert.equal(ch12Entries[0]?.plates[0].figureCode, '图 12.A');
  assert.equal(ch12Entries[0]?.plates[1].figureCode, '图 12.B');
  assert.equal(ch12Entries[1]?.id, 'ris-metasurface');
  assert.equal(ch12Entries[1]?.plates[0].figureCode, '图 12.C');
  assert.equal(ch12Entries[1]?.plates[1].figureCode, '图 12.D');
  assert.equal(getAntennaById('nonexistent'), undefined);
});

test('video explainer catalog entries reference valid public assets and sorted chapter beats', () => {
  const rootDir = process.cwd();
  assert.equal(hasAntennaVideo('phased-array'), true);

  const entriesWithVideo = ANTENNA_GALLERY_LIST.filter((e) => Boolean(e.videoExplainer));
  assert.ok(entriesWithVideo.length >= 1, 'Expected at least 1 antenna video explainer');

  for (const entry of entriesWithVideo) {
    const v = entry.videoExplainer!;
    assert.ok(v.title.trim().length > 0, `${entry.id} video title required`);
    assert.ok(v.subtitle.trim().length > 0, `${entry.id} video subtitle required`);
    assert.ok(v.durationSec > 0, `${entry.id} video durationSec must be > 0`);
    assert.ok(v.chapters.length >= 1, `${entry.id} video must define chapter beats`);

    for (let i = 1; i < v.chapters.length; i++) {
      assert.ok(
        v.chapters[i].timeSec >= v.chapters[i - 1].timeSec,
        `${entry.id} video chapters must be sorted chronologically`,
      );
    }

    const videoAbs = path.join(rootDir, 'public', v.videoSrc);
    const posterAbs = path.join(rootDir, 'public', v.posterSrc);
    assert.ok(fs.existsSync(videoAbs), `Missing video asset on disk: ${videoAbs}`);
    assert.ok(fs.existsSync(posterAbs), `Missing video poster on disk: ${posterAbs}`);
    assert.ok(fs.statSync(videoAbs).size > 100_000, `Video asset unexpectedly small: ${videoAbs}`);

    if (v.subtitlesSrc) {
      const vttAbs = path.join(rootDir, 'public', v.subtitlesSrc);
      assert.ok(fs.existsSync(vttAbs), `Missing VTT asset on disk: ${vttAbs}`);
      const rawVtt = fs.readFileSync(vttAbs, 'utf8');
      const cues = parseVtt(rawVtt);
      assert.ok(cues.length >= 10, `Expected >=10 parsed VTT cues, got ${cues.length}`);
      assert.ok(findActiveCue(cues, 2.0)?.text.includes('波束'), 'Expected active cue around 2.0s');
    }
  }
});
