"""Prepare the site's web fonts: static weights with Windows hinting.

Why: the Google/Fontsource WOFF2 files for most families carry no hinting
instructions. Windows (ClearType/DirectWrite) then smooths every size
vertically, so text looks soft or blurry on ordinary 100% scaled screens.
ttfautohint adds hinting that snaps stems and the x-height to the pixel grid.

Usage:
    npm install @fontsource/montserrat @fontsource/open-sans      (anywhere)
    pip install --break-system-packages ttfautohint-py fonttools brotli
    python3 tools/make_fonts.py /path/to/node_modules

Writes assets/fonts/<family>-<weight>.woff2 for the weights in FONTS.
Fonts that already have hinting (Open Sans) are copied as they are.
"""
import io
import sys
from pathlib import Path

from fontTools.ttLib import TTFont
import ttfautohint

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "fonts"

# family slug in Fontsource -> weights to build
FONTS = {
    "montserrat": [600, 700],          # headings, buttons, card titles (matches the logo lettering)
    "open-sans": [400, 600, 700],      # text, navigation, labels
}


def instructed_glyphs(font):
    glyf = font["glyf"]
    count = 0
    for name in font.getGlyphOrder():
        glyph = glyf[name]
        program = getattr(glyph, "program", None)
        if program is not None and len(program.getBytecode()) > 0:
            count += 1
    return count


def hint(src: Path, dst: Path):
    font = TTFont(src)
    if instructed_glyphs(font) > 0:
        font.flavor = "woff2"
        font.save(dst)
        return "already hinted"
    font.flavor = None
    raw = io.BytesIO()
    font.save(raw)
    hinted = ttfautohint.ttfautohint(
        in_buffer=raw.getvalue(),
        windows_compatibility=True,   # keep hinted glyphs inside usWin metrics (no clipping)
        hinting_range_min=8,
        hinting_range_max=50,
        hinting_limit=200,
        increase_x_height=14,
        default_script="latn",
        no_info=True,
    )
    out = TTFont(io.BytesIO(hinted))
    out.flavor = "woff2"
    out.save(dst)
    return f"hinted {instructed_glyphs(out)} glyphs"


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    modules = Path(sys.argv[1])
    OUT.mkdir(parents=True, exist_ok=True)
    for family, weights in FONTS.items():
        for weight in weights:
            src = modules / "@fontsource" / family / "files" / f"{family}-latin-{weight}-normal.woff2"
            dst = OUT / f"{family}-{weight}.woff2"
            note = hint(src, dst)
            print(f"{dst.relative_to(ROOT)}  {dst.stat().st_size // 1024} KB  {note}")


if __name__ == "__main__":
    main()
