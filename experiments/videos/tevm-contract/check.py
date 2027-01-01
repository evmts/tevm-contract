#!/usr/bin/env python3
"""Check the sources, and the rendered videos when --out is given.

  python3 check.py                       sources, layout and captions
  python3 check.py --repo CHECKOUT       also compare excerpts and git figures with a checkout
  python3 check.py --out DIR             also probe and sample the MP4s
"""
import argparse
import collections
import json
import pathlib
import subprocess

from PIL import Image, ImageChops, ImageStat

import render
from kit import CAPTION_TOP, FPS, H, W

HERE = pathlib.Path(__file__).parent
load = lambda name: json.loads((HERE / "data" / name).read_text())
results = []


def check(label, ok, detail=""):
    results.append(ok)
    print("ok  " if ok else "FAIL", label, detail)


def run(*command):
    return subprocess.run(command, check=True, capture_output=True, text=True).stdout


def sources():
    reg, git, eng, pro = load("registry.json"), load("repository.json"), load("engineering.json"), load("product.json")
    words = {n: " ".join(c[2] for c in render.film(n).cues) for n in render.NAMES}
    expected = {
        "state": [f"{reg['npm']['monthly']:,} monthly downloads", f"{reg['npm']['dependents']} dependent packages", f"{reg['versions']} npm versions",
                  f"{reg['versions_by_year']['2024']} came out in 2024", f"{git['commits_by_year']['2026']} so far this year", f"{git['commits_by_year']['2025']} in 2025",
                  f"{reg['family_checked']} Tevm packages", f"about {round(reg['alternatives']['viem']['npm']['monthly'] / 1e6)} million", "All 47 passed"],
        "product": [f"decodes to {pro['eventValue'][:-1]}", f"the answer is {pro['before'][:-1]}", f"{pro['after'][:-1]} now"],
        "engineering": [f"{eng['lanes']['functions']} functions, {eng['lanes']['event']} events and {eng['lanes']['error']} errors", eng["selector3"], eng["selector4"],
                        f"about {eng['bench']['construct']['median'] / 1000:.0f} microseconds against {eng['bench']['action']['median'] / 1000:.2f}"],
    }
    for name, phrases in expected.items():
        missing = [p for p in phrases if p not in words[name]]
        check(f"{name}: caption figures match data", not missing, str(missing or len(phrases)))
    check("state: seven direct dependents", len(reg["family_dependents"]) == 7 and "Seven list it" in words["state"])
    check("state: yearly totals add up", sum(reg["versions_by_year"].values()) == reg["versions"] and sum(git["commits_by_year"].values()) == git["commits"])
    check("engineering: 8 read, 5 write, 4 names", (eng["lanes"]["view"], eng["lanes"]["nonpayable"], eng["writeNames"]) == (8, 5, 4))


def layout():
    for name in render.NAMES:
        f, frames, key = render.film(name), 0, None
        for n in range(f.frames):  # Canvas raises Overflow on clipped or oversized text
            if not (key and key[2] and render.same_caption(f, n / FPS, key)):
                key = f.frame(n / FPS)[1]
                frames += 1
        check(f"{name}: no text or box leaves its area", True, f"all {frames} distinct frames drawn")


def captions():
    for name in render.NAMES:
        f = render.film(name)
        check(f"{name}: VTT file is current", (HERE / "captions" / f"{name}.vtt").read_text() == f.vtt())
        contiguous = all(abs(a[1] - b[0]) < 1e-6 for a, b in zip(f.cues, f.cues[1:]))
        check(f"{name}: captions cover the whole film", contiguous and f.cues[0][0] == 0 and abs(f.cues[-1][1] - f.duration) < 1e-6, f"{len(f.cues)} cues")
        rate = max(len(t) / (b - a) for a, b, t in f.cues)
        check(f"{name}: reading speed at most 17 characters/s", rate <= 17, f"{rate:.1f}")
        check(f"{name}: 45 to 90 seconds", 45 <= f.duration <= 90, f"{f.duration:.2f}s")


def repository(root):
    data = load("excerpts.json")
    for name, e in data["excerpts"].items():
        lines = (root / e["file"]).read_text().split("\n")
        check(f"excerpt {name} matches {e['file']}", lines[e["start"] - 1 : e["start"] - 1 + len(e["lines"])] == e["lines"])
    git = lambda *a: run("git", "-C", str(root), *a)
    check("checkout is at the cited commit", git("rev-parse", "HEAD").strip() == data["sha"])
    years = collections.Counter(git("log", "--format=%ad", "--date=format:%Y", data["sha"]).split())
    check("commits by year match git log", dict(years) == load("repository.json")["commits_by_year"], str(dict(sorted(years.items()))))


def movies(out):
    for name in render.NAMES:
        f, path = render.film(name), out / f"tevm-contract-{name}.mp4"
        info = json.loads(run("ffprobe", "-v", "error", "-count_frames", "-show_streams", "-show_format", "-of", "json", str(path)))
        kinds = [s["codec_type"] for s in info["streams"]]
        v = info["streams"][0]
        check(f"{name}.mp4: one video stream, no audio", kinds == ["video"], str(kinds))
        check(f"{name}.mp4: {W}x{H} at {FPS} fps", (v["width"], v["height"], v["avg_frame_rate"]) == (W, H, f"{FPS}/1"), v["codec_name"])
        check(f"{name}.mp4: duration and frames", abs(float(info["format"]["duration"]) - f.duration) < 0.05 and int(v["nb_read_frames"]) == f.frames,
              f"{float(info['format']['duration']):.2f}s {v['nb_read_frames']} frames {int(info['format']['size']) / 1e6:.1f} MB")
        black = subprocess.run(["ffmpeg", "-hide_banner", "-threads", "1", "-i", str(path), "-vf", "blackdetect=d=0.05", "-an", "-f", "null", "-"], capture_output=True, text=True).stderr
        check(f"{name}.mp4: no black intervals", "black_start" not in black)
        worst = 0
        for start, end, _ in f.cues:
            n = round(end * FPS) - 1
            raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-threads", "1", "-ss", f"{(n - 0.5) / FPS:.4f}", "-i", str(path), "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                                 check=True, capture_output=True).stdout
            shown, wanted = Image.frombytes("RGB", (W, H), raw), f.frame(n / FPS)[0]
            for area in ((0, 0, W, CAPTION_TOP), (0, CAPTION_TOP, W, H)):
                diff = ImageStat.Stat(ImageChops.difference(shown.crop(area), wanted.crop(area))).mean
                worst = max(worst, *diff)
        check(f"{name}.mp4: every caption and its picture decode as drawn", worst < 3, f"worst mean difference {worst:.2f} of 255 over {len(f.cues)} frames")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--repo", type=pathlib.Path)
    parser.add_argument("--out", type=pathlib.Path)
    a = parser.parse_args()
    sources()
    layout()
    captions()
    if a.repo:
        repository(a.repo)
    if a.out:
        movies(a.out)
    print(f"{sum(results)}/{len(results)} checks passed")
    raise SystemExit(0 if all(results) else 1)


if __name__ == "__main__":
    main()
