"""Download the media files the library still references from the public web."""

from __future__ import annotations

import pathlib
import urllib.request

OUT = pathlib.Path(r"D:\IETM\backend\uploads")
OUT.mkdir(parents=True, exist_ok=True)

# First URL that responds is saved under the library filename.
JOBS: list[tuple[str, list[str]]] = [
    (
        "big-buck-bunny.mp4",
        [
            "https://uploads.video-commander.com/sample/BigBuckBunny.mp4",
            "https://test-videos.co.uk/vids/bigbuckbunny/mp4/h264/720/Big_Buck_Bunny_720_10s_5MB.mp4",
        ],
    ),
    (
        "startup-demo.mp4",
        [
            "https://uploads.video-commander.com/sample/ForBiggerBlazes.mp4",
            "https://web.archive.org/web/2020id_/http://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
        ],
    ),
    (
        "maintenance-demo.mp4",
        [
            "https://uploads.video-commander.com/sample/ForBiggerEscapes.mp4",
            "https://web.archive.org/web/2020id_/http://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
        ],
    ),
]


def fetch(url: str, dest: pathlib.Path) -> int:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=120) as response:
        kind = response.headers.get("content-type", "")
        if "text/html" in kind and not url.endswith(".mp4"):
            raise RuntimeError(f"html response {kind}")
        dest.write_bytes(response.read())
    return dest.stat().st_size


def main() -> None:
    for name, urls in JOBS:
        dest = OUT / name
        saved = False
        for url in urls:
            print(f"GET {name} {url}", flush=True)
            try:
                size = fetch(url, dest)
            except Exception as exc:
                print(f"FAIL {type(exc).__name__} {exc}", flush=True)
                if dest.exists():
                    dest.unlink()
                continue
            head = dest.read_bytes()[:16]
            if size < 10000 or not (head[4:8] == b"ftyp" or head.startswith(b"\x00\x00\x00")):
                print(f"FAIL not-mp4 size={size} head={head[:12]!r}", flush=True)
                dest.unlink()
                continue
            print(f"OK {name} {size}", flush=True)
            saved = True
            break
        if not saved:
            raise SystemExit(f"no source for {name}")


if __name__ == "__main__":
    main()
