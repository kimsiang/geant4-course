"""Exercise resume, quiz, provider and viewer regressions on a narrow touch screen."""
import argparse
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import expect, sync_playwright

from record_events import LocalFiles, MEDIA


def check_lab(page):
    page.goto("/week01.html")
    page.locator('[data-setlang="both"]').first.click()
    for step in range(1, 4):
        page.locator(f"#w01-s{step}").check()
    page.reload()
    resume = page.locator("[data-resume]")
    expect(resume).to_have_attribute("href", "#step-w01-s4")
    resume.click()
    page.locator(".nav-toggle").click()
    expect(page.locator('.nav [href="#step-w01-s4"]')).to_be_focused()
    page.keyboard.press("Escape")
    expect(page.locator(".nav-toggle")).to_be_focused()

    for step in range(4, 7):
        page.locator(f"#w01-s{step}").check()
    expect(page.locator("#s-task .mark")).to_have_attribute("aria-pressed", "true")
    expect(page.locator("#w01-s7")).not_to_be_checked()
    question = page.locator(".q-opts").first
    question.locator("button").first.click()
    expect(question.locator(".right .q-result")).to_be_visible()
    page.locator(".q-retry").first.click()
    expect(question.locator(".q-result")).to_have_count(0)


def check_provider_change(page):
    # Exercise settings with a disposable marker. This never submits a message.
    page.locator(".ai-launch").first.click()
    page.locator('[data-f="key"]').fill("test-marker")
    save = page.locator(".ai-settings [type=submit]")
    save.click()
    assert page.evaluate("G4C.assistant.ready()")
    page.locator("[data-ai-settings]").click()
    page.locator('[data-f="provider"]').select_option("deepseek")
    save.click()
    expect(page.locator('[data-f="key"]')).to_be_focused()
    assert not page.evaluate("G4C.assistant.ready()")
    page.keyboard.press("Escape")


def check_viewer(page):
    page.goto("/index.html")
    opener = page.locator(".open-model")
    page.locator(".telescope").scroll_into_view_if_needed()
    page.route("**/GLTFLoader.js", lambda route: route.abort(), times=1)
    opener.click()
    page.locator(".model-retry").click()
    dialog = page.locator(".model-inspector")
    expect(dialog).to_have_attribute("data-state", "ready", timeout=20000)
    page.locator('[data-factor="2"]').click()
    page.locator("#plane-spacing").press("End")
    expect(dialog.locator("output")).to_have_text("2.00×")
    expect(dialog.locator(".model-result")).to_contain_text("Correct")
    assert dialog.evaluate("d => d.scrollWidth <= d.clientWidth")
    page.keyboard.press("Escape")
    expect(opener).to_be_focused()


def check_hill(page):
    page.goto("/index.html#h-evd")
    page.locator('[data-setlang="both"]').first.click()
    stage = page.locator('[data-scene="muography"] .evd-stage')
    stage.scroll_into_view_if_needed()
    camera = page.locator(".evd-view")
    expect(camera).to_be_enabled(timeout=20000)
    page.evaluate("document.fonts.ready")
    expect(page.locator(".evd-tray")).to_be_hidden()
    camera.click()
    turn = page.locator(".evd-turn")
    for angle in range(0, 360, 30):
        # The stage itself used to be wider than its clipped parent at 320 px.
        assert stage.evaluate("""stage => {
            const frame = stage.getBoundingClientRect();
            const labels = [...stage.querySelectorAll('.lbl')].map(el => el.getBoundingClientRect());
            return frame.width <= stage.parentElement.clientWidth + 1 && labels.length === 4 &&
                labels.every((r, i) => r.left >= frame.left && r.right <= frame.right &&
                    r.top >= frame.top && r.bottom <= frame.bottom &&
                    labels.slice(i + 1).every(s => r.right <= s.left || s.right <= r.left ||
                        r.bottom <= s.top || s.bottom <= r.top));
        }"""), f"Hill labels overlap or leave the frame at {angle} degrees"
        turn.click()
    page.locator(".evd-reset").press("Escape")
    expect(camera).to_be_focused()
    expect(page.locator(".evd-tray")).to_be_hidden()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium", help="Path to an installed Chromium executable")
    args = parser.parse_args()
    handler = partial(LocalFiles, directory=MEDIA.parent)
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            browser = pw.chromium.launch(executable_path=args.chromium)
            page = browser.new_page(base_url=f"http://127.0.0.1:{server.server_port}",
                                    viewport={"width": 320, "height": 740},
                                    has_touch=True, reduced_motion="reduce")
            page.add_init_script("""document.addEventListener('DOMContentLoaded', () => {
                document.documentElement.style.fontSize = '32px';
            })""")
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            for check in (check_lab, check_provider_change, check_viewer, check_hill):
                check(page)
                assert not errors, errors
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                print(f"{check.__name__} passed")
            browser.close()
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
