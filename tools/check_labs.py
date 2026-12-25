"""Exercise the student commands from both ZIP layouts in isolated local repositories.

Requires Bash, Git, CMake and the course Python packages. A small CMake fixture checks
working directories without Geant4. The validator runs against synthetic ROOT histograms.
Use --chromium /path/to/chromium to exercise the planner with Python Playwright too.
"""
import argparse
from functools import partial
from html import unescape
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
import shlex
import subprocess
from tempfile import TemporaryDirectory
from threading import Thread
from zipfile import ZipFile

import numpy as np
import uproot

ROOT = Path(__file__).resolve().parents[1]


def block(page, name):
    html = (ROOT / (page + '.html')).read_text(encoding='utf-8')
    return unescape(re.search(fr'<pre id="{name}">(.*?)</pre>', html, re.S)[1])


def run(folder, *args):
    return subprocess.run(args, cwd=folder, check=True, text=True, stdout=subprocess.PIPE).stdout


def build_and_validate(code):
    # Replace only the temporary source's build recipe. Exercise the actual CMake CLI.
    week2 = code / 'week02'
    (week2 / 'CMakeLists.txt').write_text(
        'cmake_minimum_required(VERSION 3.16)\nproject(DirectoryTest NONE)\n'
        'configure_file(run1.mac run1.mac COPYONLY)\n'
        'add_custom_target(week02 ALL COMMAND ${CMAKE_COMMAND} -E touch week02)\n')
    run(week2, 'bash', '-ec', block('setup', 'c-k2').splitlines()[0])
    for _ in range(2):
        run(code, 'bash', '-ec', block('week02', 'c-build') +
            '\ntest -f ../CMakeLists.txt && test -f week02 && test -f run1.mac')

    build = code / 'week04' / 'build'
    build.mkdir()
    original = block('week11', 'c11-c')
    macro_call, wide = block('week11', 'c11-d').splitlines()
    command, macro, conjunction = shlex.split(macro_call)
    assert (command, conjunction) == ('./week04', '&&')
    assert (build / macro).resolve() == code / 'week11' / 'validate.mac'
    for scan, validator in [(code / 'week04' / 'run_bethe_bloch.mac', original), (build / macro, wide)]:
        files = re.findall(r'^/analysis/setFileName (\S+)', scan.read_text(), re.M)
        assert len(files) == 5
        assert shlex.split(validator)[2:] == [f + '.root' for f in files]
        for file in files:
            with uproot.recreate(build / (file + '.root')) as out:
                out['PrimarydEdx'] = np.histogram([1.8, 2.1, 2.3], bins=50, range=(0., 5.))
        summary = run(build, *shlex.split(validator))
        assert summary.count('path-averaged') == 5 and 'stat only: chi2' in summary


