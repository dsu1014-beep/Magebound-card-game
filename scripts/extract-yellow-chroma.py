from __future__ import annotations

import argparse
from pathlib import Path

from PIL import Image


def extract_blue_effect(source: Image.Image) -> Image.Image:
    """Recover a blue/cyan effect composited over a pure yellow background."""
    rgb = source.convert("RGB")
    result = Image.new("RGBA", rgb.size)
    output: list[tuple[int, int, int, int]] = []

    pixels = rgb.load()
    for y in range(rgb.height):
        for x in range(rgb.width):
            red, green, blue = pixels[x, y]
            alpha = min(1.0, max(0.0, (blue - 24) / 211.0))
            if alpha <= 0.01:
                output.append((0, 0, 0, 0))
                continue

            background = 1.0 - alpha
            recovered_red = max(0.0, min(1.0, (red / 255.0 - background) / alpha))
            recovered_green = max(0.0, min(1.0, (green / 255.0 - background) / alpha))
            recovered_blue = max(0.0, min(1.0, (blue / 255.0) / alpha))
            output.append(
                (
                    round(recovered_red * 255),
                    round(recovered_green * 255),
                    round(recovered_blue * 255),
                    round(alpha * 255),
                )
            )

    result.putdata(output)
    return result


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Extract blue/cyan spell art from a pure yellow chroma background."
    )
    parser.add_argument("input", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()

    args.output.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(args.input) as source:
        extract_blue_effect(source).save(args.output)
    print(f"Wrote {args.output}")


if __name__ == "__main__":
    main()
