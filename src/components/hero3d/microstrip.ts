import * as THREE from 'three';
import { ch07MicrostripMetrics } from '../../utils/heroStagePhysics.ts';
import { createParametricPatternSurface, type HeroSceneBuilder } from './threeRuntime.ts';
import {
  anchor, artwork, batch, box, contact, cylinder, fieldGroup, finish, group, legend, part,
  pathPoints, port, print, ring, screw, studioFloor, trace, workshop, type FinishKit,
} from './workshop.ts';

const W = 4.54, D = 3.55;
const BASE = -1.238;
const POST_X = W / 2 - .188;
const POST_Z = D / 2 - .188;

function carrier(scene: THREE.Scene, k: FinishKit) {
  studioFloor(scene, BASE - .292);
  const base = group(scene, 0, BASE);
  contact(base, 0, -.29, 0, 7.22, 5.89, .83);
  box(base, k.rubber, W - .074, .105, D - .065, 0, -.236, 0, .043);
  box(base, k.graphite, W + .068, .152, D + .055, 0, -.136, 0, .055);
  box(base, k.nickel, W + .02, .053, D + .024, 0, -.067, 0, .015);
  box(base, k.copper, W, .049, D, 0, -.025, 0, .015);
  for (const x of [-POST_X, POST_X]) for (const z of [-POST_Z, POST_Z]) {
    cylinder(base, k.brass, .114, .026, x, 0, z, 24);
    cylinder(base, k.black, .075, .03, x, .005, z, 24);
    cylinder(base, k.steel, .044, .109, x, .066, z, 24);
  }
  anchor(base, 'gnd', -.93, 0, D * .5);
  legend(base, 'GROUND', .582, .087, -1.813, -.14, D / 2 + .03);
  batch(base);
}

function substrate(scene: THREE.Scene, k: FinishKit) {
  const pcb = group(scene);
  const epoxy = finish(0x155c49, .165, .377);
  epoxy.roughnessMap = k.pcb.roughnessMap;
  const edge = finish(0xb49c62, .14, .58);
  box(pcb, edge, W - .008, .133, D - .008, 0, -.093, 0, .022);
  for (let i = 0; i < 3; i++) {
    box(pcb, epoxy, W - .003, .009, D - .003, 0, -.059 - i * .036, 0, .003);
  }
  box(pcb, epoxy, W, .041, D, 0, -.02, 0, .016);
  for (const x of [-POST_X, POST_X]) for (const z of [-POST_Z, POST_Z]) {
    ring(pcb, k.brass, .104, .018, x, .004, z, 32);
    screw(pcb, k, x, .002, z, .084);
  }
  const silk = artwork(1024, 800, g => {
    g.strokeStyle = '#ede7c9';
    g.fillStyle = '#fcf6d8';
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(78, 28);
    g.lineTo(946, 28);
    g.lineTo(996, 78);
    g.lineTo(996, 336);
    g.moveTo(996, 462);
    g.lineTo(996, 722);
    g.lineTo(946, 772);
    g.lineTo(78, 772);
    g.lineTo(28, 722);
    g.lineTo(28, 78);
    g.lineTo(78, 28);
    g.stroke();
    g.font = 'bold 26px Consolas,monospace';
    g.fillText('PATCH   /   2.45 GHz', 94, 745);
    g.fillText('J1', 918, 308);
    g.font = '21px Consolas,monospace';
    g.fillText('L', 494, 76);
    g.fillText('W', 135, 407);
    g.fillText('RF IN', 853, 526);
    for (let j = 0; j < 7; j++) {
      for (const y of [50, 748]) {
        const x = 769 + j * 26;
        g.fillRect(x, y - (j % 3 ? 1 : 9), 3, j % 3 ? 8 : 16);
      }
    }
    for (const x of [94, 915]) for (const y of [104, 686]) {
      g.beginPath();
      g.arc(x, y, 13, 0, Math.PI * 2);
      g.stroke();
      g.fillRect(x - 22, y - 1, 44, 2);
      g.fillRect(x - 1, y - 22, 2, 44);
    }
  });
  const label = print(pcb, silk, W, D, 0, .004, 0, true);
  for (let i = 0; i < 10; i++) {
    for (const s of [-1, 1]) {
      const z = .357 * s;
      const x = 1.533 + .071 * i;
      cylinder(pcb, k.brass, .022, .012, x, .006, z, 12);
      cylinder(pcb, k.black, .011, .014, x, .007, z, 10);
    }
  }
  anchor(pcb, 'sub', -1.685, .02, .378);
  batch(pcb);
  return { pcb, epoxy, edge, label };
}