def tag_and_clone(code):
    source = code / 'week10'
    (source / 'proposal.md').write_bytes((code / 'week12' / 'proposal.md').read_bytes())
    run(code, 'git', 'init', '-q')
    run(code, 'git', 'config', 'user.name', 'Lab check')
    run(code, 'git', 'config', 'user.email', 'lab@example.invalid')
    run(code, 'git', 'config', 'commit.gpgSign', 'false')
    run(source, 'bash', '-ec', block('week12', 'c12-b'))
    run(source, 'bash', '-ec', block('week12', 'c12-tag'))
    checkout = code.parent / 'tagged'
    run(code, 'git', '-c', 'advice.detachedHead=false', 'clone', '-q', '--branch', 'v1.0',
        str(code), str(checkout))
    for f in source.rglob('*'):
        if f.is_file():
            assert (checkout / 'week10' / f.relative_to(source)).read_bytes() == f.read_bytes()
    run(checkout, 'git', 'check-ignore', 'week10/data/example.root', 'week10/build/week10')


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check_plan_state(page):
    from playwright.sync_api import expect

    def fields():
        return page.locator('#s-toy .controls input, #s-toy .controls select').evaluate_all(
            'els => Object.fromEntries(els.map(e => [e.id, e.value]))')

    # The compact link follows the changed efficiency control, even with both languages.
    page.locator('#lang-both').click()
    eps = page.locator('#w12-eps')
    eps.press('End')
    eps.press('ArrowLeft')
    nearby = page.locator('#w12-quick')
    assert 'exact interval' in nearby.inner_text() and '精确区间' in nearby.inner_text()
    assert 0 <= nearby.bounding_box()['y'] - eps.bounding_box()['y'] < 70
    assert nearby.get_attribute('href') == '#w12-out'
    expect(page.locator('#w12-plot-summary')).to_contain_text('exact binomial')
    assert page.locator('#w12-tools a').count() == 3
    for target in ['w12-budget', 'w12-exposure', 'w12-defence']:
        page.locator('#w12-tools [href="#' + target + '"]').click()
        assert page.evaluate('document.activeElement.id') == target
    page.locator('#w12m-a').fill('0.5')
    page.locator('#w12-ex-b').click()
    plan = fields()
    assert len(plan) == 23 and plan['w12-eps'] == '99.9'
    page.reload()
    assert fields() == plan and page.locator('#w12-status').get_attribute('data-message') == 'draft'
    page.locator('#w12-save').click()
    assert page.locator('#w12-status').get_attribute('data-message') == 'saved'
    page.locator('#w12-reset').click()
    assert eps.input_value() == '1.3' and page.locator('#w12m-a').input_value() == '1'
    page.locator('#w12-restore').click()
    assert fields() == plan
    with page.expect_download() as event:
        page.locator('#w12-export').click()
    text = event.value.path().read_text(encoding='utf-8')
    for evidence in ['99.9%', '0.5 m²', '10^-1.3', 'exact binomial', '精确二项', 'm⁻²', '0.34 ms', '加权总分', 'A⊥ × ΔΩ']:
        assert evidence in text, (evidence, text)
    page.evaluate('sessionStorage.clear()')
    page.reload()
    assert fields() == plan
    page.evaluate("localStorage.setItem('g4c.w12.plan.v1', '{}')")
    page.reload()
    assert page.locator('#w12-restore').is_disabled()
    assert page.locator('#w12-status').get_attribute('data-message') == 'invalid'
    page.evaluate("Storage.prototype.setItem = () => { throw Error('blocked'); }; void 0")
    page.locator('#w12-save').click()
    assert page.locator('#w12-status').get_attribute('data-message') == 'blocked'
    print('Week 12 feedback, jump links, 23 inputs, export and storage recovery passed.')


def check_sparse_mean(page):
    # Even though 250 trials fit within the time budget, a mean is undefined
    # for a zero-sized accepted sample. Check the visible and exported verdicts.
    page.locator('#lang-both').click()
    page.select_option('#w12-kind', 'mean')
    for key, value in [('eps', '0.1'), ('r', '0.05'), ('prec', '10'), ('sys', '0')]:
        page.locator('#w12-' + key).fill(value)
    out = page.locator('#w12-out')
    en = ['250', '0.25', '77.87%', '21,296', '≥95%', 'Within time budget', 'Precision withheld']
    zh = ['零有效事例的概率', '暂不报告精度', '21,296', '在时间预算内']
    assert all(word in out.inner_text() for word in en + zh), out.inner_text()
    assert not out.locator('.ok').count()
    assert '77.87%' in page.inner_text('#w12-quick')
    page.evaluate("G4C.setLang('en')")
    page.locator('#w12-save').click()
    report = page.evaluate("G4C.load('w12.plan.v1').r11Report")
    for lang, words in [('en', en + ['Chernoff']), ('zh', zh + ['切尔诺夫'])]:
        assert all(word in report[lang] for word in words), report[lang]
    page.evaluate("G4C.setLang('both')")
    with page.expect_download() as event:
        page.locator('#w12-export').click()
    text = event.value.path().read_text(encoding='utf-8')
    assert all(report[lang] in text for lang in ['en', 'zh'])
    page.locator('#w12-prec').fill('1')
    assert out.locator('.ok').count() and 'Count rule met' in out.inner_text()
    page.locator('#w12-reset').click()
    print('Week 12 sparse mean warning, time cost, accepted-count rule and both exports passed.')


