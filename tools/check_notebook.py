"""Exercise every local notebook and both ways to finish the weekly share activity."""
import argparse
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import expect, sync_playwright

from record_events import LocalFiles, MEDIA


def check(context):
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    for i in range(1, 13):
        week = f'w{i:02d}'
        page.goto(f'/week{i:02d}.html#s-task')
        expect(page.locator('#s-task .lab-help[href="#s-err"]')).to_be_visible()
        page.locator('#s-task [href="#notebook"]').click()
        expect(page.locator('#notebook h3')).to_be_in_viewport()
        mark = page.locator('#s-share .mark')
        mark.click()
        expect(page.locator('#note-prediction')).to_be_focused()
        expect(page.locator('#note-prediction-error')).to_be_in_viewport()
        expect(page.locator('#note-prediction')).to_have_attribute('aria-describedby', 'note-prediction-error note-prediction-hint')
        expect(mark).to_have_attribute('aria-pressed', 'false')
        for field in ('prediction', 'result', 'check'):
            page.locator('#note-' + field).fill(f'{week} {field} <test> ± 0.05')
        expect(mark).to_have_attribute('aria-pressed', 'false')
        expect(page.locator('#note-prediction-error')).to_be_hidden()
        mark.click()
        assert page.evaluate("key => G4C.load('done.'+key)['s-share']", week) == 'solo'
        expect(page.locator('.note-index summary')).to_contain_text(f'{i}/12')
        if i == 8:
            mark.click()
            page.locator('[name=study][value=group]').check()
            expect(mark).to_have_attribute('aria-pressed', 'false')
            expect(page.locator('#s-share .prose')).to_contain_text('classmate')
            mark.click()
            assert page.evaluate("G4C.load('done.w08')['s-share']") == 'group'
        assert not errors, errors
        print(week, 'sample saved', flush=True)
    page.reload()
    expect(page.locator('#note-check')).to_have_value('w12 check <test> ± 0.05')
    with page.expect_download() as download:
        page.locator('.note-download').click()
    report = download.value.path().read_text()
    for i in range(1, 13):
        assert f'w{i:02d} result <test> ± 0.05' in report
    assert report.count('Independent study') == 11 and report.count('Group activity') == 1
    page.locator('.note-index summary').click()
    page.locator('.note-index a').nth(7).click()
    expect(page.locator('#note-result')).to_have_value('w08 result <test> ± 0.05')
    expect(page.locator('[value=group][name=study]')).to_be_checked()
    page.evaluate("G4C.setLang('both');document.documentElement.style.fontSize='32px'")
    page.set_viewport_size({'width': 320, 'height': 740})
    page.evaluate('document.fonts.ready')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert not errors, errors
    print('Download, reload, mixed study modes, weekly links and enlarged bilingual layout passed.')



def check_capture(context):
    page = context.new_page()
    for n in (1, 2, 3, 5, 7, 10):
        page.goto(f'/week{n:02d}.html#s-evd')
        page.locator('.evd-stage').first.scroll_into_view_if_needed()
        page.wait_for_function("""() => document.querySelector('.evd-result')?.offsetWidth ||
            document.querySelector('.evd-view:enabled')""")
        recorded = page.locator('.evd-result').is_visible()
        if not recorded:
            page.evaluate('EVD.displays[0].inspectResult()')
            if n == 2:
                page.locator('.evd-vertex').click()
            if n == 3:
                page.locator('.evd-steps summary').click()
                page.locator('.evd-step-index button').nth(1).click()
        if n == 7:
            page.locator('.evd-fit summary').click()
            if not recorded:
                page.locator('.evd-fit-data button').nth(1).click()
        page.locator('#s-evd .note-tools button').click()
        text = page.locator('#note-result').input_value()
        assert ('GEANT4 11.4' if n in (2, 3, 7) else 'TOY') in text, (n, text)
        if recorded:
            assert 'Recorded result' in text
        elif n in (2, 3, 7):
            assert {2: 'Decay vertex', 3: '-9.7', 7: 'Δp'}[n] in text, (n, text)
        if n == 7:
            assert '1.10355' in text
        page.reload()
        expect(page.locator('#note-result')).to_have_value(text)
        print(f'Week {n} · {"recorded" if recorded else "interactive"} event and provenance saved')
    page.evaluate("localStorage.clear()")
    page.close()


def check_conflicts(context):
    a = context.new_page()
    errors = []
    a.on('pageerror', lambda e: errors.append(str(e)))
    a.goto('/week08.html#notebook')
    a.fill('#note-result', 'alpha')
    b = context.new_page()
    b.on('pageerror', lambda e: errors.append(str(e)))
    b.goto('/week08.html#notebook')
    b.fill('#note-result', 'beta')
    a.bring_to_front()
    row = a.locator('.note-review:visible')
    expect(row).to_have_count(1)
    expect(a.locator('.note-status')).to_contain_text('Two versions')
    expect(a.locator('.note-download')).to_be_disabled()
    a.locator('#note-result').press('End')
    a.keyboard.type(' added')
    assert b.evaluate("G4C.load('notebook.w08.result')") == 'beta'
    a.reload()
    expect(row).to_have_count(1)
    expect(row).to_contain_text('alpha added')
    expect(row).to_contain_text('beta')
    row.locator('[data-use=both]').click()
    v = a.input_value('#note-result')
    assert 'alpha added' in v and 'beta' in v
    assert not errors, errors
    expect(a.locator('.note-download')).to_be_enabled()
    b.close()
    a.evaluate('localStorage.clear()')
    a.close()
    print('Two tabs · conflict blocked, both copies survived reload and merged', flush=True)


