"""Check the six browser exercises against sampling and physical boundary cases.
Run python tools/check_physics.py [--chromium /path/to/chromium].
"""
import argparse
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import sync_playwright

from record_events import LocalFiles, MEDIA


def change(page, control, value):
    page.locator('#' + control).evaluate("""(e, value) => {
        e.value = value;
        e.dispatchEvent(new Event('input', {bubbles: true}));
        e.dispatchEvent(new Event('change', {bubbles: true}));
    }""", value)


def check_sampling(page):
    # Capture all four random inputs to each trajectory, in order. The colour
    # stream and number of redraws must have no effect on the trajectory stream.
    result = page.evaluate("""() => {
        const initial = G4C.rng, size = G4C.size;
        function sample(batches, draw) {
            const values = [];
            G4C.rng = seed => {
                const rng = initial(seed);
                return seed === 20261018 ? () => { const u = rng(); values.push(u); return u; } : rng;
            };
            G4C.size = c => !draw && c.id === 'tele' ? [null, 0, 0] : size(c);
            document.getElementById('b-reset').click();
            for (let i = 0; i < batches; i++)
                document.getElementById(batches === 1 ? 'b-10k' : 'b-1k').click();
            return {values, k: document.getElementById('r-k').innerText,
                    image: document.getElementById('tele').toDataURL()};
        }
        const a = sample(1, true), b = sample(10, true), c = sample(10, false);
        G4C.rng = initial; G4C.size = size;
        return [a.values.length, a.values.every((u, i) => b.values[i] === u && c.values[i] === u),
                a.image === b.image, a.k, b.k, c.k];
    }""")
    assert result[:3] == [44000, True, True] and len(set(result[3:])) == 1, result
    page.select_option('#w1-model', 'vert')
    assert '≥' in page.inner_text('#r-s') and page.inner_text('#r-pull') == '—'
    print('Week 1 · matching 11,000-track streams and final images, hits', result[3:])


def check_decays(page):
    assert page.inner_text('#w2-meas') == '0 / 1'
    assert page.inner_text('#w2-pull') == '≤ 0.9500'
    assert '99.96%' in page.inner_text('#w2-note')
    page.click('#w2-b10k')
    assert 'σ' not in page.inner_text('#w2-pull')
    page.click('#w2-preset-pi')
    assert 'σ' in page.inner_text('#w2-pull')
    assert '±' in page.inner_text('#w2-meas')
    page.click('#w2-reset')
    page.evaluate('''() => {
      for (let i = 0; i < 100; i++) document.getElementById('w2-b100').click();
    }''')
    batch = page.inner_text('#w2-meas')
    page.click('#w2-reset')
    page.click('#w2-b10k')
    assert page.inner_text('#w2-meas') == batch
    print('Week 2 · single-event limit, sparse and populated samples, reproducible decays')


def check_slab(page):
    page.locator('#w4-T').press('Home')
    assert page.is_visible('#w4-curve') and page.is_visible('#w4-limit')
    assert page.inner_text('#w4-mdep') == '—'
    assert not page.is_visible('#w4-hist') and not page.locator('#w4-hist + .plot-notes').count()
    assert 'slowing down' in page.inner_text('#w4-limit')
    page.locator('#w4-t').press('Home')
    assert 0 < float(page.inner_text('#w4-mdep').split()[0]) < 10
    assert page.is_visible('#w4-hist') and not page.is_visible('#w4-limit')
    print('Week 4 · stopping slab withheld, thin slab restored')


def check_efficiency(page):
    assert '≥ 0.999251' in page.inner_text('#w5-eff')
    assert '≤ 0.000749' in page.inner_text('#w5-fake')
    assert page.evaluate('G4C.binomial(1,10).value') == '[0.0025, 0.4450]'
    assert page.evaluate('G4C.binomial(9,10).value') == '[0.5550, 0.9975]'
    change(page, 'w5-thr', 230)
    assert '±' in page.inner_text('#w5-eff')
    page.locator('#w5-ly').press('Home')
    page.locator('#w5-thr').press('End')
    assert '≤ 0.000749' in page.inner_text('#w5-eff')
    print('Week 5 · 0 and 4,000 passing, sparse exact intervals and central uncertainty')


