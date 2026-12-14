import * as THREE from 'three';
import { fresnelRadius } from './propagationGeometry';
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
  const radius = 0.46;
  root.position.lerpVectors(tx, rx, 0.5);
  root.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), axis.normalize());
  parent.add(root);

  const geo = new THREE.SphereGeometry(1, 72, 48);
  const glass = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { weight: { value: 1 } },
    vertexShader: `
      varying float facing;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        facing = abs(dot(normalize(normalMatrix * normal), normalize(-p.xyz)));
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform float weight;
      varying float facing;
      void main() {
        float rim = pow(1. - clamp(facing, 0., 1.), 2.);
        gl_FragColor = vec4(mix(vec3(0.002,0.19,0.22), vec3(0.04,0.95,0.87), rim),
                            weight * (0.40 + 0.58 * rim));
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
  const net = contours(root, disposables, '#ccfff8', [
    ...Array.from({ length: 8 }, (_, i) => (t: number) => sample(t, i * tau / 8)),
    ...Array.from({ length: 7 }, (_, i) => (t: number) => sample((i + 1) / 8, t * tau)),
  ], 0.45);
  const clearance = contours(root, disposables, '#ffe58e', [
    t => sample(t, Math.PI, 0.6), t => sample(0.5, t * tau, 0.6),
  ], 0.95);
  disposables.push(geo, glass);
  return (weight: number) => {
    glass.uniforms.weight.value = weight;
    net.opacity = 0.48 * weight;
    clearance.opacity = weight * weight;
    root.visible = weight > 0.01;
  };
}

// A tapered, fading visual envelope. The local +Y tip is placed at the
// lens centre and the axis intersects the railway above the running surface.
export function buildRailBeam(
  parent: THREE.Object3D, source: THREE.Vector3, target: THREE.Vector3, disposables: Disposable[],
) {
  const dir = target.clone().sub(source);
  const length = dir.length();
  const geo = new THREE.ConeGeometry(0.205, length, 36, 16, true);
  const mat = new THREE.ShaderMaterial({
    uniforms: { weight: { value: 1 }, phase: { value: 0 } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `
      varying float t;
      void main() {
        t = 1. - uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying float t;
      uniform float weight, phase;
      void main() {
        float pulse = pow(0.5 + 0.5 * cos(6.283185 * (3. * t - phase)), 12.);
        float fade = 1. - smoothstep(0.63, 1., t);
        gl_FragColor = vec4(1., 0.40 + pulse * 0.35, 0.048, weight * fade * (0.22 + pulse * 0.19));
        #include <colorspace_fragment>
      }`,
  });
  const cone = new THREE.Mesh(geo, mat);
  cone.position.lerpVectors(source, target, 0.5);
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.normalize());
  parent.add(cone);
  disposables.push(geo, mat);
  return (phase: number, weight: number) => {
    cone.visible = weight > 0.01;
    mat.uniforms.weight.value = weight;
    mat.uniforms.phase.value = phase;
  };
}
