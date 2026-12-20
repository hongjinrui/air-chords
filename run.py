"""Local-only Air Chords web server. Run from any directory."""

import webbrowser
from argparse import ArgumentParser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Timer

SITE = Path(__file__).resolve().parent / "dist"


class Site(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".wasm": "application/wasm",
        ".mjs": "text/javascript",
        ".js": "text/javascript",
        ".mp3": "audio/mpeg",
    }

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        self.send_header("Permissions-Policy", "camera=(self), microphone=()")
        super().end_headers()

    def list_directory(self, path):
        self.send_error(404)
        return None

    def log_message(self, fmt, *args):
        if args and len(args) > 1 and str(args[1]).startswith(("4", "5")):
            super().log_message(fmt, *args)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument(
        "--port", type=int, default=None, help="Use a fixed port (default 8765, fallback to a free port)"
    )
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()
    if not (SITE / "index.html").exists():
        parser.error("请把 run.py 和 dist 放在同一文件夹。")
    if args.port is not None and not 0 <= args.port <= 65535:
        parser.error("端口范围为 0–65535。")
    handler = partial(Site, directory=str(SITE))
    try:
        server = ThreadingHTTPServer(("127.0.0.1", 8765 if args.port is None else args.port), handler)
    except OSError as e:
        if args.port is not None:
            parser.error(str(e))
        server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    with server:
        url = f"http://127.0.0.1:{server.server_port}/"
        print("Air Chords   " + url, flush=True)
        print("按 Ctrl+C 或关闭窗口停止服务。", flush=True)
        if not args.no_browser:
            Timer(0.35, lambda: webbrowser.open(url)).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
