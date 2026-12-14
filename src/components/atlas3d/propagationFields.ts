import * as THREE from 'three';
import { fresnelRadius, zoneMidRadius } from './propagationGeometry';
import type { Disposable } from './propagationProps';

// Sparse parametric curves avoid showing triangulation as physical structure.
export function contours(
  parent: THREE.Object3D, disposables: Disposable[], color: string,
  curves: Array<(t: number) => THREE.Vector3>, opacity: number,
) {
  const points: THREE.Vector3[] = [];
  for (const curve of curves) {
    let last = curve(0);
    for (let i = 1; i <= 96; i++) {
      const next = curve(i / 96);
      points.push(last, next);
      last = next;
    }
  }
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false });
  const lines = new THREE.LineSegments(geometry, mat);
  lines.renderOrder = 5;
  parent.add(lines);
  disposables.push(geometry, mat);
  return mat;
}

export function buildFresnelVolume(
  parent: THREE.Object3D, tx: THREE.Vector3, rx: THREE.Vector3, disposables: Disposable[],
) {
  const root = new THREE.Group();
  const axis = rx.clone().sub(tx);
  const half = axis.length() * 0.5;
  const radius = zoneMidRadius;
  root.position.lerpVectors(tx, rx, 0.5);
  root.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), axis.normalize());
  parent.add(root);

  const geo = new THREE.SphereGeometry(1, 112, 72);
  const glass = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { weight: { value: 1 } },
    vertexShader: `
      varying float facing;
      varying vec3 local;
      void main() {
        local = position;
        vec4 p = modelViewMatrix * vec4(position, 1.);
        facing = abs(dot(normalize(normalMatrix * normal), normalize(-p.xyz)));
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform float weight;
      varying float facing;
      varying vec3 local;
      void main() {
        float rim = pow(1. - clamp(facing, 0., 1.), 3.0);
        float u = (local.x + 1.) * 0.5;
        float a = atan(local.y, local.z) / 6.2831853;
        // Static reference grid on the zone boundary. Only the underlying
        // signal path moves; this surface is a clearance guide.
        vec2 lattice = vec2(u * 12., a * 8.);
        vec2 d = abs(fract(lattice + 0.5) - 0.5) / max(fwidth(lattice), vec2(0.001));
        float grid = 1. - smoothstep(0., 0.92, min(d.x, d.y));
        float points = 1. - smoothstep(0.4, 1.55, length(d));
        float axis = 1. - smoothstep(0., 0.004, abs(u - 0.5));
        float detail = grid * 0.34 + points * 0.58 + axis * 0.28;
        vec3 tint = mix(vec3(0.0,0.115,0.20), vec3(0.0,0.75,0.98), rim);
        gl_FragColor = vec4(tint + vec3(0.34,1.,1.) * (detail + rim * rim),
          weight * min(1., 0.29 + 0.67 * rim + detail));
        #include <colorspace_fragment>
      }`,
  });
  const shell = new THREE.Mesh(geo, glass);
  shell.scale.set(half, radius, radius);
  shell.renderOrder = 4;
  root.add(shell);
  const sample = (t: number, angle: number, fraction = 1) => {
    const r = fraction * fresnelRadius(t, radius);
    return new THREE.Vector3((2 * t - 1) * half, r * Math.cos(angle), r * Math.sin(angle));
  };
  const tau = Math.PI * 2;
  const clearance = contours(root, disposables, '#ffcd49', [
    t => sample(t, Math.PI, 0.6), t => sample(0.5, t * tau, 0.6),
  ], 0.95);
  disposables.push(geo, glass);
  return (weight: number) => {
    glass.uniforms.weight.value = weight;
    clearance.opacity = weight * weight;
    root.visible = weight > 0.01;
  };
}

