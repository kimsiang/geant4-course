"""Check live counters, paired predictions, sample recovery and the no-WebGL path."""
import argparse
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright, expect
from record_events import LocalFiles, MEDIA


def hill(browser, base, captures, fallback):
    page = browser.new_page(base_url=base, reduced_motion="reduce", viewport={"width":1366,"height":850})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(50000)
    page.goto("/index.html#h-evd")
    page.evaluate("document.fonts.ready")
    page.locator("#hill-choice").select_option('2')
    if fallback:
        page.locator(".evd-fallback .hill-compare").click()
    else:
        page.wait_for_function("window.EVD.displays[0]?.ready")
        page.evaluate("window.viewer=EVD.displays[0]")
        page.locator(".hill-question button").click()
    expect(page.locator(".hill-study [role=status]")).to_contain_text("19 extra")
    expect(page.locator(".hill-study [role=status]")).to_contain_text("prediction matched")
    expect(page.locator(".hill-matched")).to_contain_text("30.42°")
    expect(page.locator(".hill-matched")).to_contain_text("+14")
    page.locator(".hill-study input").check()
    expect(page.locator(".hill-study [role=status]")).to_contain_text("0 extra")
    page.locator(".hill-study input").uncheck()
    if not fallback:
        page.locator(".hill-study summary").click()
        page.locator("#h-evd").evaluate("e=>e.scrollIntoView({block:'start',behavior:'instant'})")
        if captures:
            page.screenshot(path=captures/"hill.png")
        page.locator(".evd-view").click()
        page.locator(".evd-closer").focus()
        page.keyboard.press("Shift+Equal")
        assert page.evaluate("viewer.camera.zoom")>1
        page.locator(".evd-closer").press("-")
        assert page.evaluate("viewer.camera.zoom")==1
        page.locator(".evd-closer").click()
        assert page.evaluate("viewer.camera.zoom")>1
        page.locator(".evd-closer").press("Home")
        assert page.evaluate("viewer.camera.zoom")==1
        page.locator(".evd-closer").press("Escape")
        page.locator(".evd-next").click()
        state = "[viewer.hudEl.innerHTML,viewer.evIndex,viewer.t,viewer.state.random.checkpoint()]"
        before = page.evaluate(state)
        page.locator(".evd-demo").click()
        expect(page.locator(".evd-hud")).to_contain_text("preview adds no counts")
        page.evaluate("viewer.canvas.dispatchEvent(new Event('webglcontextlost'))")
        page.locator(".evd-retry").click()
        page.wait_for_function("viewer.ready && viewer.restored")
        assert page.evaluate(state) == before
        page.locator(".hill-restart").click()
        assert page.evaluate("viewer.evIndex===0 && viewer.t===0 && viewer.userPaused")
        page.locator(".evd-next").click()
        page.locator(".evd-next").click()
        assert page.evaluate(state) == before
        page.set_viewport_size({"width":390,"height":844})
        page.evaluate("G4C.setLang('both')")
        page.locator("#h-evd").evaluate("e=>e.scrollIntoView({block:'start',behavior:'instant'})")
        if captures:
            page.screenshot(path=captures/"hill-both.png")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        print("Hill · paired sample restored after a lost context and reproduced after restart, zoom and keyboard reset passed.")
    else:
        print("Hill · no-WebGL 78-pair recording, fixed comparison and zero control passed.")
    assert not errors,errors
    page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium")
    parser.add_argument("--captures", type=Path)
    args = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1",0),partial(LocalFiles,directory=MEDIA.parent)) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever,daemon=True).start()
        try:
            for fallback in (False,True):
                browser = pw.chromium.launch(executable_path=args.chromium,args=["--disable-webgl"] if fallback else [])
                hill(browser, "http://127.0.0.1:%d" % server.server_port, args.captures, fallback)
                browser.close()
        finally:
            server.shutdown()
