"""Check local lesson links, displayed source code and student downloads from a clean checkout."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit
from zipfile import ZipFile

from zip_code import ROOT, files_of


class Lesson(HTMLParser):
    def __init__(self, page):
        super().__init__()
        self.ids = set()
        self.links = []
        self.snippets = {}
        self.source = None
        self.feed(page.read_text(encoding="utf-8"))
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            self.ids.add(attrs["id"])
        self.links.extend(attrs[key] for key in ("href", "src", "data-poster") if attrs.get(key))
        # The recording controls derive their preview paths from the original GIF.
        gif = attrs.get("data-poster") or (attrs.get("href") if "download" in attrs else None)
        if gif and gif.startswith("media/") and gif.endswith(".gif"):
            stem = Path(gif).stem
            self.links.append(f"media/clips/{stem}.mp4")
            if "data-poster" in attrs:
                self.links.append(f"media/stills/{stem}.webp")
        if tag == "pre" and "data-src" in attrs:
            self.source = attrs["data-src"]
            self.snippets.setdefault(self.source, []).append([])

    def handle_data(self, data):
        if self.source:
            self.snippets[self.source][-1].append(data)

    def handle_endtag(self, tag):
        if tag == "pre":
            self.source = None


def main():
    lessons = {p: Lesson(p) for p in ROOT.glob("*.html")}
    errors = []
    for page, lesson in lessons.items():
        for link in lesson.links:
            url = urlsplit(link)
            if url.scheme or url.netloc:
                continue
            path = (page.parent / unquote(url.path)).resolve() if url.path else page
            if not path.exists() or (url.fragment and path in lessons and unquote(url.fragment) not in lessons[path].ids):
                errors.append(f"{page.name}: broken link {link}")
        for source, copies in lesson.snippets.items():
            path = ROOT / source
            if not path.is_file() or any("".join(copy) != path.read_text(encoding="utf-8").rstrip("\n") for copy in copies):
                errors.append(f"{page.name}: refresh the listing for {source} with tools/fill_code.py")

    code = ROOT / "code"
    combined = {}
    packages = {}
    for directory in sorted(code.iterdir()):
        if directory.is_dir() and (directory.name.startswith("week") or directory.name == "muography"):
            files = {p.relative_to(code).as_posix(): p for p in files_of(directory)}
            packages[directory.name + "-code.zip"] = files
            combined.update({"geant4-course-code/" + name: path for name, path in files.items()})
    packages["geant4-course-code.zip"] = combined
    for name, expected in packages.items():
        path = ROOT / "downloads" / name
        if not path.is_file():
            errors.append(f"Missing download: {name}")
            continue
        with ZipFile(path) as archive:
            if sorted(archive.namelist()) != sorted(expected) or any(
                archive.read(entry) != source.read_bytes() for entry, source in expected.items()
            ):
                errors.append(f"{name}: rebuild with tools/zip_code.py")

    if errors:
        raise SystemExit("\n".join(errors))
    print(f"Checked links and embedded sources on {len(lessons)} pages, and contents of {len(packages)} downloads.")


if __name__ == "__main__":
    main()
