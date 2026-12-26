"""R11 · Verify event controls on a phone and the replay identifiers they save."""
import argparse
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright, expect
from record_events import LocalFiles, MEDIA


def check(page, route):
    page.goto('/' + route + '.html', wait_until='domcontentloaded')
    stage = page.locator('.evd-stage').first
    stage.scroll_into_view_if_needed()
    page.locator('.evd-next:enabled').first.wait_for(state='attached', timeout=90000)
    page.evaluate('window.d=EVD.displays[0];document.fonts.ready')
    if route == 'week05':
        page.evaluate("for(let k=0;k<6;k++)d.nextEvent();d.showStill()")
        counts = page.evaluate('[d.state.N, d.state.trig, d.evIndex, d.E.delta]')
        assert counts[2] == 6 and 0 < counts[3] < 20, counts
        page.locator('.evd-freeze').tap()
        assert page.evaluate('d.userPaused && d.E.first.frame === d.t')
        expect(page.locator('.evd-test [role=status]')).to_contain_text('Would trigger')
        slider = page.locator('.evd-test input')
        slider.press('Home')
        expect(page.locator('.evd-test [role=status]')).to_contain_text('Would not trigger')
        assert 'test gate 0.0 ns' in page.evaluate('d.E.evidence()')
        slider.press('End')
        expect(page.locator('.evd-test [role=status]')).to_contain_text('Would trigger')
        assert counts == page.evaluate('[d.state.N, d.state.trig, d.evIndex, d.E.delta]')
    elif route == 'week07':
        page.locator('.evd-projection').tap()
        page.locator('.evd-fit summary').tap()
        page.locator('.evd-fit-data button').nth(3).press('Enter')
        expect(page.locator('.evd-plane-summary')).to_contain_text('Δx = -0.00150 mm')
        expect(page.locator('.evd-plane-summary')).to_contain_text('Δp = 0.000046 GeV/c')
        page.evaluate("d.stage.scrollIntoView({block:'start',behavior:'instant'})")
        assert page.evaluate('''() => {
            const r=d.el.querySelector('.evd-plane-summary').getBoundingClientRect();
            return r.top>=d.stage.getBoundingClientRect().bottom-1 && r.bottom<=innerHeight
        }''')
    elif route == 'primer':
        page.locator('.evd-branch button').last.tap()
        assert page.evaluate('d.E.tracks.filter(t=>t.line.visible).length===4')
        page.locator('.evd-ghost input').check()
        assert page.evaluate('d.E.tracks.every(t=>t.line.visible) && d.E.tracks.some(t=>t.line.material.opacity<.2)')
        expect(page.locator('.evd-hud').first).to_contain_text('Pion')
        expect(page.locator('.evd-hud').first).to_contain_text('Count includes the full shower')
    elif route == 'week02':
        page.locator('.evd-vertex').tap()
        expect(page.locator('.evd-world-map')).to_be_visible()
        page.locator('.evd-track-neutral').tap()
        assert page.evaluate('d.E.tracks[2].line.material.opacity===1 && d.E.tracks[1].line.material.opacity<.2')
        assert 'track #2' in page.evaluate('d.E.evidence()')
    elif route == 'week03':
        page.locator('.evd-steps summary').tap()
        page.locator('.evd-step-index button').nth(1).press('Enter')
        expect(page.locator('.evd-adjacent button').first).to_contain_text('1')
        page.locator('.evd-adjacent button').last.tap()
        expect(page.locator('.evd-step-index button').nth(2)).to_have_attribute('aria-pressed', 'true')
        expect(page.locator('.evd-hud').first).to_contain_text('species unknown')
    elif route == 'week01':
        expect(page.locator('.evd-stations')).to_contain_text('outer pair')
        assert 'batch 1' in page.evaluate('d.E.evidence()')
        page.locator('.evd-demo').tap()
        assert 'demonstration' in page.evaluate('d.E.evidence()')
    elif route == 'week10':
        page.evaluate("for(let k=0;k<3;k++)d.nextEvent();d.showStill()")
        expect(page.locator('.evd-spin-reading')).to_contain_text('50–100 ns')
        expect(page.locator('.evd-reference')).to_contain_text('square-counter prediction')
    print(route, page.evaluate("d.E.evidence ? d.E.evidence() : d.hudEl.innerText.split('\\n')[0]"), flush=True)


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium', help='Installed Chromium executable')
    parser.add_argument('--captures', type=Path, help='Existing directory for optional review images')
    parser.add_argument('routes', nargs='*', default=['week05', 'week07', 'primer', 'week02', 'week03', 'week01', 'week10'])
    args = parser.parse_args()
    handler = partial(LocalFiles, directory=MEDIA.parent)
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            browser = pw.chromium.launch(executable_path=args.chromium)
            ctx = browser.new_context(base_url=f'http://127.0.0.1:{server.server_port}',
                                      viewport={'width': 390, 'height': 844}, has_touch=True,
                                      is_mobile=True, reduced_motion='reduce')
            page = ctx.new_page()
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.add_init_script("""localStorage.setItem('g4c.lang','"both"')""")
            page.set_default_timeout(60000)
            for route in args.routes:
                check(page, route)
                if args.captures:
                    page.locator('.evd').first.screenshot(path=args.captures / (route + '.png'))
                page.set_viewport_size({'width': 320, 'height': 740})
                page.evaluate("document.documentElement.style.fontSize='32px'")
                page.wait_for_timeout(150)
                clipped = page.evaluate('''() => [...d.el.querySelectorAll('input,button,a,.evd-gate,.evd-stations,.evd-plane-summary')]
                    .filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+3).map(e=>[e.className,e.clientWidth,e.scrollWidth])''')
                print('2× clipped', clipped, flush=True)
                assert not clipped, clipped
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
                assert not errors, errors
                page.set_viewport_size({'width': 390, 'height': 844})
            browser.close()
        finally:
            server.shutdown()


if __name__ == '__main__':
    run()
