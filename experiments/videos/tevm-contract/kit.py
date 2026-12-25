"""Drawing kit, timeline and caption model shared by the three videos.

Coordinates are in 1280x720 space. Frames are drawn at 2x and halved so that
lines and text have smooth edges.
"""
import math
import re

from PIL import Image, ImageDraw, ImageFont

W, H, S, FPS = 1280, 720, 2, 24
CAPTION_TOP = 616  # content must stay above this line
FONT_ROOT = "/usr/share/fonts/truetype/"
FONTS = {
    "sans": "liberation/LiberationSans-Regular.ttf",
    "bold": "liberation/LiberationSans-Bold.ttf",
    "mono": "jetbrains-mono/JetBrainsMono-Regular.ttf",
    "monob": "jetbrains-mono/JetBrainsMono-Bold.ttf",
}

PAPER, CARD, INK, SOFT, RULE = "#f8f6f0", "#ffffff", "#1b2030", "#5d6472", "#d9d5ca"
READ, WRITE, EVENT = "#2a78d6", "#eb6834", "#1baf7a"  # one meaning in every video
READ_T, WRITE_T, EVENT_T, GREY_T = "#e4eefb", "#fdeae1", "#ddf4ea", "#ecebe6"
CODE_COLOURS = {"key": "#7a3fb0", "str": "#0b6b4b", "num": "#b3470f", "com": "#6b7280", "txt": INK}
KEYWORDS = "const for of if else continue return import new await export".split()
TOKEN = re.compile(r"(?P<com>//.*|/\*.*?\*/)|(?P<str>'[^']*'|\"[^\"]*\")|(?P<num>\b\d[\w_]*\b)|(?P<word>[A-Za-z_$][\w$]*)|(?P<oth>\s+|.)")

_fonts = {}


def font(kind, size):
    key = (kind, size)
    if key not in _fonts:
        _fonts[key] = ImageFont.truetype(FONT_ROOT + FONTS[kind], round(size * S))
    return _fonts[key]


def text_width(text, kind, size):
    return font(kind, size).getlength(text) / S


def ease(x):
    x = min(1.0, max(0.0, x))
    return x * x * (3 - 2 * x)


def rgb(colour):
    return tuple(int(colour[i : i + 2], 16) for i in (1, 3, 5))


def mix(a, b, p):
    a, b = rgb(a), rgb(b)
    return "#%02x%02x%02x" % tuple(round(x + (y - x) * p) for x, y in zip(a, b))


def wrap(text, kind, size, width):
    lines, line = [], ""
    for word in text.split():
        trial = (line + " " + word).strip()
        if line and text_width(trial, kind, size) > width:
            lines.append(line)
            line = word
        else:
            line = trial
    return lines + [line]


def caption_lines(text):
    """One line if it fits, otherwise the most even split into two."""
    lines = wrap(text, "sans", 27, 1120)
    if len(lines) != 2:
        return lines
    words = text.split()
    splits = [(" ".join(words[:i]), " ".join(words[i:])) for i in range(1, len(words))]
    return list(min(splits, key=lambda s: max(text_width(part, "sans", 27) for part in s)))


class Overflow(Exception):
    pass


