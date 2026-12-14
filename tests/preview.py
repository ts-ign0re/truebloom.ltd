"""Run python3 tests/preview.py for a local preview with GitHub Pages-style HTML URLs."""

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys


class PagesPreview(SimpleHTTPRequestHandler):
    def translate_path(self, url):
        path = Path(super().translate_path(url))
        if not path.exists() and not path.suffix and path.with_suffix(".html").is_file():
            return str(path.with_suffix(".html"))
        return str(path)


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8124
    handler = partial(PagesPreview, directory=str(root))
    with ThreadingHTTPServer(("127.0.0.1", port), handler) as server:
        server.serve_forever()
