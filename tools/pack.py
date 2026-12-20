"""Build the optional single-file player and a local distribution, with no dependencies."""

import json
import re
from argparse import ArgumentParser
from base64 import b64encode
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "dist"


def encode(data):
    return b64encode(data).decode("ascii")


def player():
    # The web build remains buildless. A local file cannot reliably use ES module
    # fetches, so this copy maps the same source modules to in-document data URLs.
    files = {}
    modules = {}
    for path in sorted(SITE.rglob("*")):
        if not path.is_file():
            continue
        name = path.relative_to(SITE).as_posix()
        if path.parent == SITE and path.suffix == ".js":
            js = re.sub(
                r"""(from\s*|import\s*)['"]\./([\w-]+\.js)['"]""", r"\1'ac/\2'", path.read_text("utf-8")
            )
            modules["ac/" + name] = "data:text/javascript;base64," + encode(js.encode())
        elif name not in ("index.html", "style.css", ".nojekyll"):
            files[name] = encode(path.read_bytes())
    site = (SITE / "index.html").read_text("utf-8")
    css = (SITE / "style.css").read_text("utf-8")
    site, styles = re.subn(
        r'<link\s+rel="stylesheet"\s+href="\./style\.css"\s*/?>',
        lambda _: "<style>" + css + "</style>",
        site,
    )
    if styles != 1:
        raise ValueError("Missing stylesheet entry point")
    site = site.replace('href="./index.html"', 'href="#"')
    site = re.sub("<!-- file-only -->.*?<!-- /file-only -->", "", site, flags=re.S)
    boot = "<script>globalThis.AIR_FILES=" + json.dumps(files, separators=(",", ":")) + "</script>"
    boot += (
        '<script type="importmap">'
        + json.dumps({"imports": modules}, separators=(",", ":"))
        + "</script>"
    )
    boot += '<script type="module">import "ac/app.js";</script>'
    before = r'<script\s+type="module"\s+src="\./app\.js"\s*>\s*</script>'
    site, entries = re.subn(before, lambda _: boot, site)
    if entries != 1 or "ac/app.js" not in modules:
        raise ValueError("Missing module entry point")
    return site


def build(destination, bundle):
    destination.parent.mkdir(exist_ok=True, parents=True)
    if destination.suffix.lower() != ".html":
        raise ValueError("The single-file output must have an .html extension")
    if bundle and (bundle.suffix.lower() != ".zip" or bundle.resolve().is_relative_to(SITE)):
        raise ValueError("Use a .zip filename outside dist/")
    if destination.resolve().is_relative_to(SITE):
        raise ValueError("Place the standalone player outside dist/")
    destination.write_text(player(), encoding="utf-8", newline="\n")
    print(destination, destination.stat().st_size)
    if bundle:
        bundle.parent.mkdir(exist_ok=True, parents=True)
        with ZipFile(bundle, "w", compression=ZIP_DEFLATED, compresslevel=6) as archive:
            archive.write(destination, "Air-Chords.html")
            for name in [
                "dist",
                "docs",
                "skills",
                "tools",
                "test",
                "README.md",
                "run.py",
                "启动空气吉他.cmd",
                "package.json",
                "LICENSE",
                "AGENTS.md",
            ]:
                path = ROOT / name
                for f in sorted(path.rglob("*")) if path.is_dir() else [path]:
                    if (
                        f.is_file()
                        and f.resolve() != bundle.resolve()
                        and "__pycache__" not in f.parts
                        and f.suffix not in [".pyc", ".log"]
                    ):
                        archive.write(f, f.relative_to(ROOT))
        print(bundle, bundle.stat().st_size)


if __name__ == "__main__":
    cli = ArgumentParser()
    cli.add_argument("--output", type=Path, default=ROOT / "Air-Chords.html")
    cli.add_argument("--zip", type=Path)
    args = cli.parse_args()
    build(args.output, args.zip)
