"""Record six-second, 10 fps fallback GIFs from seeded Three.js displays.

Requires FFmpeg, Playwright and its Chromium (or --chromium /path/to/chromium).
Usage: python3 tools/record_events.py --all  (or pass one or more scene names)
The still poster and silent video are rebuilt from each new GIF.
"""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import sync_playwright

from prepare_recordings import MEDIA, prepare

# Keep event indices beside the bilingual recording descriptions in the player.
source = (MEDIA.parent / "assets/course.js").read_text(encoding="utf-8")
SCENES, _ = json.JSONDecoder().raw_decode(source.split("G.eventRecordings = ", 1)[1])

# Give the taller pulse and asymmetry charts a column beside the detector.
STYLE = """
body { margin: 0; overflow: hidden; }
body > .evd { position: fixed; inset: 0 auto auto 0; width: 640px; height: 361px;
              z-index: 1000; border-radius: 0; }
.evd .evd-stage { position: absolute; bottom: 0; width: 100%; height: 289px; }
.evd .evd-ctl, .evd .evd-strip { display: none; }
.evd[data-scene]:not(.evd-fallback) > .evd-stage { max-height: none; }
.evd .evd-glossary { display: none; }
.evd .evd-info { flex-direction: row-reverse; padding: 9px 12px; }
.evd .evd-hud { font-size: 13px; line-height: 1.36; }
body > .evd[data-scene="muography"]:not(.evd-fallback) .evd-stage { height: 289px; min-height: 0; }
/* The event number and three particle endpoints need four full lines. */
[data-scene="w02"] .evd-stage { height: 271px; }
[data-scene="w03"] .evd-info { gap: 6px; }
.evd .hill-readout { gap: 0 18px; }
.evd .hill-readout dl { display: flex; margin: 0; padding: 0; border: none; gap: 18px; }
.evd .hill-readout dl > div { flex-direction: row; gap: 5px; }
.evd .hill-readout :is(span,dd,dt) { font-size: 12px; }
.evd[data-scene="muography"] .evd-info { padding: 8px 12px; gap: 10px; }
[data-scene="w05"] .evd-observation > br + span[lang="en"] {
  display: inline-block; text-wrap: balance;
}
:is([data-scene="w05"],[data-scene="w10"]) .evd-stage { right: 0; width: 410px; height: 100%; }
:is([data-scene="w05"],[data-scene="w10"]) .evd-info {
  display: block; position: absolute; width: 230px; top: 50%; transform: translateY(-50%);
}
.evd-tag { display: inline-block; margin-bottom: 10px; font-size: 12px; }
.evd-hud svg { width: 100%; height: auto; }
"""


class LocalFiles(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def capture(page, url, scene, directory):
    filename, events = SCENES[scene]["page"], SCENES[scene]["events"]
    page.set_default_timeout(60000)
    page.goto(f"{url}/{filename}")
    page.add_style_tag(content=STYLE)
    page.evaluate("""name => {
        G4C.setLang('en');
        window.display = EVD.displays.find(d => d.name === name);
        document.body.replaceChildren(display.el);
        display.resize();
    }""", scene)
    page.locator(".evd-play:enabled, .evd-fallback").first.wait_for(state="attached")
    if not page.evaluate("display.ready"):
        raise RuntimeError(f"{scene} needs Chromium with working WebGL")
    page.evaluate("document.fonts.ready")
    page.wait_for_function("display.canDraw()")
    page.evaluate("display.resize()")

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
        print(scene, index, page.locator(".evd-hud").inner_text().replace("\n", " · "), flush=True)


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
        prepare([gif], directory)
        for output in (Path("stills") / (gif.stem + ".webp"), Path("clips") / (gif.stem + ".mp4")):
            (MEDIA / output.parent).mkdir(exist_ok=True)
            (directory / output).replace(MEDIA / output)
        gif.replace(target)
        print(f"Recorded {target.name} ({target.stat().st_size:,} bytes)", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("scenes", nargs="*", help=", ".join(SCENES))
    parser.add_argument("--all", action="store_true", help="Rebuild all eight displays")
    parser.add_argument("--chromium", help="Path to a local Chromium executable")
    args = parser.parse_args()
    if bool(args.scenes) == args.all or set(args.scenes).difference(SCENES):
        parser.error("pass --all or select from " + ", ".join(SCENES))
    handler = partial(LocalFiles, directory=MEDIA.parent)
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as playwright:
                for scene in (SCENES if args.all else args.scenes):
                    with playwright.chromium.launch(executable_path=args.chromium) as browser:
                        record(browser, f"http://127.0.0.1:{server.server_port}", scene)
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