class Canvas:
    """All drawing goes through here, so bounds are checked on every call."""

    def __init__(self):
        self.image = Image.new("RGB", (W * S, H * S), PAPER)
        self.d = ImageDraw.Draw(self.image)
        self.limit = CAPTION_TOP - 6

    def _bounds(self, x0, y0, x1, y1, what):
        if x0 < 24 or x1 > W - 24 or y0 < 16 or y1 > self.limit:
            raise Overflow(f"{what}: box {x0:.0f},{y0:.0f},{x1:.0f},{y1:.0f} leaves the safe area")

    def text(self, x, y, text, size=22, colour=INK, kind="sans", anchor="l", p=1.0, bg=PAPER, fit=None):
        """Text with its top at y. `fit` is the width it must stay inside."""
        if p <= 0 or not text:
            return
        width = text_width(text, kind, size)
        if fit is not None and width > fit:
            raise Overflow(f"text {text!r} is {width:.0f}px wide, allowed {fit:.0f}px")
        left = {"l": x, "m": x - width / 2, "r": x - width}[anchor]
        self._bounds(left, y, left + width, y + size * 1.25, f"text {text!r}")
        self.d.text((left * S, y * S), text, font=font(kind, size), fill=mix(bg, colour, p))

    def box(self, x, y, w, h, fill=CARD, line=RULE, r=10, p=1.0, bg=PAPER, width=1.5):
        if p <= 0:
            return
        self._bounds(x, y, x + w, y + h, "box")
        self.d.rounded_rectangle(
            (x * S, y * S, (x + w) * S, (y + h) * S), r * S, fill=mix(bg, fill, p),
            outline=mix(bg, line, p) if line else None, width=round(width * S))

    def line(self, x0, y0, x1, y1, colour=RULE, width=2, p=1.0):
        """A straight line drawn progressively from its start."""
        if p <= 0:
            return
        self.d.line((x0 * S, y0 * S, (x0 + (x1 - x0) * p) * S, (y0 + (y1 - y0) * p) * S), fill=colour, width=round(width * S))

    def arrow(self, x0, y0, x1, y1, colour=SOFT, p=1.0, width=2.5):
        if p <= 0:
            return
        x, y = x0 + (x1 - x0) * p, y0 + (y1 - y0) * p
        a = math.atan2(y1 - y0, x1 - x0)
        self.line(x0, y0, x - 8 * math.cos(a), y - 8 * math.sin(a), colour, width)
        points = [(x, y)] + [(x - 12 * math.cos(a + s), y - 12 * math.sin(a + s)) for s in (0.45, -0.45)]
        self.d.polygon([(px * S, py * S) for px, py in points], fill=colour)

    def dot(self, x, y, r, colour, p=1.0):
        if p > 0:
            r *= p
            for radius, fill in ((r + 2, PAPER), (r, colour)):
                self.d.ellipse(((x - radius) * S, (y - radius) * S, (x + radius) * S, (y + radius) * S), fill=fill)

    def bar(self, x, y, w, h, colour, vertical=False):
        """A bar with rounded data end and square baseline end."""
        if w < 1 or h < 1:
            return
        self._bounds(x, y, x + w, y + h, "bar")
        corners = (True, True, False, False) if vertical else (False, True, True, False)
        box = (x * S, y * S, (x + w) * S, (y + h) * S)
        if min(w, h) < 10:  # Pillow cannot round the corners of very small boxes
            self.d.rectangle(box, fill=colour)
        else:
            self.d.rounded_rectangle(box, 4 * S, fill=colour, corners=corners)

    def tick(self, x, y, colour=EVENT, p=1.0):
        if p > 0:
            self.dot(x, y, 12, colour, p)
            if p > 0.6:
                self.d.line([((x + dx) * S, (y + dy) * S) for dx, dy in ((-5, 0), (-1.5, 4), (5, -4))], fill=CARD, width=5)

    def code(self, x, y, lines, size=18, p=1.0, w=None, first=None, label=None, lead=1.55, hot=(), tint=READ_T):
        """Code card. `first` shows line numbers; `hot` line indexes get a tint."""
        if p <= 0:
            return 0
        head = 34 if label else 0
        h = head + 24 + len(lines) * size * lead
        w = w or max(text_width(l, "mono", size) for l in lines) + 48
        self.box(x, y, w, h, p=p)
        if label:
            self.text(x + 18, y + 10, label, 15, SOFT, "monob", p=p, bg=CARD, fit=w - 36)
            self.line(x + 1, y + head, x + w - 1, y + head, mix(PAPER, RULE, p), 1.5)
        for i, line in enumerate(lines):
            top = y + head + 12 + i * size * lead
            left = x + 18
            back = CARD
            if i in hot:
                back = tint
                self.d.rectangle(((x + 4) * S, (top - 3) * S, (x + w - 4) * S, (top + size * lead - 5) * S), fill=mix(CARD, tint, p))
            if first is not None:
                self.text(left + 28, top + 1, str(first + i), size - 3, "#6b7280", "mono", "r", p, back)
                left += 44
            if left + text_width(line, "mono", size) > x + w - 10:
                raise Overflow(f"code line {line!r} is wider than its card")
            for m in TOKEN.finditer(line):
                token = m.group()
                kind = m.lastgroup
                kind = "key" if kind == "word" and token in KEYWORDS else kind if kind in ("com", "str", "num") else "txt"
                if token.strip():
                    self.text(left, top, token, size, CODE_COLOURS[kind], "mono", p=p, bg=back)
                left += text_width(token, "mono", size)
        return h

    def chip(self, x, y, label, colour, tint, p=1.0, size=18, w=None, kind="mono", h=36):
        w = w or text_width(label, kind, size) + 30
        self.box(x, y, w, h, tint, colour, 8, p)
        self.text(x + w / 2, y + (h - size * 1.2) / 2, label, size, INK, kind, "m", p, tint, fit=w - 8)
        return w