def check_workflow(page):
    page.evaluate("G4C.setLang('zh')")
    for w in [1280, 390, 320]:
        page.set_viewport_size({'width': w, 'height': 844})
        page.evaluate("document.fonts.ready")
        svg = page.locator('#diagram-workflow svg:visible')
        assert svg.count() == 1
        text = svg.locator('text:visible').all_text_contents()
        assert all(any(phrase in label for label in text)
                   for phrase in ['一句话', '判据', 'ms/事例', '种子与版本', '不确定度', '层级与 σ', '10 分钟'])
        assert svg.evaluate("""s => {
            const a = s.getBoundingClientRect();
            return [...s.querySelectorAll("text")].filter(t => t.getBoundingClientRect().width).every(t => {
                const b=t.getBoundingClientRect();
                return a.left<=b.left && a.right>=b.right && a.top<=b.top && a.bottom>=b.bottom;
            });
        }"""), w
    print('Chinese capstone workflow passed at desktop and phone sizes.')


def planner(chromium):
    from playwright.sync_api import sync_playwright
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=ROOT)) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=chromium, args=['--disable-webgl'])
        try:
            page = browser.new_page(reduced_motion='reduce', viewport={'width': 390, 'height': 844})
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(f'http://127.0.0.1:{server.server_port}/week12.html#s-toy')
            readout, exposure = page.locator('#w12-out'), page.locator('#w12m-out')
            eps = page.locator('#w12-eps')
            for lang, reason in [('en', 'exact binomial'), ('zh', '精确二项'), ('both', '99.003%')]:
                page.locator('#lang-' + lang).click()
                eps.fill('1.3')
                assert '1,012,308' in readout.inner_text()
                assert readout.locator('.ok:visible').count() > 0
                page.locator('#w12m-a').fill('1')
                assert '22,734' in exposure.inner_text()
                page.locator('#w12m-a').fill('0.5')
                assert '11,367' in exposure.inner_text()
                for i in range(4):
                    eps.press('End' if i == 0 else 'ArrowLeft')
                    assert page.locator('#w12-eps-out').inner_text() == f'{100 - .1*i:.1f}%'
                    assert reason in readout.inner_text() and '99.003%' in readout.inner_text()
                    assert not readout.locator('.ok').count() and 'CPU' not in readout.inner_text()
            eps.press('End')
            page.locator('#w12-kind').select_option('mean')
            assert '1,200' in readout.inner_text() and readout.locator('.ok').count()
            page.locator('#w12-sys').fill('1')
            assert '∞' in readout.inner_text() and not readout.locator('.ok').count()
            page.locator('#w12-sys').fill('0')
            page.locator('#w12-kind').select_option('eff')
            eps.fill('50')
            assert '10,000' in readout.inner_text()
            page.set_viewport_size({'width': 320, 'height': 740})
            page.evaluate("document.documentElement.style.fontSize='32px'")
            eps.fill('1.3')
            assert page.locator('#w12-plot').evaluate(
                "c => parseFloat(c.getContext('2d').font) >= 24 && c.clientHeight >= 352")
            assert page.evaluate("document.documentElement.scrollWidth <= 320")
            page.evaluate("document.documentElement.style.fontSize='16px'")
            page.set_viewport_size({'width': 390, 'height': 844})
            check_sparse_mean(page)
            check_plan_state(page)
            check_workflow(page)
            assert not errors, errors
            print('Planner passed in English, Chinese and bilingual mode with a doubled-text check.')
        finally:
            browser.close()
            server.shutdown()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium', help='Path to a Chromium executable')
    options = parser.parse_args()
    for archives in [['geant4-course'], ['week02', 'week04', 'week10', 'week11', 'week12']]:
        with TemporaryDirectory() as tmp:
            parent = Path(tmp) / 'sources'
            for name in archives:
                with ZipFile(ROOT / 'downloads' / (name + '-code.zip')) as package:
                    package.extractall(parent)
            code = parent / 'geant4-course-code' if len(archives) == 1 else parent
            build_and_validate(code)
            tag_and_clone(code)
            print(', '.join(archives), 'passed CMake reentry, both validator runs and a fresh tagged clone.')
    if options.chromium:
        planner(options.chromium)


if __name__ == '__main__':
    main()
