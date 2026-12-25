"""Test bilingual lab comparisons and diagnosis records on a narrow screen."""
import argparse
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import sync_playwright

from check_physics import change
from record_events import LocalFiles, MEDIA


def check_layout(page):
    page.evaluate("G4C.setLang('both')")
    page.set_viewport_size({'width': 320, 'height': 740})
    page.evaluate("document.documentElement.style.fontSize='32px'")
    page.evaluate('document.fonts.ready')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')


def check_cuts(page):
    page.goto('/week06.html#s-toy')
    assert '141.530' in page.inner_text('#w6-source')
    for cut, deposit in [('10', '141.235'), ('0.7', '141.530'), ('0.1', '141.806'), ('0.01', '140.792')]:
        page.click(f'[data-pb-cut="{cut}"]')
        assert deposit in page.inner_text('#w6-source')
    page.click('#w6-pin-a')
    change(page, 'w6-cut', -1.5)
    page.click('#w6-pin-b')
    values = page.locator('#w6-values')
    assert 'log–log interpolation' in values.inner_text()
    assert values.locator('tr:last-child td').all_text_contents() == ['140.792', '—']
    page.select_option('#w6-mat', 'G4_Al')
    assert 'No archived deposit' in page.inner_text('#w6-source')
    page.click('[data-pb-cut="0.7"]')
    page.click('#w6-pin-b')
    assert values.locator('tr:last-child td').all_text_contents() == ['140.792', '141.530']
    page.evaluate("G4C.setLang('zh')")
    assert '沉积' in values.inner_text()
    check_layout(page)
    page.click('#w6-clear')
    assert not page.is_visible('#w6-pair')
    print('Week 6 · four lead measurements, two pinned cuts and material-specific interpolation')


def check_cases(page):
    page.goto('/week11.html#s-toy')
    note = 'z = -800 mm < -500 mm. <b>Vertex</b>'
    retest = 'Reran the source check at −200 mm.'
    page.click('[data-chk="0"]')
    page.click('[data-chk="1"]')
    page.fill('#w11-notes', note)
    page.click('[data-blame="1"]')
    page.fill('#w11-retest', retest)
    page.click('#w11-c1')
    assert not page.locator('.w11-ev').count()
    assert not page.input_value('#w11-notes')
    page.click('[data-chk="6"]')
    page.click('#w11-c0')
    assert 'Correct: L1' in page.inner_text('#w11-verdict')
    assert page.input_value('#w11-notes') == note
    assert page.input_value('#w11-retest') == retest
    assert not page.evaluate("localStorage.getItem('g4c.w11.v1.fault-1')")
    page.click('#w11-save')
    page.click('#w11-c1')
    assert page.locator('.w11-ev').count() == 1
    page.click('#w11-save')
    page.reload()
    assert page.is_visible('#w11-evidence-6')
    page.click('#w11-c0')
    assert 'Correct: L1' in page.inner_text('#w11-verdict')
    assert '-800' in page.inner_text('#w11-evidence-1')
    assert page.input_value('#w11-notes') == note
    page.click('#w11-reset')
    assert not page.locator('.w11-ev').count()
    assert page.is_enabled('[data-blame="1"]')
    page.click('#w11-undo')
    assert page.input_value('#w11-notes') == note
    page.fill('#w11-notes', 'new draft')
    page.click('#w11-restore')
    assert page.input_value('#w11-notes') == note
    page.click('#w11-c5')
    page.click('[data-chk="0"]')
    page.click('[data-blame="0"]')
    page.evaluate("G4C.setLang('zh')")
    assert '正确：L0' in page.inner_text('#w11-verdict')
    assert '已保存' in page.inner_text('#w11-c0')
    page.evaluate("Object.defineProperty(window, 'localStorage', { get() { throw Error(); } })")
    page.click('#w11-save')
    assert '无法保存' in page.inner_text('#w11-status')
    page.click('#w11-reset')
    page.click('#w11-restore')
    assert '正确：L0' in page.inner_text('#w11-verdict')
    check_layout(page)
    print('Week 11 · independent drafts, local case records, undo, reload and blocked storage')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium')
    handler = partial(LocalFiles, directory=MEDIA.parent)
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            browser = pw.chromium.launch(executable_path=parser.parse_args().chromium, args=['--disable-webgl'])
            for check in [check_cuts, check_cases]:
                page = browser.new_page(base_url=f'http://127.0.0.1:{server.server_port}',
                                        viewport={'width': 390, 'height': 844}, reduced_motion='reduce')
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                check(page)
                assert not errors, errors
                page.close()
            browser.close()
        finally:
            server.shutdown()
