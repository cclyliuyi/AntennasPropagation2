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

// Smooth curved multi-layer luminous packet path along a continuous polyline/curve.
export function curvedSignalPath(
  parent: THREE.Object3D, points: THREE.Vector3[], color: string, disposables: Disposable[],
  opts?: { fadeEnd?: boolean; radiusScale?: number; packetSpacing?: number },
) {
  const root = new THREE.Group();
  parent.add(root);
  const curve = new THREE.CatmullRomCurve3(points);
  const totalLen = curve.getLength();
  const phase = { value: 0 }, weight = { value: 1 };
  const scale = opts?.radiusScale ?? 1;
  const fadeEnd = opts?.fadeEnd ?? false;
  const spacing = opts?.packetSpacing ?? 1.48;
  const segs = Math.max(32, Math.min(72, points.length * 2));
  for (const [baseR, alpha] of [[0.012, 1], [0.026, 0.28], [0.056, 0.12], [0.095, 0.048]]) {
    const tube = new THREE.TubeGeometry(curve, segs, baseR * scale, 10, false);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      blending: alpha === 1 ? THREE.NormalBlending : THREE.AdditiveBlending,
      uniforms: {
        tint: { value: new THREE.Color(color) }, weight, phase,
        opacityScale: { value: alpha }, total: { value: totalLen },
        spacing: { value: spacing }, fadeEnd: { value: fadeEnd },
      },
      vertexShader: `
        varying float distanceAlong;
        uniform float total;
        void main() {
          distanceAlong = uv.x * total;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        varying float distanceAlong;
        uniform vec3 tint;
        uniform float weight, phase, opacityScale, total, spacing;
        uniform bool fadeEnd;
        void main() {
          float delay = fract(phase - distanceAlong / spacing);
          float packet = exp(-delay * 9.5) + 0.9 * exp(-(1. - delay) * 70.);
          float fade = fadeEnd ? 1. - smoothstep(0.62, 1., distanceAlong / total) : 1.;
          float glow = opacityScale < 1. ? 0.64 + 1.85 * packet : 1.;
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

// Translucent volumetric grazing beam cone with Fresnel edge glow and traveling wavefronts
// (for Chapter 10 Troposcatter TX/RX narrow beams converging at the common scattering volume).
export function buildVolumetricBeamCone(
  parent: THREE.Object3D,
  source: THREE.Vector3,
  target: THREE.Vector3,
  disposables: Disposable[],
  opts: { color: string; rimColor: string; rNear: number; rFar: number; reverseWave?: boolean },
) {
  const dir = target.clone().sub(source);
  const length = dir.length();
  const geo = new THREE.CylinderGeometry(opts.rFar, opts.rNear, length, 48, 1, true);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      weight: { value: 1 },
      phase: { value: 0 },
      span: { value: length },
      baseColor: { value: new THREE.Color(opts.color) },
      rimColor: { value: new THREE.Color(opts.rimColor) },
      dirSign: { value: opts.reverseWave ? -1 : 1 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying float along;
      varying float facing;
      void main() {
        along = uv.y;
        vec4 p = modelViewMatrix * vec4(position, 1.);
        facing = abs(dot(normalize(normalMatrix * normal), normalize(-p.xyz)));
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying float along;
      varying float facing;
      uniform float weight, phase, span, dirSign;
      uniform vec3 baseColor, rimColor;
      void main() {
        float wave = fract(along * span / 1.15 - phase * dirSign + 0.5) - 0.5;
        float front = 1. - smoothstep(0.004, 0.022, abs(wave));
        float trail = exp(-abs(wave) * 10.);
        float rim = pow(1. - clamp(facing, 0., 1.), 2.8);
        float endFade = smoothstep(0.0, 0.09, along) * (1. - smoothstep(0.84, 1.0, along));
        vec3 col = mix(baseColor, rimColor, 0.35 * rim + 0.65 * front);
        float alpha = weight * endFade * (0.075 + 0.30 * rim + 0.16 * trail + 0.38 * front);
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.lerpVectors(source, target, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.renderOrder = 4;
  parent.add(mesh);
  disposables.push(geo, mat);
  return (phase: number, weight: number) => {
    mesh.visible = weight > 0.01;
    mat.uniforms.phase.value = phase;
    mat.uniforms.weight.value = weight;
  };
}

// Shader-driven atmospheric turbulent common scattering volume (Chapter 10):
// Soft Fresnel refractive-index envelope + drifting internal turbulence eddies + crisp reference contours.
export function buildTurbulenceVolume(
  parent: THREE.Object3D,
  center: THREE.Vector3,
  disposables: Disposable[],
) {
  const root = new THREE.Group();
  root.position.copy(center);
  parent.add(root);

  const outerGeo = new THREE.SphereGeometry(1, 64, 48);
  const outerMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { weight: { value: 1 }, phase: { value: 0 } },
    vertexShader: `
      varying vec3 localPos;
      varying float facing;
      void main() {
        localPos = position;
        vec4 p = modelViewMatrix * vec4(position, 1.);
        facing = abs(dot(normalize(normalMatrix * normal), normalize(-p.xyz)));
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform float weight, phase;
      varying vec3 localPos;
      varying float facing;
      float hash(vec3 p) {
        return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
      }
      float vnoise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(
          mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x),
              mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
              mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
          f.z);
      }
      void main() {
        float rim = pow(1. - clamp(facing, 0., 1.), 2.4);
        vec3 q = localPos * 3.2 + vec3(phase * 1.4, -phase * 0.5, phase * 0.9);
        float turb = vnoise(q) * 0.62 + vnoise(q * 2.15 - vec3(phase * 2.2, 0., 0.)) * 0.38;
        float eddy = smoothstep(0.42, 0.86, turb);
        float u = (localPos.x + 1.) * 0.5;
        float a = atan(localPos.y, localPos.z) / 6.2831853;
        vec2 lattice = vec2(u * 8., a * 6.);
        vec2 d = abs(fract(lattice + 0.5) - 0.5) / max(fwidth(lattice), vec2(0.002));
        float grid = 1. - smoothstep(0., 1.1, min(d.x, d.y));
        vec3 cyan = vec3(0.08, 0.82, 0.88);
        vec3 amber = vec3(1.0, 0.64, 0.22);
        vec3 col = mix(cyan, amber, smoothstep(-0.35, 0.55, localPos.x) * 0.68 + eddy * 0.45);
        col += vec3(1.0, 0.95, 0.82) * (eddy * eddy * 0.55 + grid * 0.16);
        float alpha = weight * (0.14 + 0.46 * rim + 0.24 * eddy + 0.14 * grid);
        gl_FragColor = vec4(col, min(0.86, alpha));
        #include <colorspace_fragment>
      }`,
  });
  const outer = new THREE.Mesh(outerGeo, outerMat);
  outer.scale.set(0.68, 0.34, 0.54);
  outer.renderOrder = 5;
  root.add(outer);

  const innerGeo = new THREE.SphereGeometry(1, 40, 28);
  const innerMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { weight: { value: 1 }, phase: { value: 0 } },
    vertexShader: `
      varying vec3 localPos;
      varying float facing;
      void main() {
        localPos = position;
        vec4 p = modelViewMatrix * vec4(position, 1.);
        facing = abs(dot(normalize(normalMatrix * normal), normalize(-p.xyz)));
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform float weight, phase;
      varying vec3 localPos;
      varying float facing;
      void main() {
        float core = pow(clamp(facing, 0., 1.), 1.6);
        float shimmer = 0.65 + 0.35 * sin(localPos.x * 9. - phase * 6.2831853 + localPos.y * 5.);
        vec3 col = mix(vec3(1.0, 0.54, 0.14), vec3(1.0, 0.94, 0.76), core * shimmer);
        gl_FragColor = vec4(col, weight * core * (0.34 + 0.22 * shimmer));
        #include <colorspace_fragment>
      }`,
  });
  const inner = new THREE.Mesh(innerGeo, innerMat);
  inner.scale.set(0.42, 0.20, 0.32);
  inner.renderOrder = 6;
  root.add(inner);

  const tau = Math.PI * 2;
  const guide = contours(root, disposables, '#ffd078', [
    t => new THREE.Vector3(0.69 * Math.cos(t * tau), 0, 0.55 * Math.sin(t * tau)),
    t => new THREE.Vector3(0.69 * Math.cos(t * tau), 0.35 * Math.sin(t * tau), 0),
  ], 0.58);

  // Subtle glittering refractive eddy pockets inside the volume
  const sparkGeo = new THREE.SphereGeometry(0.016, 8, 8);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: '#fff6dd',
    transparent: true,
    opacity: 0.75,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sparkCount = 42;
  const sparks = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < sparkCount; i++) {
    const phi = i * 2.39996;
    const rad = 0.12 + ((i * 37) % 100) / 215;
    const sy = ((i * 53) % 100 - 50) / 230;
    dummy.position.set(Math.cos(phi) * rad * 1.15, sy, Math.sin(phi) * rad * 0.85);
    dummy.scale.setScalar(0.55 + (i % 4) * 0.24);
    dummy.updateMatrix();
    sparks.setMatrixAt(i, dummy.matrix);
  }
  sparks.instanceMatrix.needsUpdate = true;
  sparks.computeBoundingSphere();
  sparks.renderOrder = 6;
  root.add(sparks);

  disposables.push(outerGeo, outerMat, innerGeo, innerMat, sparkGeo, sparkMat, sparks);

  return (phase: number, weight: number) => {
    root.visible = weight > 0.01;
    outerMat.uniforms.phase.value = phase;
    outerMat.uniforms.weight.value = weight;
    innerMat.uniforms.phase.value = phase;
    innerMat.uniforms.weight.value = weight;
    guide.opacity = weight * 0.56;
    sparkMat.opacity = weight * (0.58 + 0.25 * Math.sin(phase * Math.PI * 6));
    sparks.rotation.y = phase * Math.PI * 0.45;
  };
}

// Shader-driven stratified F2 Ionospheric Plasma Canopy (Chapter 11)
// with Fresnel limb glow, drifting electron-density aurora bands, and glowing turning-point caustic.
export function buildIonosphereCanopy(
  parent: THREE.Object3D,
  earthCy: number,
  f2Radius: number,
  halfAngle: number,
  apexWorld: THREE.Vector3,
  disposables: Disposable[],
) {
  const root = new THREE.Group();
  parent.add(root);

  const shellGeo = new THREE.SphereGeometry(f2Radius, 96, 36, 0, Math.PI * 2, 0, halfAngle);
  const shellMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      weight: { value: 1 },
      phase: { value: 0 },
      apex: { value: apexWorld.clone() },
      maxTheta: { value: halfAngle },
    },
    vertexShader: `
      varying vec3 worldPos;
      varying float facing;
      varying float theta;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.);
        worldPos = wp.xyz;
        theta = acos(clamp(normalize(position).y, -1., 1.));
        vec4 mv = viewMatrix * wp;
        facing = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float weight, phase, maxTheta;
      uniform vec3 apex;
      varying vec3 worldPos;
      varying float facing;
      varying float theta;
      void main() {
        float edgeFade = 1. - smoothstep(maxTheta * 0.65, maxTheta, theta);
        float rim = pow(1. - clamp(facing, 0., 1.), 2.9);
        // Subtle drifting ionized plasma striations
        float band = 0.5 + 0.5 * sin(worldPos.x * 3.1 - phase * 6.2831853 + sin(worldPos.z * 2.4));
        float fine = 0.5 + 0.5 * sin(worldPos.x * 8.5 + worldPos.z * 4.2 + phase * 6.2831853);
        // Glowing caustic hotspot right at the F2 turning apex
        float dApex = length(worldPos - apex);
        float caustic = exp(-dApex * dApex * 4.2);
        float ring = exp(-pow((dApex - 0.30 - 0.035 * sin(phase * 12.566)) * 20., 2.));

        vec3 teal = vec3(0.04, 0.72, 0.78);
        vec3 aurora = vec3(0.26, 0.96, 0.84);
        vec3 gold = vec3(1.0, 0.80, 0.36);
        vec3 col = mix(teal, aurora, rim * 0.70 + band * 0.30);
        col = mix(col, gold, clamp(caustic * 0.88 + ring * 0.75, 0., 1.));
        float alpha = weight * edgeFade * (0.035 + 0.34 * rim + 0.045 * band + 0.025 * fine + 0.48 * caustic + 0.36 * ring);
        gl_FragColor = vec4(col, min(0.90, alpha));
        #include <colorspace_fragment>
      }`,
  });
  const shell = new THREE.Mesh(shellGeo, shellMat);
  shell.position.set(0, earthCy, 0);
  shell.renderOrder = 4;
  root.add(shell);

  const f2Point = (theta: number, phi: number) => new THREE.Vector3(
    f2Radius * Math.sin(theta) * Math.cos(phi),
    earthCy + f2Radius * Math.cos(theta),
    f2Radius * Math.sin(theta) * Math.sin(phi),
  );
  const gridMat = contours(root, disposables, '#7ef5e8', [
    ...Array.from({ length: 5 }, (_, i) => (t: number) => f2Point((i + 1) * (halfAngle * 0.88) / 5, t * Math.PI * 2)),
    ...Array.from({ length: 12 }, (_, i) => (t: number) => f2Point(t * (halfAngle * 0.88), i * Math.PI / 6)),
  ], 0.24);

  disposables.push(shellGeo, shellMat);
  return (phase: number, weight: number) => {
    root.visible = weight > 0.01;
    shellMat.uniforms.phase.value = phase;
    shellMat.uniforms.weight.value = weight;
    gridMat.opacity = weight * 0.24;
  };
}

// Shader-driven Rayleigh/Rician standing-wave spatial fading field around the urban C-V2X sedan (Chapter 12)
export function buildSpatialFadingField(
  parent: THREE.Object3D,
  center: THREE.Vector3,
  disposables: Disposable[],
) {
  const geo = new THREE.PlaneGeometry(1.75, 1.75, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { weight: { value: 1 }, phase: { value: 0 } },
    vertexShader: `
      varying vec2 p;
      void main() {
        p = (uv - 0.5) * 2.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      uniform float weight, phase;
      void main() {
        float r = length(p);
        if (r > 1.0) discard;
        // 4-wave planar interference standing pattern simulating multipath λ/2 fading nulls
        float ph = phase * 6.2831853;
        vec2 k1 = vec2(11.0, 5.2);
        vec2 k2 = vec2(-9.5, 7.6);
        vec2 k3 = vec2(4.2, -11.4);
        vec2 k4 = vec2(-7.8, -6.5);
        float re = cos(dot(p, k1) - ph) + 0.82 * cos(dot(p, k2) - ph * 1.1)
                 + 0.65 * cos(dot(p, k3) - ph * 0.9) + 0.55 * cos(dot(p, k4) - ph * 1.2);
        float im = sin(dot(p, k1) - ph) + 0.82 * sin(dot(p, k2) - ph * 1.1)
                 + 0.65 * sin(dot(p, k3) - ph * 0.9) + 0.55 * sin(dot(p, k4) - ph * 1.2);
        float amp = clamp(length(vec2(re, im)) / 3.0, 0., 1.);
        // Expanding radial wavefront pulses around the vehicle
        float pulse = fract(r * 2.4 - phase * 1.6);
        float ring = exp(-pow((pulse - 0.5) * 14., 2.));
        float env = smoothstep(1.0, 0.25, r) * smoothstep(0.08, 0.26, r);
        vec3 deepCyan = vec3(0.06, 0.85, 0.82);
        vec3 hotAmber = vec3(1.0, 0.54, 0.16);
        vec3 col = mix(deepCyan, hotAmber, smoothstep(0.32, 0.82, amp));
        col += vec3(1.0, 0.92, 0.72) * ring * 0.45;
        float alpha = weight * env * (0.12 + 0.42 * amp * amp + 0.34 * ring);
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(center.x, center.y + 0.014, center.z);
  mesh.renderOrder = 4;
  parent.add(mesh);
  disposables.push(geo, mat);
  return (phase: number, weight: number) => {
    mesh.visible = weight > 0.01;
    mat.uniforms.phase.value = phase;
    mat.uniforms.weight.value = weight;
  };
}

// Shader-driven creeping vertical-polarization surface-wave wavefront curtains (Chapter 9 Ground Wave):
// Smoothly hugs spherical Earth curvature with exponential height decay & traveling cyan-emerald E-field ripples.
export function buildSurfaceWaveCurtains(
  parent: THREE.Object3D,
  surfaceY: (x: number, z: number) => number,
  disposables: Disposable[],
) {
  const root = new THREE.Group();
  parent.add(root);

  const sheets: Array<{
    mat: THREE.ShaderMaterial;
    mesh: THREE.Mesh;
  }> = [];

  const zOffsets = [-0.56, 0.0, 0.56];
  const xMin = -1.78;
  const xMax = 2.42;
  const maxHeight = 0.68;
  const segX = 72;
  const segY = 16;

  for (let s = 0; s < zOffsets.length; s++) {
    const z0 = zOffsets[s];
    const geo = new THREE.PlaneGeometry(1, 1, segX, segY);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const u = uv.getX(i);
      const v = uv.getY(i);
      const x = xMin + u * (xMax - xMin);
      // Slight gentle fan spreading seaward
      const z = z0 * (0.72 + u * 0.78);
      const sea = surfaceY(x, z);
      const y = sea + 0.016 + v * maxHeight;
      pos.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();

    const isCenter = s === 1;
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        phase: { value: 0 },
        weight: { value: 1 },
        centerBoost: { value: isCenter ? 1.0 : 0.62 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        varying vec2 vUv;
        uniform float phase, weight, centerBoost;
        void main() {
          float u = vUv.x;
          float v = vUv.y;
          // Traveling Zenneck/Norton surface wavefronts hugging sea surface
          float w = fract(u * 5.8 - phase * 2.0);
          float crest = exp(-pow((w - 0.5) * 9.5, 2.0));
          float trail = exp(-abs(w - 0.5) * 4.2);
          // Exponential vertical trapping: strongest right above saltwater, tapering upward
          float vDecay = exp(-v * 2.95) * (1.0 - smoothstep(0.76, 1.0, v));
          // Vertical E-field vector bars inside each wave crest
          float eFieldBar = 0.55 + 0.45 * sin(v * 26.0);
          float uEnv = smoothstep(0.0, 0.08, u) * (1.0 - smoothstep(0.84, 1.0, u));
          float seaGlow = exp(-v * 11.0) * 0.55;

          vec3 teal = vec3(0.03, 0.72, 0.76);
          vec3 brightCyan = vec3(0.45, 0.98, 0.94);
          vec3 col = mix(teal, brightCyan, clamp(crest * 0.85 + seaGlow, 0.0, 1.0));
          float alpha = weight * centerBoost * uEnv * (vDecay * (0.06 + 0.24 * trail + 0.52 * crest * eFieldBar) + seaGlow * (0.28 + 0.35 * crest));
          gl_FragColor = vec4(col, min(0.86, alpha));
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 4;
    root.add(mesh);
    sheets.push({ mat, mesh });
    disposables.push(geo, mat);
  }

  return (phase: number, weight: number) => {
    root.visible = weight > 0.01;
    for (const sh of sheets) {
      sh.mat.uniforms.phase.value = phase;
      sh.mat.uniforms.weight.value = weight;
    }
  };
}