def check_assignments(context):
    """Run all 12 group exercises with the opposite selector and verify both languages."""
    page = context.new_page()
    page.goto('/week08.html#notebook')
    page.evaluate('localStorage.clear()')
    expected = []
    for n in range(1, 13):
        page.goto(f'/week{n:02d}.html#s-share')
        page.fill('#note-result', f'Participant result week {n}.')
        page.locator('[name=study][value=group]').check()
        group = page.locator('#s-share .prose > div').last
        expected.append([group.locator(f'p[lang="{lang}"], pre').all_text_contents()
                         for lang in ('en', 'zh-Hans')])
        assert all(expected[-1])
        page.locator('#s-share .mark').click()
        page.locator('[name=study][value=solo]').check()
        expect(page.locator('.note-credit')).to_be_visible()
    for lang in ('en', 'zh', 'both'):
        page.evaluate('l => G4C.setLang(l)', lang)
        with page.expect_download() as download:
            page.locator('.note-download').click()
        report = download.value.path().read_text()
        sections = report.split('\n## ')[1:]
        assert len(sections) == 12
        for n, (section, tasks) in enumerate(zip(sections, expected), 1):
            assert f'Participant result week {n}.' in section
            for j, code in enumerate(('en', 'zh')):
                if lang in (code, 'both'):
                    assert all(t in section for t in tasks[j]), (n, section, tasks[j])
        print('All 12 group assignments and observations preserved in', lang, flush=True)
    page.evaluate('localStorage.clear()')
    page.close()


def check_attachments(context):
    """The only evidence in this profile is a saved case and a saved plan."""
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto('/week11.html#s-toy')
    page.evaluate('localStorage.clear()')
    page.reload()
    page.click('[data-chk="1"]')
    page.fill('#w11-notes', 'Report <b>only text</b>')
    page.click('[data-blame="1"]')
    page.fill('#w11-retest', 'Reran at z = −200 mm.')
    page.click('#w11-save')
    expect(page.locator('.note-index summary')).to_contain_text('1/12')
    expect(page.locator('.note-download')).to_be_enabled()
    page.click('.note-preview summary')
    text = page.locator('.note-preview pre')
    expect(text).to_contain_text('Report <b>only text</b>')
    expect(text).to_contain_text('Reran at z = −200 mm.')
    expect(text).to_contain_text('-800')
    assert not text.locator('b').count()
    page.locator('.note-preview [value=fault-1]').uncheck()
    expect(page.locator('.note-download')).to_be_disabled()
    # A fixture also exercises offline export on a page without the planner script.
    page.evaluate("""() => {
      G4C.save('w12.plan.v1', {r11Report:{en:'Plan A (95%)',zh:'计划甲（95%）'}});
      window.dispatchEvent(new CustomEvent('g4c:evidence'));
    }""")
    expect(page.locator('.note-download')).to_be_enabled()
    expect(text).not_to_contain_text('Reran')
    page.locator('.note-preview [value=fault-1]').check()
    page.evaluate("G4C.setLang('both')")
    expect(text).to_contain_text('Plan A (95%)')
    expect(text).to_contain_text('计划甲（95%）')
    with page.expect_download() as dl:
        page.locator('.note-download').click()
    assert text.text_content() == dl.value.path().read_text()
    page.locator('.note-preview [value=plan]').uncheck()
    expect(text).not_to_contain_text('Plan A')
    page.evaluate("document.documentElement.style.fontSize='32px'")
    page.set_viewport_size({'width': 320, 'height': 740})
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert not errors, errors
    page.evaluate('localStorage.clear()')
    page.close()
    print('Week 11 trace, retest and Week 12 plan · selection and preview match download.', flush=True)


def check_case_conflict(context):
    a = context.new_page()
    a.goto('/week11.html#s-toy')
    a.locator('#s-task a[href="#notebook"]').press('Enter')
    expect(a.locator('#notebook h3')).to_be_focused()
    a.fill('#w11-notes', 'Tab A')
    b = context.new_page()
    b.goto('/week11.html#s-toy')
    b.fill('#w11-notes', 'Tab B')
    b.click('#w11-save')
    a.bring_to_front()
    a.click('#w11-save')
    expect(a.locator('#w11-status')).to_contain_text('another tab')
    assert a.input_value('#w11-notes') == 'Tab A'
    a.click('a[href="#note-preview"]')
    expect(a.locator('.note-preview pre')).to_contain_text('Tab B')
    expect(a.locator('.note-preview summary')).to_be_focused()
    a.click('#w11-save')
    expect(a.locator('.note-preview pre')).to_contain_text('Tab A')
    a.evaluate('localStorage.clear()')
    a.close()
    b.close()
    print('Week 11 cross-tab diagnosis guard, link and explicit save passed', flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium')
    args = parser.parse_args()
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(LocalFiles, directory=MEDIA.parent)) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            browser = pw.chromium.launch(executable_path=args.chromium)
            context = browser.new_context(base_url=f'http://127.0.0.1:{server.server_port}',
                                          viewport={'width': 390, 'height': 844},
                                          has_touch=True, reduced_motion='reduce')
            check_conflicts(context)
            check_capture(context)
            check(context)
            check_assignments(context)
            check_attachments(context)
            check_case_conflict(context)
            browser.close()
        finally:
            server.shutdown()


if __name__ == '__main__':
    main()
