"""Turn a scanned handwritten PDF into a store of reviewable chunks.

    export TRANSCRIBE_COMMAND='my-model --image {image} {prompt}'
    uv run scripts/transcribe.py SOURCE.pdf STORE_DIR [--pages 1-34]
        [--workers 4] [--subject "English physics lecture notes"]

TRANSCRIBE_COMMAND is any program that reads an image and prints its text on
stdout. It runs in the folder of the image, without a shell. A call that gives
no answer in 5 minutes is ended and tried again, three times in all. When a
call fails, the end of its error output is shown.

The folder name of STORE_DIR is the source id. It gets one folder, chunks/,
with two files per chunk:

    p08-c02.png   the scan crop, full page width
    p08-c02.md    front matter (status, source, page, sharpness, agreement,
                  transcriber) and the transcript; a disputed chunk also keeps
                  pass B

A rerun skips every chunk that already has its .md, so a crash costs one chunk.

Each chunk is read twice. Pass A carries the last 600 characters of the
previous chunk as context. Pass B has none. Differing passes mark a chunk
`disputed`; a blurry scan marks it `blurry`, because both passes invent text
there and agree on the invention. Any other chunk is `machine`.
No chunk starts as `checked`: only a reviewer sets that.
"""
# /// script
# dependencies = ["pymupdf", "pillow", "numpy"]
# ///

import argparse
import difflib
import hashlib
import json
import os
import re
import shlex
import signal
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import TextIO

import numpy as np
import pymupdf
from PIL import Image, ImageEnhance, ImageFilter, ImageOps

DPI = 200
MIN_CHUNK_PX = 25
GAP_PX = 45
MERGE_BELOW_PX = 130
MERGE_GAP_PX = 200
PAD_PX = 30
SHARP_MIN = 21
AGREE_MIN = 0.95
CONTEXT_CHARS = 600
READ_TIMEOUT_S = 300
READ_ATTEMPTS = 3
ERROR_LINES = 3
# The Worker compares reviews by the same rule, in src/text.ts.
NOISE = json.loads((Path(__file__).parent.parent / "src/noise.json").read_text())

PROMPT = (
    "Transcribe the handwritten text in the attached image exactly as written "
    "({subject}). Write equations in LaTeX between $ signs. "
    "Keep primes (k' stays k'). A number in parentheses at the right of a group "
    "of equations labels the whole group: wrap the group in "
    "$$\\begin{{aligned}}...\\end{{aligned}}\\tag{{n}}$$ with one tag. Copy words "
    "exactly even if they look odd or unphysical; never substitute a more "
    "plausible phrase. Output only the transcription."
)


def render(page: pymupdf.Page) -> Image.Image:
    pix = page.get_pixmap(dpi=DPI)
    img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
    return ImageEnhance.Contrast(ImageEnhance.Color(img).enhance(2.0)).enhance(1.5)


def ink_rows(img: Image.Image) -> np.ndarray:
    gray = ImageOps.grayscale(img)
    background = gray.filter(ImageFilter.GaussianBlur(50))
    ink = (np.asarray(background, dtype=int) - np.asarray(gray, dtype=int)) > 45
    margin = int(img.width * 0.025)
    ink[:, :margin] = ink[:, -margin:] = False
    ink[:margin] = ink[-margin:] = False
    return ink.sum(axis=1) > 4


def split_rows(rows: np.ndarray) -> list[list[int]]:
    spans, start, gap = [], None, 0
    for y, has_ink in enumerate(rows):
        if has_ink:
            start = y if start is None else start
            gap = 0
        elif start is not None:
            gap += 1
            if gap > GAP_PX:
                spans.append([start, y - gap])
                start = None
    if start is not None:
        spans.append([start, len(rows) - 1])
    return [s for s in spans if s[1] - s[0] > MIN_CHUNK_PX]


def merge_short(spans: list[list[int]]) -> list[list[int]]:
    merged: list[list[int]] = []
    for span in spans:
        close = merged and span[0] - merged[-1][1] < MERGE_GAP_PX
        short = (span[1] - span[0] < MERGE_BELOW_PX) or (
            merged and merged[-1][1] - merged[-1][0] < MERGE_BELOW_PX
        )
        if close and short:
            merged[-1][1] = span[1]
        else:
            merged.append(span)
    return merged


def sharpness(img: Image.Image) -> float:
    gray = np.asarray(ImageOps.grayscale(img), dtype=float)
    mag = np.hypot(
        np.abs(np.diff(gray, axis=1))[:-1], np.abs(np.diff(gray, axis=0))[:, :-1]
    )
    return float(mag[mag > np.percentile(mag, 97)].mean())


