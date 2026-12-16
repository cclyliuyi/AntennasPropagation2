"""Render optional locally generated WebP fallbacks from the actual chapter scenes.
Run with an existing Vite dev server and Python Playwright with Chromium installed.
Example: python scripts/render-hero-previews.py http://127.0.0.1:5178/ 2 5 8
"""
from base64 import b64decode
from pathlib import Path
from sys import argv
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
URL = (argv[1] if len(argv) > 1 else "http://localhost:3000").rstrip("/")
CHAPTERS = [int(n) for n in argv[2:]] or range(1, 13)
if urlparse(URL).hostname not in {"localhost", "127.0.0.1", "::1"}:
    raise ValueError("Use a local Vite server")

RENDER = """
async n => {
  const id = String(n).padStart(2, '0');
  const { HERO_STAGE_SPECS } = await import('/src/utils/heroStagePhysics.ts');
  const { mountHeroObservatory } = await import('/src/components/hero3d/threeRuntime.ts');
  const builders = n <= 6
      ? await import('/src/components/hero3d/sceneBuildersPart1.ts')
      : await import('/src/components/hero3d/sceneBuildersPart2.ts');
  const spec = HERO_STAGE_SPECS['ch'+id];
  const container = document.querySelector('main');
  if (n === 11) {
    const image = new Image();
    image.src = '/hero3d/world.topo.bathy.200407.jpg';
    await image.decode();
  }
  let take;
  const handle = mountHeroObservatory({
    container, cameraPos: spec.cameraPos, cameraTarget: spec.cameraTarget,
    buildScene: builders['buildCh'+id+'Scene'],
    getState: () => ({param:spec.defaultParam, mode:spec.defaultMode, playing:false, fields:true}),
    initialTheme: 'light',
    onProjectFrame() {
      if (!take) return;
      const canvas = container.querySelector('canvas');
      take(canvas.toDataURL('image/webp', .916));
      take = null;
    }
  });
  handle.setAxesVisible(false);
  try {
    if (n === 11) await new Promise(resolve => setTimeout(resolve, 700));
    return await new Promise((resolve, reject) => {
      take = resolve;
      setTimeout(() => reject(new Error('Render timeout')), 18000);
      handle.requestRender();
    });
  } finally {
    handle.dispose();
  }
}
"""


def capture():
    out = ROOT / "public" / "hero3d"
    out.mkdir(exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        for number in CHAPTERS:
            if number not in range(1, 13):
                raise ValueError("Choose a chapter between 1 and 12")
            page = browser.new_page(viewport={"width": 1712, "height": 688}, reduced_motion="reduce")
            page.route("**/__hero-preview", lambda req: req.fulfill(
                content_type="text/html", body='<body style="margin:0"><main style="width:100vw;height:100vh"></main>'
            ))
            page.goto(URL + "/__hero-preview")
            data = page.evaluate(RENDER, number)
            page.close()
            if not data.startswith("data:image/webp;base64,"):
                raise ValueError("WebP encoding is unavailable")
            frame = b64decode(data.split(",", 1)[1], validate=True)
            if len(frame) < 5000 or frame[8:12] != b"WEBP":
                raise ValueError("Empty or invalid WebGL preview")
            name = out / f"ch{number:02}.webp"
            name.write_bytes(frame)
            print(name.name, len(frame), flush=True)
        browser.close()


if __name__ == "__main__":
    capture()
