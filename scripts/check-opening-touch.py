"""Optional offline regression. Requires Python Playwright with its Chromium browser.

Run after export-offline.mjs. Each case uses a disposable profile, real browser
touch events, no external requests and a 390 CSS-pixel viewport.
"""
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

BOOK = Path(__file__).resolve().parents[1] / "dist" / "AntennasPropagation.html"

# SVG coordinates, not screen pixels. The first motion must only scroll the
# page. The second one must change the reading to the specified value.
TRACKS = {
    "1.3": (".electron-motion", ((120, 235), (118, 80)), ((432, 135), (320, 23)), "position", 0),
    "1.4": (".echo-motion", ((119, 250), (117, 50)), ((218, 154), (293, 154)), "position", .25),
    "1.5": (".probe-plot", ((388, 132), (386, 20)), ((152.5, 120), (251, 120)), "position", .2),
    "3.1": (".disc-figure", ((110, 230), (111, 64)), ((353, 198), (325.24, 154)), "position", -3),
    "5.3": (".array-plot", ((184, 340), (182, 100)), ((240, 31), (269, 34.68)), "position", 45),
    "5.6": (".grating-plot", ((116, 290), (119, 50)), ((117.5, 239), (186, 239)), "spacing", 2 / 3),
    "6.2": (".aperture-diagram", ((155, 135), (154, 13)), ((250, 20), (277.5, 23.5)), "position", 1),
    "8.4": (".sampling-diagram", ((284, 244), (286, 72)), ((464, 48), (153.5, 48)), "extra", .5),
}


def coordinates(chart):
    box = chart.bounding_box()
    w, h = chart.evaluate("e => [e.viewBox.baseVal.width, e.viewBox.baseVal.height]")
    scale = min(box["width"] / w, box["height"] / h)

    def screen(x, y):
        return (box["x"] + box["width"] / 2 + (x - w / 2) * scale,
                box["y"] + box["height"] / 2 + (y - h / 2) * scale)

    return screen


def drag(page, chart, start, end):
    screen = coordinates(chart)
    session = page.context.new_cdp_session(page)

    def touch(action, x, y):
        points = [] if action == "touchEnd" else [dict(x=x, y=y, id=0, radiusX=5, radiusY=5)]
        session.send("Input.dispatchTouchEvent", dict(type=action, touchPoints=points))

    try:
        touch("touchStart", *screen(*start))
        for i in range(1, 11):
            touch("touchMove", *screen(*(a + (b - a) * i / 10 for a, b in zip(start, end))))
        touch("touchEnd", 0, 0)
    finally:
        session.detach()


def check_direction_disk(page, lesson, saved):
    # Only the square needs a two-axis gesture. Swiping on the hemisphere
    # changes the camera and must leave u, v and the next tap intact.
    chart = lesson.locator(".disc-figure")

    def centre(element):
        element.evaluate("el => el.scrollIntoView({block:'center',behavior:'instant'})")
        element.scroll_into_view_if_needed()
        page.wait_for_timeout(150)

    centre(chart)
    drag(page, chart, (50, 110), (213.6, 69.4))
    assert saved()["position"] == .8 and saved()["observation"]["y"] == .8
    expect(lesson.locator(".disc-values")).to_contain_text("无实数值")
    lesson.get_by_role("button", name="留作参照", exact=True).tap()
    centre(chart)
    drag(page, chart, (213.6, 69.4), (213.6, 89.8))
    centre(chart)
    drag(page, chart, (320, 164), (461, 164))
    record = saved()
    assert record["observation"]["y"] == .6 and record["observation"]["z"] == 90
    assert record["comparison"]["observation"]["y"] == .8
    drawer = lesson.locator(".iq-utility-bar button").first
    centre(drawer)
    drawer.tap()
    expect(drawer).to_have_attribute("aria-expanded", "true")
    note = lesson.locator("textarea")
    note.fill("两个分量都没超过 1，平方和却可能超过 1。")
    page.reload(wait_until="domcontentloaded", timeout=45000)
    expect(lesson.locator(".disc-table")).to_contain_text("无实数值", timeout=20000)
    expect(lesson.get_by_label("镜头仰角", exact=True)).to_have_value("90")
    drawer.tap()
    expect(note).to_have_value("两个分量都没超过 1，平方和却可能超过 1。")
    for text in ("逐步看公式", "返回图解", "交换"):
        button = lesson.get_by_role("button", name=text, exact=True)
        centre(button)
        button.tap()
    assert saved()["observation"] == record["comparison"]["observation"]
    assert saved()["comparison"]["observation"] == record["observation"]


