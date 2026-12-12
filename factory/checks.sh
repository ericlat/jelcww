#!/usr/bin/env bash
# The repo's checks. Exit 0 only when the branch is fit to review.
#
# The gate runs this script from the main checkout with the job's worktree as
# the working directory. Keep it fast, deterministic and non-interactive: no
# watch modes, no prompts, nothing that rewrites files.
#
# The site is static files with no build step, so these checks parse the source,
# verify its references and run the contact API's tests. They need only node, git
# and python3: the tests don't load the API's npm dependency.
set -euo pipefail

git ls-files -co --exclude-standard -- '*.js' | while IFS= read -r f; do
  [ -f "$f" ] || continue  # deleted but not committed yet
  echo "node --check $f"
  node --check "$f"
done

node --test "api/test/*.test.js"

python3 -I -X utf8 - <<'PY'
import json
import re
import subprocess
import sys
from html.parser import HTMLParser
from pathlib import Path, PurePosixPath
from posixpath import normpath
from urllib.parse import unquote, urlsplit

out = subprocess.run(["git", "ls-files", "-co", "--exclude-standard", "-z"],
                     capture_output=True, text=True, check=True).stdout
# Git's spelling, not the disk's: Windows ignores case in paths, Azure doesn't.
FILES = {f for f in out.split("\0") if f and Path(f).exists()}
errors = []


def check_ref(source, ref):
    url = urlsplit(ref.strip())
    if url.scheme or url.netloc or not url.path:
        return  # external, data: or same-page
    path = unquote(url.path)
    if path.startswith("/api/"):
        return  # an Azure Function, not a file
    base = "" if path.startswith("/") else str(PurePosixPath(source).parent)
    target = normpath(f"{base}/{path}").lstrip("/")
    if path.endswith("/"):
        target = normpath(f"{target}/index.html").lstrip("/")
    if target in FILES:
        return
    near = [f for f in FILES if f.lower() == target.lower()]
    errors.append(f"{source}: {ref} " + (f"has the wrong case, the file is {near[0]}" if near else "doesn't exist"))


class Page(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.source, self.ids, self.wants, self.json_ld = source, [], [], None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            self.ids.append(a["id"])
        if tag == "img" and "alt" not in a:
            errors.append(f"{self.source}:{self.getpos()[0]}: <img> has no alt")
        for name in ("src", "href"):
            if a.get(name):
                check_ref(self.source, a[name])
        if (a.get("href") or "").startswith("#") and len(a["href"]) > 1:
            self.wants.append(("href", a["href"][1:]))
        if tag == "label" and a.get("for"):
            self.wants.append(("for", a["for"]))
        for name in ("aria-controls", "aria-labelledby", "aria-describedby"):
            self.wants += [(name, i) for i in (a.get(name) or "").split()]
        if tag == "script" and a.get("type") == "application/ld+json":
            self.json_ld = ""

    def handle_data(self, data):
        if self.json_ld is not None:
            self.json_ld += data

    def handle_endtag(self, tag):
        if tag == "script" and self.json_ld is not None:
            try:
                json.loads(self.json_ld)
            except ValueError as e:
                errors.append(f"{self.source}: invalid JSON-LD: {e}")
            self.json_ld = None


site = [f for f in sorted(FILES) if not f.startswith(("factory/", ".claude/", ".vscode/"))]
pages = [f for f in site if f.endswith(".html")]
if "index.html" not in pages:
    errors.append("index.html is missing")
for f in pages:
    page = Page(f)
    page.feed(Path(f).read_text())
    page.close()
    errors += [f"{f}: duplicate id {i!r}" for i in sorted({i for i in page.ids if page.ids.count(i) > 1})]
    errors += [f"{f}: {attr} points at missing id {i!r}" for attr, i in page.wants if i not in page.ids]
for f in (f for f in site if f.endswith(".css")):
    css = re.sub(r"/\*.*?\*/", "", Path(f).read_text(), flags=re.S)
    if css.count("{") != css.count("}"):
        errors.append(f"{f}: unbalanced braces")
    for ref in re.findall(r"url\(\s*['\"]?([^'\")]+)", css):
        check_ref(f, ref)
for f in (f for f in site if f.endswith(".json")):
    try:
        json.loads(Path(f).read_text())
    except ValueError as e:
        errors.append(f"{f}: invalid JSON: {e}")

for e in errors:
    print(e, file=sys.stderr)
if errors:
    sys.exit(1)
print(f"site files OK ({len(site)} files)")
PY
