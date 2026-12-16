"""Check the interactive openings in the exported book (Python + Playwright).

Run from any directory after export-offline.mjs. Every chapter starts in a
fresh browser profile. HTTP is blocked for file:// editions. The nine custom
openings have their own gesture suite in check-opening-touch.py.
"""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
COUNTS = (10, 8, 9, 10, 15, 9, 9, 10, 9, 9, 9, 9)
CUSTOM = {"1.2", "1.3", "1.4", "1.5", "2.2", "5.3", "5.6", "6.2", "8.4"}


def button(root, name):
    return root.get_by_role("button", name=name, exact=True)


def state(page, section):
    return page.evaluate("id => JSON.parse(localStorage.getItem('ap.inquiry.v1.'+id))", section)


def validate(root, section):
    errors = root.evaluate("""e => {
        const issues = [], svg = e.querySelector('.disc-figure'), rect = svg.getBoundingClientRect();
        if (rect.width < 210 || rect.height < 110) issues.push("hidden figure");
        if (getComputedStyle(e.querySelector('.story-stage')).backgroundColor === 'rgba(0, 0, 0, 0)')
          issues.push("missing chart style");
        if (/NaN|undefined|Infinity/.test(svg.innerHTML)) issues.push("invalid geometry");
        const controls = e.querySelectorAll('.story-choices,.disc-scale,.disc-values,.story-path,.story-copy,.disc-table');
        for (const part of [e,...controls]) {
          if (part.scrollWidth > part.clientWidth + 3) issues.push(part.className+" overflows");
        }
        const boxes = [...svg.querySelectorAll('text')].map(t=>[t.textContent,t.getBoundingClientRect()]);
        boxes.forEach(([s,a],i)=>{
          if(a.x < rect.x-2 || a.y < rect.y-2 || a.bottom > rect.bottom+2 || a.right > rect.right+2)
            issues.push('cropped '+s);
          for (const [v,b] of boxes.slice(0,i)) {
            const dx=Math.min(a.right,b.right)-Math.max(a.x,b.x);
            const dy=Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y);
            if(dx>3 && dy>4) issues.push('overlap '+s+' / '+v);
          }
        });
        if(e.querySelector('.katex-error')) issues.push("formula did not render");
        return issues;
    }""")
    assert not errors, (section, errors)


def exercise(page, root, section, graded):
    root.locator(".story-pair").evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})")
    validate(root, section)
    primary = root.locator(".story-stage .story-choices")
    initial = root.locator(".disc-values").inner_text()
    button(root, "留作参照" if graded else "临时对照").click()
    expect(root.locator(".disc-table")).to_have_count(1)
    # Use the same controls exposed to keyboard and touch readers.
    for group in root.locator(".story-choices").all():
        label = group.locator('button[aria-pressed=false]').last.inner_text()
        other = button(group, label)
        other.click()
        expect(other).to_have_attribute("aria-pressed", "true")
    validate(root, section)
    expect(primary.locator('button[aria-pressed=true]')).to_have_count(1)
    changed = state(page, section) if graded else None
    button(root, "交换").click()
    if graded:
        swapped = state(page, section)
        assert swapped["position"] == changed["comparison"]["position"], section
        assert swapped["comparison"]["position"] == changed["position"], section
        assert swapped["comparison"]["observation"] == changed["observation"], section
    button(root, "清除参照").click()
    expect(root.locator(".disc-values")).to_have_text(initial, use_inner_text=True)
    for slider in root.locator(".disc-scale input").all():
        for k in ("max", "min"):
            slider.fill(slider.get_attribute(k))
            validate(root, section)
    button(root, "复位").click()
    expect(root.locator(".disc-values")).to_have_text(initial, use_inner_text=True)
    for detail in (".disc-why", ".disc-test"):
        summary = root.locator(detail + " > summary")
        summary.click()
        expect(root.locator(detail + " p").first).to_be_visible()
        validate(root, section)
        summary.click()


def check(browser, chapter, options):
    page = browser.new_page(
        viewport={"width": options.width, "height": options.height}, locale="zh-CN",
        is_mobile=options.width < 640, has_touch=options.width < 640, reduced_motion="reduce",
    )
    page.set_default_timeout(12000)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)[:300]))
    page.on("requestfailed", lambda req: errors.append(req.url[:120]))
    if options.book.startswith("file:"):
        page.route("http**/*", lambda r: r.abort())
    if options.dark:
        page.add_init_script("localStorage.setItem('em_book_theme_v1','dark')")
    try:
        page.goto(f"{options.book}#ch{chapter:02}/{chapter}.0", wait_until="domcontentloaded", timeout=50000)
        owner = page.frame_locator("iframe.ch05-embed-frame") if chapter == 5 else page
        all_stories = owner.locator(".opening-story")
        count = COUNTS[chapter-1]
        expect(all_stories).to_have_count(count - 1, timeout=30000)
        entry = owner.locator(".chapter-opening")
        expect(entry.locator("h1")).to_be_in_viewport()
        expect(entry.locator(".opening-story, .disc-intro")).to_have_count(0)
        expect(entry.locator(".chapter-flow-link")).to_have_count(count - 1)
        expect(owner.locator(f'.chapter-opening + [data-hero3d-stage="ch{chapter:02}"]')).to_have_count(1)
        ids = all_stories.evaluate_all(
            "list=>list.map(e=>e.dataset.discovery || e.closest('.inquiry').dataset.lesson)")
        assert ids == [f"{chapter}.{i}" for i in range(1, count)], ids
        page.wait_for_timeout(520)
        for i, section in enumerate(ids):
            page.evaluate("hash=>{location.hash=hash}", f"#ch{chapter:02}/{section}")
            story = all_stories.nth(i)
            heading = story.locator("h2")
            expect(heading).to_have_count(1)
            expect(heading).to_be_in_viewport(timeout=6500)
            if section in CUSTOM:
                continue
            assert story.get_attribute("data-discovery") == section
            exercise(page, story, section, i < len(ids)-1)
        assert not errors, (chapter, errors[:3])
        print(f"ch{chapter:02}: {count} openings, OK", flush=True)
    finally:
        page.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--book", default=(ROOT / "dist/AntennasPropagation.html").as_uri())
    parser.add_argument("--width", type=int, default=390)
    parser.add_argument("--height", type=int, default=844)
    parser.add_argument("--dark", action="store_true")
    parser.add_argument("--chapters", nargs="+", type=int, default=list(range(1,13)))
    args = parser.parse_args()
    if not args.book.startswith(("file:", "http://127.0.0.1:", "http://localhost:")):
        args.book = Path(args.book).resolve().as_uri()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--disable-webgl"])
        try:
            for chapter in args.chapters:
                check(browser, chapter, args)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