def check_turn(page):
    page.evaluate("""() => {
        const draw = G4C.loglog;
        G4C.loglog = (c, opts) => {
            window.scan = [opts.lineLo, opts.pts.map(p => p[0])];
            return draw(c, opts);
        };
    }""")
    change(page, 'w7-p', 0)
    page.locator('#w7-B').press('End')
    for method in ['two', 'quad']:
        page.select_option('#w7-method', method)
        assert 'fits 0 / 2000' in page.inner_text('#w7-acceptance')
        assert '3 / 6 hits' in page.inner_text('#w7-acceptance')
        assert not page.is_visible('#w7-hist')
        assert page.inner_text('#w7-bias') == page.inner_text('#w7-sd') == '—'
        start, momenta = page.evaluate('window.scan')
        assert 2.618 < start < 2.619 and momenta == [5, 10, 20, 50, 100]
        assert 'side exit' in page.inner_text('#w7-acceptance')
        change(page, 'w7-B', 2)
        status = page.inner_text('#w7-acceptance')
        assert 'fits 0 / 2000' in status and '4 / 6 hits' in status
        assert not page.is_visible('#w7-hist') and page.inner_text('#w7-sd') == '—'
        assert 'side exit' not in status
        change(page, 'w7-B', 1.5)
        assert 'fits 2000 / 2000' in page.inner_text('#w7-acceptance')
        assert page.is_visible('#w7-hist') and '%' in page.inner_text('#w7-sd')
        page.locator('#w7-B').press('End')
    print('Week 7 · both reconstruction modes withhold incomplete tracks, including the scan')


def check_files(page):
    panel = page.locator('#w8-hist').locator('..')

    def matches(entries, mean):
        assert f'(daq rows)     {entries}' in page.inner_text('#w8-out')
        assert f'Entries {entries}' in panel.inner_text() and f'Mean {mean}' in panel.inner_text()

    def cleared():
        assert not page.is_visible('#w8-crossings')
        assert not page.is_visible('#w8-hist') and 'Entries' not in panel.text_content()

    matches(289, '232.1')
    assert '279 · Both volumes 297 · Recorded 289' in page.inner_text('#w8-crossings')
    page.uncheck('#w8-merge')
    cleared()
    page.check('#w8-readone')
    matches(153, '232.9')
    assert '149 · Both volumes 157 · Recorded 153' in page.inner_text('#w8-crossings')
    assert 'muons_t0.root' in page.inner_text('#w8-status')
    page.uncheck('#w8-close')
    cleared()
    page.check('#w8-merge')
    cleared()
    page.check('#w8-close')
    matches(289, '232.1')
    assert '279 · Both volumes 297 · Recorded 289' in page.inner_text('#w8-crossings')
    print('Week 8 · reader and spectrum match merged, missing, partial and unreadable files')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium')
    checks = {1: check_sampling, 2: check_decays, 4: check_slab,
              5: check_efficiency, 7: check_turn, 8: check_files}
    handler = partial(LocalFiles, directory=MEDIA.parent)
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            browser = pw.chromium.launch(executable_path=parser.parse_args().chromium, args=['--disable-webgl'])
            for week, check in checks.items():
                page = browser.new_page(base_url=f'http://127.0.0.1:{server.server_port}',
                                        viewport={'width': 390, 'height': 844}, reduced_motion='reduce')
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.goto(f'/week{week:02d}.html#s-toy')
                page.evaluate('document.fonts.ready')
                check(page)
                page.evaluate("""() => {
                    G4C.setLang('both');
                    document.documentElement.style.fontSize = '32px';
                }""")
                page.set_viewport_size({'width': 320, 'height': 740})
                page.evaluate('document.fonts.ready')
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), week
                assert not errors, (week, errors)
                page.close()
            browser.close()
        finally:
            server.shutdown()