/** Thin inset-fed copper foil. The notch and feed line are real geometry. */
function copperLayer(scene: THREE.Scene, k: FinishKit) {
  const layer = group(scene);
  const patch = group(layer);
  const shape = new THREE.Shape();
  shape.moveTo(-.5, -.5);
  shape.lineTo(.5, -.5);
  shape.lineTo(.5, -.084);
  shape.lineTo(.238, -.084);
  shape.lineTo(.238, .084);
  shape.lineTo(.5, .084);
  shape.lineTo(.5, .5);
  shape.lineTo(-.5, .5);
  shape.closePath();
  const foil = new THREE.ExtrudeGeometry(shape, { depth: .02, bevelEnabled: true,
    bevelSegments: 2, bevelThickness: .005, bevelSize: .004, curveSegments: 1 });
  const strip = part(patch, foil, k.copper);
  strip.rotation.x = -Math.PI / 2;
  const line = box(layer, k.copper, 1, .022, .134, 0, .01, 0);
  const jack = group(layer, W * .5, 0, 0);
  jack.rotation.z = -Math.PI / 2;
  box(jack, k.brass, .36, .139, .558, -.047, .045, 0, .018);
  for (const s of [-1, 1]) {
    box(jack, k.brass, .065, .332, .082, .031, -.161, s * .231, .013);
    box(jack, k.alloy, .032, .181, .122, .026, -.275, s * .231, .011);
  }
  port(jack, k, 0, .121, 0, 1.612);
  cylinder(jack, k.brass, .038, .367, .022, -.188, 0, 24);
  anchor(layer, 'port', 2.597, 0, 0);
  anchor(patch, 'patch', -.216, .025, .18);
  batch(jack);
  return { layer, patch, line };
}

export const buildCh07Scene: HeroSceneBuilder = scene => {
  const k = workshop();
  carrier(scene, k);
  const {pcb, epoxy, edge, label} = substrate(scene, k);
  const {layer, patch, line} = copperLayer(scene, k);
  const field = fieldGroup(scene);
  const guides = group(field, 0, BASE, 0);
  for (const x of [-POST_X, POST_X]) for (const z of [-POST_Z, POST_Z]) {
    trace(guides, [[x, 0, z], [x, 1, z]], 0x845121, .72, .065);
  }
  const cavity = group(field, 0, BASE, 0);
  const slots = [-1, 1].map(s => {
    const g = group(cavity);
    const paths = Array.from({length: 9}, (_, i) => trace(g, pathPoints(44, f => {
      const a = f * Math.PI;
      return [s * .298 * Math.sin(a), .5 - .5 * Math.cos(a), (i - 4) * .104];
    }), s < 0 ? 0x007578 : 0xe26b11, .9));
    return { s, g, paths };
  });

  const patchPattern = createParametricPatternSurface(100, 68, {
    maxTheta: Math.PI * 0.5,
    opacity: .29, showPrincipalCuts: false,
    waveSpeed: 2.6,
  });
  field.add(patchPattern.mesh);
  let lastPatchMode = -1;

  const updatePatchPattern = (mode: number) => {
    const er = mode === 0 ? 4.4 : mode === 1 ? 2.2 : 9.8;
    const erEff = (er + 1) * 0.5 + ((er - 1) * 0.5) / Math.sqrt(1 + 12 * 0.04);
    const k0LeHalf = Math.PI / (2 * Math.sqrt(erEff));
    const k0WHalf = Math.PI / Math.sqrt(2 * (er + 1));

    patchPattern.updateSurface((theta, phi) => {
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);
      const eSlot = Math.cos(k0LeHalf * sinT * cosP);
      const argH = k0WHalf * sinT * sinP;
      const sincH = Math.abs(argH) < 1e-5 ? 1 : Math.sin(argH) / argH;
      const eTheta = Math.abs(eSlot * cosP);
      const ePhi = Math.abs(sincH * cosT * sinP);
      const mag = Math.min(1, Math.hypot(eTheta, ePhi) * Math.pow(Math.max(0, cosT), 0.25));
      return { r: .074 + mag * 1.24, norm: mag };
    });
  };

  return {
    update(elapsed, _dt, param, mode, light) {
      const m = ch07MicrostripMetrics(param, mode);
      if (lastPatchMode !== mode) {
        lastPatchMode = mode;
        epoxy.color.setHex([0x11553e, 0x244567, 0xebdebf][mode]);
        edge.color.setHex([0xb99c59, 0xc0a979, 0xddd1b1][mode]);
        label.material.color.setHex(mode === 2 ? 0x354750 : 0xffffff);
        patch.scale.x = m.patchLengthMm * .059;
        patch.scale.z = m.patchWidthMm * .059;
        const start = .239 * patch.scale.x;
        line.position.x = (start + W / 2) * .5;
        line.scale.x = W / 2 - start;
        updatePatchPattern(mode);
      }
      pcb.position.y = BASE + .166 + m.explode * .965;
      layer.position.y = pcb.position.y + .006 + m.explode * .855;
      guides.scale.y = pcb.position.y - BASE;
      guides.visible = m.explode > .045;
      cavity.scale.y = layer.position.y - BASE;
      patchPattern.mesh.position.y = layer.position.y + .035;
      patchPattern.mat.opacity = .336 - .186 * m.explode;
      slots.forEach(({s, g, paths}) => {
        g.position.x = s * patch.scale.x / 2;
        g.scale.z = patch.scale.z;
        const strength = .5 + .5 * Math.cos(3.1 * elapsed) * s;
        g.scale.x = .63 + .42 * strength;
        for (const l of paths) {
          l.material.opacity = .52 + .45 * strength;
          l.material.color.setHex(s < 0 ? light ? 0x077e84 : 0x76eddb : light ? 0xd66219 : 0xffb35a);
        }
      });
    },
  };
};
