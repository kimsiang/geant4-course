"""Record six-second, 10 fps fallback GIFs from seeded Three.js displays.

Requires FFmpeg, Playwright and its Chromium (or --chromium /path/to/chromium).
Usage: python3 tools/record_events.py muography w01 w05
The still poster and silent video are rebuilt from each new GIF.
"""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import sync_playwright

from prepare_recordings import MEDIA, prepare

# Select an arrival, a batch with both misses and crossings, then two events
# illustrating a single-counter hit and a coincidence. Indices are zero-based.
SCENES = {
    "muography": ("index.html", [2]),
    "w01": ("week01.html", [19]),
    "w05": ("week05.html", [5, 6]),
}

# Keep the live readout and provenance badge in the frame, above the detector.
STYLE = """
.evd { position: fixed; inset: 0 auto auto 0; width: 640px; height: 361px;
       z-index: 1000; border-radius: 0; }
.evd-stage { position: absolute; bottom: 0; width: 100%; height: 292px; }
.evd-ctl { display: none; }
.evd-info { flex-direction: row-reverse; padding: 9px 12px; }
.evd-hud { font-size: 12px; line-height: 1.4; }
[data-scene="muography"] .lbl.hi { translate: 0 14px; }
[data-scene="muography"] .lbl.neu { translate: 0 -7px; }
[data-scene="w01"] .lbl:nth-child(-n+2) { translate: 68px 0; }
[data-scene="w05"] .lbl:nth-child(-n+2) { translate: -50px 0; }
[data-scene="w05"] .evd-stage { right: 0; width: 410px; height: 100%; }
[data-scene="w05"] .evd-info { display: block; position: absolute; width: 235px; top: 42px; text-wrap: balance; }
[data-scene="w05"] .evd-tag { display: inline-block; margin-bottom: 14px; }
[data-scene="w05"] .evd-hud svg { width: 100%; height: auto; }
"""


class LocalFiles(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def capture(page, url, scene, directory):
    filename, events = SCENES[scene]
    page.goto(f"{url}/{filename}")
    page.add_style_tag(content=STYLE)
    page.evaluate("""name => {
        window.display = EVD.displays.find(d => d.name === name);
        document.body.append(display.el);
    }""", scene)
    page.locator(".evd-play:enabled, .evd-fallback").first.wait_for(state="attached")
    if not page.evaluate("display.ready"):
        raise RuntimeError(f"{scene} needs Chromium with working WebGL")
    page.evaluate("document.fonts.ready")

    # Reduced motion pauses the real-time loop. Drive the display's own timeline
    # and retain its cumulative counts up to the selected event.
    frames = 60 // len(events)
    for segment, index in enumerate(events):
        page.evaluate("""index => {
            while (display.evIndex < index) {
                display.applyTime(display.E.dur);
                display.nextEvent();
            }
        }""", index)
        for frame in range(frames):
            page.evaluate("""progress => {
                display.t = display.E.dur * progress;
                display.applyTime(display.t);
                display.updateHud(true);
                display.render();
            }""", min(1, frame / (frames - 8)))
            number = segment * frames + frame
            page.screenshot(path=directory / f"{number:02}.png")


def record(browser, url, scene):
    with TemporaryDirectory(dir=MEDIA) as tmp:
        directory = Path(tmp)
        page = browser.new_page(reduced_motion="reduce", locale="en-US",
                                viewport={"width": 640, "height": 361})
        try:
            capture(page, url, scene, directory)
        finally:
            page.close()
        gif = directory / f"evd-{scene}.gif"
        subprocess.run([
            "ffmpeg", "-loglevel", "error", "-framerate", "10", "-i", directory / "%02d.png",
            "-filter_complex", "split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=none",
            "-loop", "0", gif,
        ], check=True)
        target = MEDIA / gif.name
        gif.replace(target)
        prepare([target])
        print(f"Recorded {target.name} ({target.stat().st_size:,} bytes)", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("scenes", nargs="+", choices=SCENES)
    parser.add_argument("--chromium", help="Path to a local Chromium executable")
    args = parser.parse_args()
    handler = partial(LocalFiles, directory=MEDIA.parent)
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(executable_path=args.chromium)
                for scene in args.scenes:
                    record(browser, f"http://127.0.0.1:{server.server_port}", scene)
                browser.close()
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
