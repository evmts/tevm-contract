#!/usr/bin/env python3
"""Render the videos.

  python3 render.py --out DIR [state product engineering]
  python3 render.py --out DIR --stills     one PNG per caption, no video
  python3 render.py --captions             rewrite captions/*.vtt
"""
import argparse
import importlib
import pathlib
import subprocess

from kit import FPS, H, W

NAMES = ["state", "product", "engineering"]
HERE = pathlib.Path(__file__).parent


def film(name):
    return importlib.import_module(f"scenes_{name}").FILM


def render(name, out):
    f = film(name)
    path = out / f"tevm-contract-{name}.mp4"
    command = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
               "-an", "-vf", "scale=out_color_matrix=bt709:out_range=tv", "-c:v", "libx264", "-threads", "1", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
               "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
               "-metadata", f"title={f.title}", "-movflags", "+faststart", str(path)]
    encoder = subprocess.Popen(command, stdin=subprocess.PIPE)
    last_key, data = None, b""
    for n in range(f.frames):
        t = n / FPS
        # Once a caption's motion has settled, its frames are identical: reuse them.
        if not (last_key and last_key[2] and same_caption(f, t, last_key)):
            image, last_key = f.frame(t)
            data = image.tobytes()
        encoder.stdin.write(data)
    encoder.stdin.close()
    if encoder.wait():
        raise SystemExit(f"ffmpeg failed for {name}")
    print(f"{path} {f.duration:.2f}s {f.frames} frames")


def same_caption(f, t, key):
    index, local, cues = f.locate(t)
    return index == key[0] and max(i for i, cue in enumerate(cues) if local >= cue - 1e-6) == key[1]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("names", nargs="*", default=NAMES)
    parser.add_argument("--out", type=pathlib.Path, default=HERE / "out")
    parser.add_argument("--stills", action="store_true")
    parser.add_argument("--captions", action="store_true")
    a = parser.parse_args()
    if a.captions:
        for name in a.names:
            (HERE / "captions" / f"{name}.vtt").write_text(film(name).vtt())
        return
    a.out.mkdir(parents=True, exist_ok=True)
    for name in a.names:
        if a.stills:
            for i, (_, end, _) in enumerate(film(name).cues):
                film(name).frame(end - 1 / FPS)[0].save(a.out / f"{name}-{i:02}.png")
        else:
            render(name, a.out)


if __name__ == "__main__":
    main()
