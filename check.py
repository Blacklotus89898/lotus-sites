"""Check both sites before publishing: links, private details, inline scripts, outside requests."""
import pathlib
import re
import sys
from html.parser import HTMLParser

ROOT = pathlib.Path(__file__).parent / "sites"
PRIVATE = re.compile(
    r"192\.168\.|\b10\.\d+\.\d+\.\d+|\.lab\.home|:300\d\d|chat\.blacklotus|mail\.mcgill"
    r"|\(?\b\d{3}\)?[ .-]\d{3}[ .-]\d{4}\b|lorem|TODO", re.I)
problems = []


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids, self.links, self.tags, self.no_alt, self.inline = set(), [], [], 0, 0
        self.inline_script = 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self.tags.append(tag)
        self.inline_script += tag == "script" and not a.get("src")
        self.inline += "style" in a or any(k.startswith("on") for k in a)
        self.no_alt += tag == "img" and not a.get("alt")
        if "id" in a:
            self.ids.add(a["id"])
        for k in ("href", "src"):
            if k in a:
                self.links.append((tag, a[k]))


for site in ("home", "portfolio"):
    folder = ROOT / site
    for name in ("index.html", "404.html", "_headers", "style.css", "icon.svg"):
        if not (folder / name).is_file():
            problems.append("%s: no %s" % (site, name))
    for f in folder.rglob("*"):
        if f.suffix in (".html", ".css", ".svg", ".txt", ".js") or f.name.startswith("_"):
            for m in PRIVATE.finditer(f.read_text("utf8")):
                problems.append("%s: private or unfinished text: %s" % (f.relative_to(ROOT), m.group()))
    for f in folder.glob("*.js"):
        if re.search(r"fetch\(|XMLHttpRequest|WebSocket|sendBeacon|localStorage|document\.cookie", f.read_text("utf8")):
            problems.append("%s: script makes requests or stores data" % f.relative_to(ROOT))
    for f in folder.glob("*.html"):
        p = Page()
        p.feed(f.read_text("utf8"))
        where = "%s/%s" % (site, f.name)
        if p.inline or p.inline_script or "style" in p.tags:
            problems.append(where + ": inline style or script (the CSP blocks it)")
        if "script" in p.tags and "script-src 'self'" not in (folder / "_headers").read_text("utf8"):
            problems.append(where + ": script, but the CSP has no script-src 'self'")
        if p.no_alt:
            problems.append(where + ": image without a description")
        if p.tags.count("h1") != 1:
            problems.append(where + ": needs exactly one h1")
        for tag, url in p.links:
            if url.startswith("#"):
                ok = url[1:] in p.ids
            elif url.startswith(("https://", "mailto:")):
                ok = tag == "a" or (tag == "link" and "blacklotus89898.ca" in url)
            else:
                ok = url == "/" or (folder / url.lstrip("/")).is_file()
            if not ok:
                problems.append("%s: bad link %s" % (where, url))

print("\n".join(problems) or "all checks passed")
sys.exit(bool(problems))