// Short luminous packets on a continuously visible centreline. Distance,
// rather than the normalized curve parameter, drives both paths at the same
// visual speed. This animation does not encode RF carrier phase or power.
export function signalPath(
  parent: THREE.Object3D, points: THREE.Vector3[], color: string, disposables: Disposable[],
  fadeEnd = false,
) {
  const root = new THREE.Group();
  parent.add(root);
  const phase = { value: 0 }, weight = { value: 1 };
  const length = points.slice(1).reduce((sum, p, i) => sum + p.distanceTo(points[i]), 0);
  let offset = 0;
  for (let i = 1; i < points.length; i++) {
    const segment = new THREE.LineCurve3(points[i - 1], points[i]);
    const span = segment.getLength();
    for (const [radius, alpha] of [[0.011, 1], [0.024, 0.26], [0.053, 0.115], [0.09, 0.047]]) {
      const tube = new THREE.TubeGeometry(segment, 1, radius, 12);
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false,
        blending: alpha === 1 ? THREE.NormalBlending : THREE.AdditiveBlending,
        uniforms: {
          tint: { value: new THREE.Color(color) }, weight, phase,
          opacityScale: { value: alpha }, start: { value: offset }, span: { value: span },
          fadeEnd: { value: fadeEnd }, total: { value: length },
        },
        vertexShader: `
          varying float distanceAlong;
          uniform float start, span;
          void main() {
            distanceAlong = start + uv.x * span;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
          }`,
        fragmentShader: `
          varying float distanceAlong;
          uniform vec3 tint;
          uniform float weight, phase, opacityScale, total;
          uniform bool fadeEnd;
          void main() {
            float delay = fract(phase - distanceAlong / 1.26);
            float packet = exp(-delay * 10.) + 0.9 * exp(-(1.-delay) * 75.);
            float fade = fadeEnd ? 1.-smoothstep(.66, 1., distanceAlong/total) : 1.;
            float glow = opacityScale < 1. ? 0.62 + 1.85 * packet : 1.;
            vec3 light = mix(tint, vec3(1.), min(1., packet * 1.35));
            gl_FragColor = vec4(light, weight * fade * opacityScale * glow);
            #include <colorspace_fragment>
          }`,
      });
      const mesh = new THREE.Mesh(tube, mat);
      mesh.renderOrder = alpha === 1 ? 7 : 6;
      root.add(mesh);
      disposables.push(tube, mat);
    }
    offset += span;
  }
  return (progress: number, strength: number) => {
    root.visible = strength > 0.01;
    phase.value = progress;
    weight.value = strength;
  };
}

// Start with the finite aperture of each lens, then show slight spreading.
// Transverse wavefronts move away from the lens, perpendicular to the axis.
export function buildRailBeam(
  parent: THREE.Object3D, source: THREE.Vector3, target: THREE.Vector3, disposables: Disposable[],
) {
  const dir = target.clone().sub(source);
  const length = dir.length();
  const updateAxis = signalPath(parent, [source, target], '#ffc148', disposables, true);
  const geo = new THREE.CylinderGeometry(0.062, 0.165, length, 48, 1, true);
  const mat = new THREE.ShaderMaterial({
    uniforms: { weight: { value: 1 }, phase: { value: 0 }, span: { value: length } },
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 coords;
      varying float facing;
      void main() {
        coords = vec2(1. - uv.y, uv.x);
        vec4 p = modelViewMatrix * vec4(position, 1.);
        facing = abs(dot(normalize(normalMatrix * normal),normalize(-p.xyz)));
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec2 coords;
      varying float facing;
      uniform float weight, phase, span;
      void main() {
        float t = coords.x;
        float wave = fract(t * span / 1.26 - phase + 0.5) - 0.5;
        float front = 1. - smoothstep(0.002, 0.014, abs(wave));
        float trail = exp(-abs(wave) * 11.);
        float rim = pow(1.-clamp(facing,0.,1.), 4.);
        float fade = (1. - smoothstep(0.66, 1., t)) * smoothstep(.012,.052,t);
        vec3 color = mix(vec3(1.,.42,.033), vec3(1.,.93,.5), front + 0.42 * rim);
        gl_FragColor = vec4(color, weight * fade * (0.11 + 0.32 * rim + 0.24 * trail + 0.56 * front));
        #include <colorspace_fragment>
      }`,
  });
  const beam = new THREE.Mesh(geo, mat);
  beam.position.lerpVectors(source, target, 0.5);
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.normalize());
  beam.renderOrder = 4;
  parent.add(beam);
  disposables.push(geo, mat);
  return (phase: number, weight: number) => {
    updateAxis(phase, weight);
    beam.visible = weight > 0.01;
    mat.uniforms.weight.value = weight;
    mat.uniforms.phase.value = phase;
  };
}
