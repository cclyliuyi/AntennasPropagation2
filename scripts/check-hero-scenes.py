"""Exercise the chapter stages in the self-contained book with local Chromium."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def verify(page, chapter, shots):
    page.evaluate("hash=>location.hash=hash", f"#ch{chapter:02}/{chapter}.0")
    owner = page.frame_locator("iframe.ch05-embed-frame") if chapter == 5 else page
    section = owner.locator(f'.chapter-opening + [data-hero3d-stage="ch{chapter:02}"]')
    expect(section).to_have_count(1, timeout=35000)
    expect(owner.locator(".chapter-opening h1")).to_have_count(1)
    expect(owner.locator(".chapter-opening .opening-story,.chapter-opening [data-discovery]")).to_have_count(0)
    section.evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})")
    expect(section.locator("canvas")).to_be_visible(timeout=18000)
    expect(section.locator(".h3d-anno-card").first).to_have_css("opacity", "1", timeout=20000)
    expect(section.locator(".h3d-readout-val .katex")).to_have_count(3)
    expect(section.locator(".h3d-fallback,.katex-error")).to_have_count(0)
    expect(section.locator(".h3d-formula-tag .katex")).to_have_count(1)
    if shots:
        section.screenshot(path=shots / f"ch{chapter:02}.png")
    before = section.locator(".h3d-slider-val").inner_text()
    slider = section.locator(".h3d-range")
    slider.fill(slider.get_attribute("max"))
    expect(section.locator(".h3d-slider-val")).not_to_have_text(before, use_inner_text=True)
    for button in section.locator(".h3d-preset-btn").all():
        button.click()
        expect(button).to_have_attribute("aria-pressed", "true")
        expect(section.locator(".katex-error")).to_have_count(0)
    if chapter in (1, 2, 5, 12):
        section.locator(".h3d-cam-btn").nth(2).click()
        section.get_by_role("button", name="重置三维视角").click()
        section.get_by_role("button", name="继续物理演化").click()
        page.wait_for_timeout(550)
        section.get_by_role("button", name="暂停物理演化").click()
        toggle = section.get_by_role("button", name="切换三维结构标注显示")
        toggle.click()
        expect(section.locator(".h3d-anno-card")).to_have_count(0)
        toggle.click()
        expect(section.locator(".h3d-anno-card").first).to_have_css("opacity", "1")
    if chapter == 5:
        owner.locator(".chapter-flow-link").first.click()
        expect(page).to_have_url(page.url.split("#")[0] + "#ch05/5.1", timeout=9000)
    print(f"ch{chapter:02} WebGL, controls and KaTeX OK", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--width", type=int, default=1366)
    parser.add_argument("--dark", action="store_true")
    parser.add_argument("--chapters", nargs="+", type=int, default=list(range(1, 13)))
    parser.add_argument("--shots", type=Path)
    opt = parser.parse_args()
    if opt.shots:
        opt.shots.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        page = browser.new_page(viewport={"width": opt.width, "height": 920}, locale="zh-CN",
                                is_mobile=opt.width < 640, has_touch=opt.width < 640, reduced_motion="reduce")
        page.set_default_timeout(16000)
        errors = []
        page.on("pageerror", lambda err: errors.append(str(err)[:220]))
        page.on("console", lambda msg: errors.append(msg.text[:220]) if msg.type == "error" else None)
        page.route("http**/*", lambda route: route.abort())
        if opt.dark:
            page.add_init_script("localStorage.setItem('em_book_theme_v1','dark')")
        start = opt.chapters[0]
        book = (ROOT / "build/全书试读.html").as_uri()
        page.goto(f"{book}#ch{start:02}/{start}.0", wait_until="domcontentloaded", timeout=55000)
        for chapter in opt.chapters:
            verify(page, chapter, opt.shots)
            assert not errors, (chapter, errors[:3])
        browser.close()


if __name__ == "__main__":
    main()
