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
    fit = page.locator(".evd-fit-data").text_content()
    page.locator(".evd-replay-event").click()
    assert page.evaluate("viewer.running && viewer.t < viewer.E.dur")
    expect(page.locator(".evd-play")).to_have_attribute("title", "Play", timeout=30000)
    assert page.evaluate("viewer.userPaused && viewer.t === viewer.E.dur")
    assert page.evaluate("viewer.evIndex === 0 && !!viewer.state.projection")
    assert page.locator(".evd-fit-data").text_content() == fit
    page.locator(".evd-projection").click()
    assert page.evaluate("viewer.camera.position.toArray()") == camera
    assert page.evaluate("!viewer.state.projection && viewer.state.hardware.material.depthWrite")
    page.locator(".evd-next").click()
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
                page.close()
                print(f"Week 7 · {width}px · 180 crossings, 930 bend points, replay and 3D return passed")
            browser.close()
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
