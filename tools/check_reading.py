"""Exercise lesson typography, plot scaling and demand-loaded Chinese glyphs."""
import argparse
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import sync_playwright

from record_events import LocalFiles, MEDIA


def check_fonts(page):
    page.goto('/index.html')
    page.evaluate('document.fonts.ready')
    # Include the visible navigation label, even when the rest of the page is English.
    fetches = """() => Object.fromEntries(performance.getEntriesByType('resource')
        .filter(e => e.name.includes('/noto-sc-') && e.name.endsWith('.woff2'))
        .map(e => [e.name.split('/').pop(), e.decodedBodySize]))"""
    fonts = page.evaluate(fetches)
    assert list(fonts) == ['noto-sc-switch.woff2'], fonts
    assert 0 < sum(fonts.values()) < 2500, fonts
    print('English start', fonts)
    page.locator('[data-setlang=zh]').first.click()
    page.evaluate('document.fonts.ready')
    chinese = page.evaluate(fetches)
    assert chinese.get('noto-sc-overview.woff2', 0) > 0, chinese
    print('Chinese navigation', chinese)
    page.locator('[data-setlang=en]').first.click()
    page.goto('/primer.html#s-muon')
    page.evaluate('document.fonts.ready')
    lines = page.locator('#s-muon .prose p').first.evaluate("""e => {
        const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), r = new Range(), lines = {};
        let n;
        while ((n = walk.nextNode())) for (let i = 0; i < n.length; ++i) {
            r.setStart(n, i); r.setEnd(n, i + 1);
            const rect = r.getBoundingClientRect(), y = Math.round(rect.top);
            if (rect.width) lines[y] = (lines[y] || 0) + 1;
        }
        return Object.values(lines).slice(0, -1);
    }""")
    print('Primer full lines', lines)
    assert len(lines) >= 3 and 60 <= sum(lines) / len(lines) <= 78


def check_lessons(page):
    page.set_viewport_size({'width': 320, 'height': 740})
    count = 0
    for week in range(1, 13):
        page.goto(f'/week{week:02d}.html')
        page.evaluate('document.fonts.ready')
        if week == 11:
            hints = page.locator('.w11-q small').evaluate_all(
                "els => els.map(e => parseFloat(getComputedStyle(e).fontSize))")
            assert len(hints) == 9 and min(hints) >= 14, hints
        buttons = page.locator('.done-cta a').evaluate_all(
            "els => els.map(e => e.getBoundingClientRect().height)")
        assert buttons and min(buttons) >= 44, (week, buttons)
        page.evaluate("document.documentElement.style.fontSize='32px'")
        # Verify the backing store and actual painted font, before any slider input.
        sizes = page.locator('.panels canvas').evaluate_all("""els => els.map(c => {
            const ctx = c.getContext('2d'), dpr = ctx.getTransform().a;
            return [c.id, parseFloat(ctx.font), c.width === Math.round(c.clientWidth * dpr),
                    c.height === Math.round(c.clientHeight * dpr),
                    !!c.nextElementSibling?.classList.contains('plot-notes')];
        })""")
        for name, font, width, height, notes in sizes:
            assert font >= 24 and width and height and notes, (week, name, font, width, height, notes)
        count += len(sizes)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), week
        print(f'Week {week}: {len(sizes)} plots, {len(buttons)} completion links', flush=True)
    assert count == 17, count


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium', help='Path to an installed Chromium executable')
    args = parser.parse_args()
    handler = partial(LocalFiles, directory=MEDIA.parent)
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            browser = pw.chromium.launch(executable_path=args.chromium, args=['--disable-webgl'])
            page = browser.new_page(base_url=f'http://127.0.0.1:{server.server_port}',
                                    viewport={'width': 1440, 'height': 900}, reduced_motion='reduce')
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            check_fonts(page)
            check_lessons(page)
            assert not errors, errors
            browser.close()
        finally:
            server.shutdown()
