"""Exercise the Week 7 replay and orthographic projection with real Three.js."""
import argparse
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import expect, sync_playwright

from record_events import LocalFiles, MEDIA


def check(page):
    page.goto("/week07.html#s-evd")
    stage = page.locator(".evd-stage")
    stage.scroll_into_view_if_needed()
    expect(page.locator(".evd-reveal")).to_be_enabled(timeout=30000)
    page.evaluate("window.viewer = EVD.displays[0]; document.fonts.ready")
    page.locator(".evd-reveal").click()
    if page.locator(".evd-view").is_visible():
        page.locator(".evd-view").click()
    for _ in range(3):
        page.locator(".evd-up").click()
    camera = page.evaluate("viewer.camera.position.toArray()")
    page.locator(".evd-projection").click()
    assert page.evaluate("viewer.state.projection.isOrthographicCamera")
    assert stage.evaluate('''el => {
        const frame = el.getBoundingClientRect();
        return frame.top >= document.querySelector('.topbar').getBoundingClientRect().bottom &&
            frame.bottom <= innerHeight + 1;
    }''')
    # Ray-test all six measured points and 31 interpolated bend vertices.
    # Reject clipping, hidden points and overlapping spot centres.
    results = page.evaluate("""() => {
        const d = viewer, c = d.state.projection;
        const ray = new THREE.Raycaster(), blockers = [];
        d.scene.traverseVisible(m => {
            if (m.isMesh && m.material.depthWrite) blockers.push(m);
        });
        function project(pos) {
            const v = new THREE.Vector3(...pos).project(c);
            if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1 || Math.abs(v.z) > 1)
                throw Error('Clipped crossing or bend');
            ray.setFromCamera(v, c);
            ray.far = ray.ray.origin.distanceTo(new THREE.Vector3(...pos));
            if (ray.intersectObjects(blockers).length) throw Error('Obscured geometry');
            return (1 + v.x) * d.stageWidth / 2;
        }
        let hits = 0, bends = 0;
        for (let i = 0; i < d.def.archiveLength(); i++) {
            const e = d.def.event(i);
            const xs = e.hits.map(h => project(h.pos));
            if (xs.some((x,j) => j && x - xs[j-1] < 10)) throw Error('Crowded crossings');
            hits += xs.length;
            bends += e.tracks[0].pts.slice(4,-4).map(project).length;
        }
        return [hits, bends];
    }""")
    assert results == [180, 930], results
    assert page.evaluate("!viewer.state.hardware.material.depthWrite")
    # A touch or click and a keyboard selection must be two ways of
    # inspecting exactly the same archived crossing.
    position = page.evaluate("""() => {
        const p = viewer.E.hits[3].sprite.position.clone().project(viewer.state.projection);
        const r = viewer.stage.getBoundingClientRect();
        return [r.x + (1 + p.x) * r.width / 2, r.y + (1 - p.y) * r.height / 2];
    }""")
    if page.viewport_size['width'] < 600:
        page.touchscreen.tap(*position)
    else:
        page.mouse.click(*position)
    marker = page.locator(".evd-hit-marker")
    buttons = page.locator(".evd-fit-data button")
    expect(marker).to_have_attribute("data-plane", "4")
    expect(buttons.nth(3)).to_have_attribute("aria-pressed", "true")
    expect(page.locator(".evd-residual")).to_contain_text("Δp")
    buttons.nth(1).press("Enter")
    expect(marker).to_have_attribute("data-plane", "2")
    expect(buttons.nth(3)).to_have_attribute("aria-pressed", "false")
    expect(buttons.nth(1)).to_have_attribute("aria-pressed", "true")
    assert page.evaluate("viewer.state.plane === 1 && viewer.userPaused")
    page.locator(".evd-curve").click()
    assert page.evaluate("!viewer.E.tracks[0].line.visible && viewer.E.hits.every(h => h.sprite.material.opacity > 0)")
    fit = page.locator(".evd-fit-data").text_content()
    page.locator(".evd-replay-event").click()
    assert page.evaluate("viewer.running && viewer.t < viewer.E.dur")
    expect(page.locator(".evd-play")).to_have_attribute("title", "Play", timeout=30000)
    assert page.evaluate("viewer.userPaused && viewer.t === viewer.E.dur")
    assert page.evaluate("viewer.evIndex === 0 && !!viewer.state.projection")
    assert page.locator(".evd-fit-data").text_content() == fit
    expect(marker).to_have_attribute("data-plane", "2")
    assert page.evaluate("!viewer.E.tracks[0].line.visible")
    page.locator(".evd-curve").click()
    assert page.evaluate("viewer.E.tracks[0].line.visible")
    if page.viewport_size['width'] < 600:
        page.evaluate("document.documentElement.style.fontSize = '32px'")
        for selector in ('.evd-fit-data', '.evd-projection-key'):
            assert page.locator(selector).evaluate("el => el.scrollWidth <= el.clientWidth")
        page.evaluate("document.documentElement.style.fontSize = ''")
    page.locator(".evd-projection").click()
    expect(marker).to_have_attribute("data-plane", "2")
    assert page.evaluate("viewer.camera.position.toArray()") == camera
    assert page.evaluate("!viewer.state.projection && viewer.state.hardware.material.depthWrite")
    # A real camera movement must reproject the selected point.
    marker_before = marker.get_attribute("style")
    page.evaluate("viewer.rotate(25, 0)")
    expect(marker).to_have_attribute("data-plane", "2")
    assert marker_before != marker.get_attribute("style")
    page.locator(".evd-next").click()
    expect(marker).to_be_hidden()
    expect(page.locator(".evd-residual")).to_be_empty()
    page.locator(".evd-reveal").click()
    page.locator(".evd-play").click()
    assert page.evaluate("viewer.t < viewer.E.dur")
    assert page.evaluate("viewer.evIndex === 1")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium", help="Path to an installed Chromium executable")
    args = parser.parse_args()
    handler = partial(LocalFiles, directory=MEDIA.parent)
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            browser = pw.chromium.launch(executable_path=args.chromium)
            for width, height in [(1440, 990), (320, 740)]:
                page = browser.new_page(base_url=f"http://127.0.0.1:{server.server_port}",
                                        viewport={"width": width, "height": height},
                                        has_touch=width < 600, is_mobile=width < 600, reduced_motion="reduce")
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                if width < 600:
                    page.add_init_script("""localStorage.setItem('g4c.lang', '"both"')""")
                check(page)
                assert not errors, errors
                if width < 600:
                    page.add_init_script("""const get = HTMLCanvasElement.prototype.getContext;
                        HTMLCanvasElement.prototype.getContext = function(type, ...args) {
                            return /webgl/.test(type) ? null : get.call(this, type, ...args);
                        };""")
                    page.reload()
                    page.locator(".evd-stage").scroll_into_view_if_needed()
                    page.locator(".evd-fallback .evd-fit summary").click()
                    expect(page.locator(".evd-fit tbody tr")).to_have_count(6)
                    expect(page.locator(".evd-fit")).to_contain_text("1.10355")
                    assert not errors, errors
                page.close()
                print(f"Week 7 · {width}px · 180 crossings, 930 bend points, replay and 3D return passed")
            browser.close()
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