def read(image: Path, subject: str, context: str) -> str:
    prompt = PROMPT.format(subject=subject) + (f" Preceding passage, context only, do not repeat it: {context}" if context else "")
    command = [part.format(image=image, prompt=prompt) for part in shlex.split(os.environ["TRANSCRIBE_COMMAND"])]
    for attempt in range(1, READ_ATTEMPTS + 1):
        try:
            return run(command, image.parent, READ_TIMEOUT_S).strip()
        except subprocess.TimeoutExpired:
            print(f"{image.name}: no answer in {READ_TIMEOUT_S} s, attempt {attempt} of {READ_ATTEMPTS}", file=sys.stderr)
            if attempt == READ_ATTEMPTS:
                raise


def run(command: list[str], cwd: Path, timeout: float) -> str:
    # Its own session, so a timeout also ends the processes the program started:
    # one left alive holds stdout open.
    with tempfile.TemporaryFile("w+", errors="replace") as errors, subprocess.Popen(
        command, cwd=cwd, text=True, start_new_session=True,
        stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=errors,
    ) as program:
        try:
            out, _ = program.communicate(timeout=timeout)
        except BaseException:
            os.killpg(program.pid, signal.SIGKILL)
            print_end(errors)
            raise
        if program.returncode:
            print_end(errors)
            raise subprocess.CalledProcessError(program.returncode, command)
    return out


def print_end(errors: TextIO) -> None:
    errors.seek(0)
    print(*errors.read().splitlines()[-ERROR_LINES:], sep="\n", file=sys.stderr)


def normalise(text: str) -> str:
    for noise in NOISE:
        text = text.replace(noise, "")
    return re.sub(r"[\s{}$&]+", "", text)


def agreement(a: str, b: str) -> float:
    return difflib.SequenceMatcher(None, normalise(a), normalise(b), autojunk=False).ratio()


def is_page_number(text: str) -> bool:
    return re.fullmatch(r"[()\[\]\d]{0,6}", normalise(text).replace("\\boxed", "")) is not None


def status(agree: float, sharp: float) -> str:
    if agree < AGREE_MIN:
        return "disputed"
    return "blurry" if sharp < SHARP_MIN else "machine"


def transcriber() -> str:
    """Names the reading: the program, then a hash of its full command and the prompt."""
    command = os.environ["TRANSCRIBE_COMMAND"]
    version = hashlib.sha256(f"{command}\n{PROMPT}".encode()).hexdigest()[:12]
    return f"{Path(shlex.split(command)[0]).name}@{version}"


def write_chunk(path: Path, source: str, page: int, a: str, b: str, sharp: float) -> None:
    agree = agreement(a, b)
    state = status(agree, sharp)
    head = [
        "---",
        f"status: {state}",
        f"source: {source}",
        f"page: {page}",
        f"sharpness: {sharp:.1f}",
        f"agreement: {agree:.2f}",
        f"transcriber: {transcriber()}",
    ]
    if state == "disputed":
        head += ["alt: |", *("  " + line for line in b.splitlines())]
    path.write_text("\n".join(head + ["---", a, ""]))


def do_page(pdf: Path, source: str, subject: str, page: int, out: Path) -> int:
    img = render(pymupdf.open(pdf)[page - 1])
    spans = merge_short(split_rows(ink_rows(img)))
    context, done = "", 0
    for i, (top, bottom) in enumerate(spans, 1):
        name = f"p{page:02d}-c{i:02d}"
        md, png = out / f"{name}.md", out / f"{name}.png"
        if md.exists():
            context = md.read_text().split("---\n", 2)[-1][-CONTEXT_CHARS:]
            continue
        crop = img.crop((0, max(top - PAD_PX, 0), img.width, min(bottom + PAD_PX, img.height)))
        crop.save(png)
        a, b = read(png, subject, context), read(png, subject, "")
        # Pass A can invent text for a lone page number from its context.
        if is_page_number(b):
            png.unlink()
            continue
        context = a[-CONTEXT_CHARS:]
        write_chunk(md, source, page, a, b, sharpness(crop))
        done += 1
    return done


def parse_pages(spec: str, total: int) -> list[int]:
    if not spec:
        return list(range(1, total + 1))
    first, _, last = spec.partition("-")
    return list(range(int(first), int(last or first) + 1))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("pdf", type=Path)
    parser.add_argument("store", type=Path)
    parser.add_argument("--pages", default="")
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("--subject", default="English physics lecture notes")
    args = parser.parse_args()

    out = args.store.resolve() / "chunks"
    out.mkdir(parents=True, exist_ok=True)
    pages = parse_pages(args.pages, len(pymupdf.open(args.pdf)))
    with ThreadPoolExecutor(args.workers) as pool:
        counts = pool.map(lambda p: do_page(args.pdf, args.store.resolve().name, args.subject, p, out), pages)
        print(f"{sum(counts)} chunks written to {out}", file=sys.stderr)


if __name__ == "__main__":
    main()
