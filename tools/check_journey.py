"""Regression tests for setup verification, track selection and independent study."""
import argparse
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import expect, sync_playwright

from record_events import LocalFiles, MEDIA


def check_routes(context):
    a, b = context.new_page(), context.new_page()
    for page in (a, b):
        page.goto('/setup.html#s-check')
    status = a.locator('#route-status')
    expect(status).to_contain_text('A · conda')
    b.locator('#s-container .choose-route').click()
    expect(status).to_contain_text('Another tab')
    expect(b.locator('#route-status')).to_contain_text('B · Container')
    for name in ['k1', 'k2']:
        a.locator('#w00-' + name).check()
    b.reload()
    for name in ['k1', 'k2']:
        expect(b.locator('#w00-' + name)).not_to_be_checked()
    b.locator('#w00-k1').check()
    b.locator('#s-wsl .choose-route').click()
    expect(b.locator('#w00-k1')).not_to_be_checked()
    b.locator('#w00-k2').check()
    for route, expected in [('conda', [True, True]), ('container', [True, False]), ('wsl', [False, True])]:
        b.locator(f'#s-{route} .choose-route').click()
        assert [b.locator('#w00-' + name).is_checked() for name in ('k1', 'k2')] == expected
    expect(status).to_contain_text('A · conda')
    a.locator('#s-wsl .choose-route').click()
    expect(a.locator('#w00-k2')).to_be_checked()
    b.locator('#w00-k2').uncheck()
    expect(a.locator('#w00-k2')).not_to_be_checked()
    print('Three setup routes retained independent checks in two tabs.')


def check_navigation(context):
    page = context.new_page()
    page.goto('/index.html')
    page.locator('[data-track=muography]').click()
    expect(page.locator('#syl-sum')).to_contain_text('10 weeks')
    expect(page.locator('[name=track][value=muography]')).to_be_checked()
    page.locator('#plan-summary').click()
    page.locator('[name=track][value=physics]').check()
    expect(page.locator('[data-track=physics]')).to_have_attribute('aria-pressed', 'true')
    expect(page.locator('#syl-sum')).to_contain_text('12 weeks')
    page.goto('/week01.html#s-task')
    page.locator('#w01-s1').check()
    expect(page.locator('[data-resume]')).to_have_attribute('href', '#step-w01-s2')
    page.goto('/index.html')
    page.reload()
    expect(page.locator('#resume')).to_have_attribute('href', 'week01.html#step-w01-s2')
    expect(page.locator('.last-viewed')).to_contain_text('Last viewed')
    page.locator('#resume').click()
    expect(page.locator('#step-w01-s2')).to_be_in_viewport()
    page.locator('#w01-s2').check()
    page.go_back()
    expect(page.locator('#resume')).to_have_attribute('href', 'week01.html#step-w01-s3')
    page.goto('/setup.html#s-conda')
    page.locator('#w00-a1').check()
    expect(page.locator('[data-resume]')).to_have_attribute('href', '#step-w00-a3')
    page.goto('/index.html')
    expect(page.locator('#resume')).to_have_attribute('href', 'setup.html#step-w00-a3')
    print('Track selectors, return visits and optional lab steps agree on home and lesson pages.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium')
    args = parser.parse_args()
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(LocalFiles, directory=MEDIA.parent)) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            browser = pw.chromium.launch(executable_path=args.chromium)
            for test in (check_routes, check_navigation):
                context = browser.new_context(base_url=f'http://127.0.0.1:{server.server_port}',
                                              viewport={'width': 390, 'height': 844},
                                              has_touch=True, reduced_motion='reduce')
                errors = []
                context.on('page', lambda p: p.on('pageerror', lambda error: errors.append(str(error))))
                test(context)
                assert not errors, errors
                context.close()
            browser.close()
        finally:
            server.shutdown()


if __name__ == '__main__':
    main()
