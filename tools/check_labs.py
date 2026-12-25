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