def check(browser, section):
    page = browser.new_page(has_touch=True, is_mobile=True, reduced_motion="reduce",
                            viewport={"width": 390, "height": 844}, locale="zh-CN")
    page.set_default_timeout(15000)
    page.add_init_script("localStorage.setItem('em_book_theme_v1','dark')")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("requestfailed", lambda req: errors.append(req.url[:100]))
    page.route("http**/*", lambda req: req.abort())

    def saved():
        return page.evaluate("k => JSON.parse(localStorage.getItem('ap.inquiry.v1.' + k))", section)

    try:
        number = section.split(".")[0].zfill(2)
        page.goto(f"{BOOK.as_uri()}#ch{number}/{section}", wait_until="domcontentloaded")
        root = page.frame_locator("iframe.ch05-embed-frame") if number == "05" else page
        lesson = root.locator(f'[data-lesson="{section}"]')
        expect(lesson.locator(".opening-story h2")).to_be_visible()
        expect(root.locator("html")).to_have_attribute("data-theme", "dark")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert lesson.evaluate("e => e.scrollWidth <= e.clientWidth")
        if section == "5.9":
            check_direction_disk(page, lesson, saved)
        elif section in TRACKS:
            selector, pan, action, key, expected = TRACKS[section]
            chart = lesson.locator(selector)
            chart.scroll_into_view_if_needed()
            before, top = saved(), chart.bounding_box()["y"]
            drag(page, chart, *pan)
            page.wait_for_timeout(220)  # let the browser finish its native scroll
            assert top - chart.bounding_box()["y"] > 20 and saved() == before, (section, "scroll", saved())
            chart.evaluate("e => e.scrollIntoView({block:'center',behavior:'instant'})")
            chart.scroll_into_view_if_needed()
            drag(page, chart, *action)
            state = saved()
            actual = state["position"] if key == "position" else state["observation"][key]
            assert abs(actual - expected) < 1e-8, (section, key, actual)
            if section == "5.3":
                proof = lesson.locator(".opening-story > details").first
                proof.locator("summary").first.tap()
                ruler = proof.locator(".array-path")
                ruler.scroll_into_view_if_needed()
                drag(page, ruler, (291, 161), (318, 161))
                expect(lesson.get_by_label("相邻相位差", exact=True)).to_have_value("90")
                expect(ruler).to_contain_text("30.00°")
            if section == "8.4":
                page.touchscreen.tap(*coordinates(chart)(464, 48))
                expect(lesson.get_by_label("补测位置", exact=True)).to_have_value("5")
        else:
            stage = lesson.locator(".story-pair").first
            if section == "1.2":
                stage.get_by_role("button", name="直角", exact=True).tap()
                assert saved()["position"] == 90
            else:
                stage.get_by_role("button", name="等长处", exact=True).tap()
                stage.get_by_role("button", name="首尾相接", exact=True).tap()
                assert saved()["observation"]["joined"]
        assert not errors, (section, errors[:3])
        print(section, "OK", flush=True)
    finally:
        page.close()


if __name__ == "__main__":
    if not BOOK.exists():
        raise SystemExit("First run node scripts/export-offline.mjs")
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(args=["--disable-webgl"])
        for lesson_id in ["1.2", "1.3", "1.4", "1.5", "2.2", "3.1", "5.3", "5.6", "5.9", "6.2", "8.4"]:
            check(chrome, lesson_id)
        chrome.close()
