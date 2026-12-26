"""Week 9 macro validation and projection checks."""
import argparse
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import sync_playwright

from record_events import LocalFiles, MEDIA


def check(page):
    page.goto('/week09.html#s-toy')
    macro = page.locator('#w9-macro')
    messages = page.locator('#w9-msgs')
    first = macro.input_value()
    edit = first + '\n# geometry A'
    macro.fill(edit)
    page.locator('#w9-p2').click()
    other = macro.input_value() + '\n# geometry B'
    macro.fill(other)
    page.locator('#w9-p3').click()
    page.reload()
    for key, content, axis in [('first', edit, 'x'), ('tf', other, 'y')]:
        restore = page.locator(f'button[data-restore="{key}"]')
        restore.focus()
        page.keyboard.press('Enter')
        assert macro.input_value() == content and macro.evaluate('e=>e===document.activeElement')
        assert page.locator('#w9-view').input_value() == axis
    print('Two independent macro drafts restored after preset changes, reload and keyboard selection.')
    page.locator('#w9-p1').click()
    assert messages.locator('.ok').count() == 1
    for fields, invalid in [
        ('box Slab 50 -50 5', 'half-y'),
        ('box Slab 0 50 5', 'half-x'),
        ('box Slab 50 50 Infinity', 'half-z'),
        ('tubs Slab -1 10 5 0 360', 'rmin'),
        ('tubs Slab 10 10 5 0 360', 'rmax'),
        ('tubs Slab 0 10 0 0 360', 'half-z'),
        ('tubs Slab 0 10 5 NaN 360', 'phi0'),
        ('tubs Slab 0 10 5 0 0', 'dphi'),
        ('tubs Slab 0 10 5 0 361', 'dphi'),
        ('tubs Slab 0 10 5 0 360', None),
    ]:
        macro.fill(first.replace('box Slab 50 50 5', fields))
        page.wait_for_timeout(320)
        if invalid:
            assert 'Line 4' in messages.inner_text() and invalid in messages.inner_text(), fields
            assert not messages.locator('.ok').count()
            assert page.locator('#w9-table tbody tr').count() == 1
        else:
            assert messages.locator('.ok').count() == 1
    for token, replacement in [('0 0 0 log_World', '0 1e500 0 log_World'),
                               ('ScintSD 1', 'ScintSD 1.5')]:
        macro.fill(first.replace(token, replacement))
        page.wait_for_timeout(320)
        assert messages.locator('.bad').count() == 1
    page.evaluate("G4C.setLang('zh')")
    assert '第 4 行' in messages.inner_text()
    page.evaluate("G4C.setLang('en')")
    print('Week 9 rejected invalid lengths, radii, angles, positions and IDs.')
    page.evaluate("""() => {
      const ctx = document.querySelector('#w9-display').getContext('2d');
      const stroke = ctx.strokeRect.bind(ctx), label = ctx.fillText.bind(ctx);
      window.boxes = []; window.labels = [];
      ctx.strokeRect = (x,y,w,h) => { boxes.push([x,y+h/2,w,h]); stroke(x,y,w,h); };
      ctx.fillText = (text,x,y) => { labels.push([text,x,y,ctx.measureText(text).width]); label(text,x,y); };
    }""")
    for width in [1440, 390, 320]:
        page.set_viewport_size({'width': width, 'height': 840})
        page.evaluate("document.documentElement.style.fontSize = innerWidth===320 ? '32px' : '16px'")
        page.locator('#w9-p2').click()
        assert page.locator('#w9-view').input_value() == 'y'
        gap = page.locator('#w9-gap').inner_text()
        assert '90 mm' in gap and 'ID 11' in gap and 'ID 1)' in gap
        target, upper, lower = page.evaluate("boxes.slice(-3)")
        assert upper[1] < target[1] < lower[1]
        assert abs((lower[1] - upper[1]) / upper[2] * 80 - 90) < 1e-6
        for axis in ['x', 'y']:
            page.locator('#w9-view').select_option(axis)
            assert page.evaluate("""() => {
              const c = document.querySelector('#w9-display'), key = labels.slice(-3);
              return key.length === 3 && key.every(([name,x,y,w],i) =>
                x + w <= c.clientWidth && y > 0 && y < c.clientHeight &&
                (!i || y - key[i-1][2] >= parseFloat(c.getContext('2d').font))) &&
                document.documentElement.scrollWidth <= innerWidth;
            }"""), (width, axis)
        page.locator('#w9-world').check()
        assert page.evaluate('boxes.slice(-4)[0][2] > boxes.slice(-1)[0][2] * 9')
    print('U and D project 90 mm apart. Keys fit both views at 1440, 390 and 320 px (2×).')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium')
    args = parser.parse_args()
    handler = partial(LocalFiles, directory=MEDIA.parent)
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            browser = pw.chromium.launch(executable_path=args.chromium, args=['--disable-webgl'])
            page = browser.new_page(base_url=f'http://127.0.0.1:{server.server_port}',
                                    viewport={'width': 390, 'height': 844}, reduced_motion='reduce')
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            check(page)
            assert not errors, errors
            browser.close()
        finally:
            server.shutdown()