class Clock:
    """Reveal times for one scene; caption starts are the cue points."""

    def __init__(self, t, cues):
        self.t, self.cues, self.moves = t, cues, []

    def at(self, cue, delay=0.0, span=0.5):
        start = self.cues[cue] + delay
        self.moves.append((start, start + span))
        return ease((self.t - start) / span)

    def settled(self, until):
        """True if nothing moves between now and `until`."""
        return all(end <= self.t or start >= until for start, end in self.moves)


class Scene:
    def __init__(self, title, draw, captions, source=""):
        self.title, self.draw, self.captions, self.source = title, draw, captions, source


def reading_time(text):
    """Seconds, on whole frames: under 17 characters a second."""
    return math.ceil(max(3.0, len(text) / 17 + 0.35) * FPS) / FPS


class Film:
    def __init__(self, name, title, scenes):
        self.name, self.title, self.scenes = name, title, scenes
        self.cues, self.spans, start = [], [], 0.0
        for index, scene in enumerate(scenes):
            begin, local = start, []
            for text in scene.captions:
                length = reading_time(text)
                local.append(start - begin)
                self.cues.append((start, start + length, text))
                start += length
            self.spans.append((begin, start, local))
        self.duration = start
        self.frames = round(start * FPS)

    def locate(self, t):
        for index, (begin, end, local) in enumerate(self.spans):
            if t < end - 1e-6:
                return index, t - begin, local
        begin, end, local = self.spans[-1]
        return len(self.spans) - 1, end - begin, local

    def frame(self, t):
        """Returns (image, key). Equal keys mean identical frames."""
        index, local_t, cues = self.locate(t)
        scene = self.scenes[index]
        clock = Clock(local_t, cues)
        c = Canvas()
        c.text(56, 34, scene.title, 34, INK, "bold", fit=1040)
        c.line(56, 84, 56 + 60, 84, READ, 4)
        c.line(56 + 64, 84, 56 + 124, 84, WRITE, 4)
        c.line(56 + 128, 84, 56 + 188, 84, EVENT, 4)
        scene.draw(c, clock)
        if scene.source:
            c.text(56, 586, scene.source, 15, SOFT, fit=1168)
        for i in range(len(self.scenes)):
            c.d.rectangle(((1224 - (len(self.scenes) - i) * 18) * S, 50 * S, (1236 - (len(self.scenes) - i) * 18) * S, 54 * S), fill=INK if i <= index else RULE)
        caption = max(i for i, cue in enumerate(cues) if local_t >= cue - 1e-6)
        until = cues[caption + 1] if caption + 1 < len(cues) else math.inf
        self.caption(c, scene.captions[caption])
        return c.image.reduce(S), (index, caption, clock.settled(until))

    @staticmethod
    def caption(c, text):
        c.limit = H
        c.d.rectangle((0, CAPTION_TOP * S, W * S, H * S), fill=INK)
        lines = caption_lines(text)
        if len(lines) > 2:
            raise Overflow(f"caption needs {len(lines)} lines: {text!r}")
        top = CAPTION_TOP + (H - CAPTION_TOP - len(lines) * 36) / 2
        for i, line in enumerate(lines):
            c.text(W / 2, top + i * 36 + 2, line, 27, "#ffffff", "sans", "m", bg=INK)

    def vtt(self):
        def stamp(s):
            ms = round(s * 1000)
            return f"{ms // 3600000:02}:{ms // 60000 % 60:02}:{ms // 1000 % 60:02}.{ms % 1000:03}"

        parts = ["WEBVTT", ""]
        for i, (a, b, text) in enumerate(self.cues, 1):
            parts += [str(i), f"{stamp(a)} --> {stamp(b)}", *caption_lines(text), ""]
        return "\n".join(parts)
