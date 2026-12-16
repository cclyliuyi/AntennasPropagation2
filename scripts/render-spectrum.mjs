// Optional, offline authoring step. No Blender or binary meshes shipped to readers.
// BLENDER=<executable> node --import tsx scripts/render-spectrum.mjs [plane ...]
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';



globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend?.();
  }
};
const temp = mkdtempSync(join(tmpdir(), 'book-spectrum-'));
const names = ['truck', 'ship', 'weather', 'coast', 'plane', 'survey', 'relay', 'sar', 'meteo'];
const args = process.argv.slice(2);
try {
  for (const [i, name] of names.entries()) {
    if (args.length && !args.includes(name)) continue;
    const mesh = i < 4
      ? (await import('../src/components/spectrum/surfaceModels.ts')).makeSurface(name)
      : (await import('../src/components/spectrum/airModels.ts')).makeAir(name);
    const glb = await new GLTFExporter().parseAsync(mesh, { binary: true });
    writeFileSync(join(temp, name + '.glb'), Buffer.from(glb));
  }
  execFileSync(process.env.BLENDER || 'blender', [
    '--background', '--factory-startup', '--python-exit-code', '1',
    '--python', resolve('scripts/render-spectrum.py'), '--', temp, resolve('public/spectrum')
  ], { stdio: 'inherit' });
} finally {
  rmSync(temp, { force: true, recursive: true });
}

