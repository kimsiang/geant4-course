"""Check in-scene labels, landscape cameras, repeatable hill pairs and touch controls."""
import argparse
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import expect, sync_playwright

from record_events import LocalFiles, MEDIA

PAGES = [("index", "muography"), ("primer", "shower")] + [
    (f"week{w:02}", f"w{w:02}") for w in (1, 2, 3, 5, 7, 10)
]


def frame(page):
    return page.evaluate("""() => {
        const frame = viewer.stage.getBoundingClientRect();
        const header = document.querySelector('.topbar').getBoundingClientRect().bottom;
        const strip = viewer.strip.getBoundingClientRect().bottom;
        return [frame.top - header, innerHeight - frame.bottom, innerHeight - strip];
    }""")


def fit(page):
    page.evaluate("""async () => {
        await document.fonts.ready;
        viewer.stage.scrollIntoView({block:'start', behavior:'instant'});
    }""")
    page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))")


def boxes(page):
    return page.evaluate("""() => {
        const frame = viewer.stage.getBoundingClientRect();
        const labels = viewer.labels.map(l => l.el.getBoundingClientRect());
        return labels.every((r, i) => r.left >= frame.left && r.right <= frame.right + .1 &&
            r.top >= frame.top && r.bottom <= frame.bottom + .1 &&
            labels.slice(i+1).every(s => r.right <= s.left || s.right <= r.left ||
                r.bottom <= s.top || s.bottom <= r.top));
    }""")


def trigger(page):
    page.set_viewport_size({'width': 320, 'height': 740})
    for size in (16, 32):
        for lang in ("en", "zh", "both"):
            page.evaluate("""([size, lang]) => {
                document.documentElement.style.fontSize = size + 'px';
                G4C.setLang(lang);
            }""", [size, lang])
            fit(page)
            key = page.locator(".evd-components button")
            expect(key).to_have_count(4)
            expect(key.first).to_be_visible()
            assert page.evaluate("""[...viewer.componentKey.children].every(b =>
                b.innerText.length > 2 && b.clientWidth + 1 >= b.scrollWidth)""")
            assert page.evaluate("viewer.labels.every(l => l.el.innerText.trim().length === 1)")
            for angle in range(0, 360, 30):
                assert boxes(page), (size, lang, angle)
                page.evaluate("viewer.rotate(30,0)")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.locator(".evd-components button").nth(2).tap()
    expect(page.locator(".evd-components button").nth(2)).to_have_attribute("aria-pressed", "true")
    expect(page.locator(".lbl.evd-pointed")).to_have_text("SiPM3", use_inner_text=False)
    print("Week 5 · 72 rotations, all four names at normal and double text size, touch selection")


def hill(page):
    before = page.evaluate("""[viewer.evIndex, viewer.t, viewer.hudEl.innerHTML, viewer.state.n]""")
    page.locator('.evd-demo').tap()
    expect(page.locator('.evd-hud .evd-pair')).to_contain_text("Solid · stops")
    expect(page.locator('.evd-hud .evd-pair')).to_contain_text("Void · arrives")
    assert page.evaluate("viewer.E.pair.draw === 1740 && viewer.state.n === 26")
    page.locator('.evd-demo').tap()
    assert before == page.evaluate("[viewer.evIndex, viewer.t, viewer.hudEl.innerHTML, viewer.state.n]")
    page.locator('.hill-study summary').click()
    expect(page.locator('.hill-inspect')).to_contain_text('19')
    page.locator('.hill-study input').check()
    expect(page.locator('.hill-study [role=status]')).to_contain_text('0 extra arrivals')
    expect(page.locator('.hill-inspect')).to_be_hidden()
    page.locator('.hill-study input').uncheck()
    page.locator('.hill-inspect').click()
    assert page.evaluate("viewer.E.pair.draw === 1740 && viewer.state.n === 26")
    print('Hill · independent demonstration, sample restored, 19 gains and zero control')


def inspect_archive(page, name):
    if name == 'shower':
        branch = page.locator('.evd-branch button').last
        count = page.evaluate('viewer.E.tracks.length')
        branch.tap()
        assert page.evaluate('viewer.E.tracks.filter(t => t.line.visible).length') == 4
        assert page.evaluate('viewer.E.hits.filter(h => h.sprite.visible).length') == 3
        branch.tap()
        assert page.evaluate('viewer.E.tracks.filter(t => t.line.visible).length') == count
    elif name == 'w02':
        page.locator('.evd-vertex').tap()
        expect(page.locator('.evd-archive')).to_contain_text('-956')
        expect(page.locator('.evd-archive')).to_contain_text('#3')
        assert page.evaluate('viewer.camera.zoom') == 6
        page.locator('.evd-next').tap()
        assert page.evaluate('viewer.camera.zoom') == 1
        expect(page.locator('.evd-vertex')).to_have_attribute('aria-pressed', 'false')
    else:
        page.locator('.evd-steps summary').tap()
        points = page.locator('.evd-step-index button')
        assert points.count() == page.evaluate('viewer.E.tracks[0].T.pts.length')
        points.nth(1).press('Enter')
        expect(points.nth(1)).to_have_attribute('aria-pressed', 'true')
        expect(page.locator('.evd-steps [role=status]')).to_contain_text('2 · (x, z) = (0.002, -9.7) cm')
        assert page.evaluate('viewer.E.hits[1].sprite.scale.x > 1.5')
    print(name, 'track selection passed', flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium")
    parser.add_argument("--captures", help="Optional directory for visual review")
    args = parser.parse_args()
    handler = partial(LocalFiles, directory=MEDIA.parent)
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            browser = pw.chromium.launch(executable_path=args.chromium)
            for route, name in PAGES:
                p = browser.new_page(base_url=f'http://127.0.0.1:{server.server_port}',
                    viewport={'width': 667, 'height': 375}, has_touch=True, is_mobile=True, reduced_motion='reduce')
                errors = []
                p.on("pageerror", lambda e: errors.append(str(e)))
                p.add_init_script("""localStorage.setItem('g4c.lang','"both"')""")
                p.goto('/' + route + '.html')
                p.locator(f'[data-scene="{name}"] .evd-stage').scroll_into_view_if_needed()
                p.evaluate("window.viewer = EVD.displays.find(d => d.name === '" + name + "')")
                expect(p.locator(f'[data-scene="{name}"] .evd-view')).to_be_enabled(timeout=30000)
                fit(p)
                print(name, frame(p), flush=True)
                assert min(frame(p)) >= -1, frame(p)
                assert boxes(p)
                if args.captures:
                    p.screenshot(path=f"{args.captures}/{name}.png")
                if name == 'w07':
                    p.locator('.evd-projection').click()
                    assert min(frame(p)[:2]) >= -1, frame(p)
                if name == 'muography':
                    hill(p)
                if name in ('shower', 'w02', 'w03'):
                    inspect_archive(p, name)
                if name == 'w05':
                    trigger(p)
                if name == 'w10':
                    p.set_viewport_size({'width':390,'height':844})
                    fit(p)
                    assert p.evaluate("viewer.el.querySelector('.evd-asymmetry').getBoundingClientRect().bottom <= innerHeight")
                if name in ('w05', 'muography', 'w10') and args.captures:
                    p.locator(f'[data-scene="{name}"]').screenshot(path=f"{args.captures}/{name}-after.png")
                assert not errors, errors
                p.close()
            browser.close()
        finally:
            server.shutdown()


if __name__ == '__main__':
    main()
