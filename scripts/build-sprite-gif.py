from __future__ import annotations

import argparse
from pathlib import Path

from PIL import Image


parser = argparse.ArgumentParser(description="Split an equally spaced sprite sheet into an animated GIF.")
parser.add_argument("input", type=Path)
parser.add_argument("output", type=Path)
parser.add_argument("--columns", type=int, default=4)
parser.add_argument("--rows", type=int, default=4)
parser.add_argument("--duration", type=int, default=70, help="Frame duration in milliseconds.")
args = parser.parse_args()

sheet = Image.open(args.input).convert("RGBA")
cell_width = round(sheet.width / args.columns)
cell_height = round(sheet.height / args.rows)
frames: list[Image.Image] = []

for row in range(args.rows):
    for column in range(args.columns):
        left = round(column * sheet.width / args.columns)
        top = round(row * sheet.height / args.rows)
        right = round((column + 1) * sheet.width / args.columns)
        bottom = round((row + 1) * sheet.height / args.rows)
        frame = sheet.crop((left, top, right, bottom))

        canvas = Image.new("RGBA", (cell_width, cell_height), (0, 0, 0, 0))
        canvas.alpha_composite(
            frame,
            (
                (cell_width - frame.width) // 2,
                (cell_height - frame.height) // 2,
            ),
        )
        frames.append(canvas)

args.output.parent.mkdir(parents=True, exist_ok=True)
frames[0].save(
    args.output,
    save_all=True,
    append_images=frames[1:],
    duration=args.duration,
    loop=0,
    disposal=2,
    optimize=False,
)
gif = Image.open(args.output)
print(
    f"Wrote {args.output} "
    f"({gif.n_frames} frames, {gif.width}x{gif.height}, "
    f"{gif.info.get('duration')}ms each, transparency={gif.info.get('transparency')})"
)
