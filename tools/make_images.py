"""Render art/*.svg to responsive WebP + AVIF files in assets/img/.
(Logo files and favicons come from tools/make_logo.py.)

Requires: rsvg-convert (librsvg) and Pillow with WebP/AVIF support.
Usage: python3 tools/make_images.py

To use licensed photos instead of the illustrations, put a large JPG/PNG at
photos/<name>.jpg (same <name> as below) and run this script again: photos
take priority over the illustrations and get the same file names and sizes.
"""
import io
import os
import subprocess

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, "art")
PHOTOS = os.path.join(ROOT, "photos")
IMG = os.path.join(ROOT, "assets", "img")

# name -> aspect ratio (w, h), optionally with the vertical crop position (0 top, 0.5 middle, 1 bottom)
IMAGES = {
    "office-hero": (1600, 470, 0.62),
    "furnished-office-dubai": (16, 10),
    "office-for-rent-al-barsha": (16, 9),
    "office-for-rent-port-saeed": (16, 9),
    "sheikh-zayed-road-office": (16, 9),
    "furnished-office-jlt": (16, 9),
    "business-bay-office-rental": (16, 9),
}
# Extra crops of an existing photo, for art-directed pictures (a wide crop for computers and a
# tall one for phones). name -> (aspect w, aspect h, focus down, focus across, source photo, mirror).
# Mirroring is only for example photos with no writing in them.
DERIVED = {
    "office-hero-wide": (16, 9, 0.55, 0.5, "office-hero", True),
    "office-hero-tall": (4, 5, 0.5, 0.56, "office-hero", True),
}
WIDTHS = (480, 800, 1200, 1600)


def render_svg(path, width):
    png = subprocess.run(["rsvg-convert", "-w", str(width), path], check=True, capture_output=True).stdout
    return Image.open(io.BytesIO(png)).convert("RGB")


def spec(name):
    """(aspect w, aspect h, focus down, focus across, source file name, mirror) for any image."""
    if name in DERIVED:
        return DERIVED[name]
    v = IMAGES[name]
    return (v[0], v[1], v[2] if len(v) > 2 else 0.5, 0.5, name, False)


def crop_photo(name):
    """The cropped full-size photo for `name`, or None when there is no photo."""
    aw, ah, focus, across, src, mirror = spec(name)
    for ext in (".jpg", ".jpeg", ".png", ".webp"):
        p = os.path.join(PHOTOS, src + ext)
        if os.path.exists(p):
            im = Image.open(p).convert("RGB")
            if mirror:
                im = im.transpose(Image.FLIP_LEFT_RIGHT)
            # crop to the target aspect ratio (`across` from the left, `focus` down)
            tw = im.width
            th = round(tw * ah / aw)
            if th > im.height:
                th = im.height
                tw = round(th * aw / ah)
            left = round((im.width - tw) * across)
            top = round((im.height - th) * focus)
            return im.crop((left, top, left + tw, top + th))
    return None


def widths_for(name):
    """Never enlarge a photo: keep the sizes up to the crop's own width (always at least one)."""
    im = crop_photo(name)
    if im is None:
        return WIDTHS
    fit = tuple(w for w in WIDTHS if w <= im.width)
    return fit or WIDTHS[:1]


def source_image(name, width):
    im = crop_photo(name)
    if im is not None:
        aw, ah = spec(name)[:2]
        return im.resize((width, round(width * ah / aw)), Image.LANCZOS)
    return render_svg(os.path.join(ART, name + ".svg"), width)


def save_variants(name):
    widths = widths_for(name)
    for w in widths:
        im = source_image(name, w)
        im.save(os.path.join(IMG, f"{name}-{w}.webp"), "WEBP", quality=82, method=6)
        im.save(os.path.join(IMG, f"{name}-{w}.avif"), "AVIF", quality=60, speed=4)
    # the plain file name (largest size) for sitemaps, Open Graph and sharing
    big = source_image(name, widths[-1])
    big.save(os.path.join(IMG, f"{name}.webp"), "WEBP", quality=82, method=6)


def main():
    os.makedirs(IMG, exist_ok=True)
    for name in list(IMAGES) + list(DERIVED):
        save_variants(name)
        print("ok", name, widths_for(name))
    total = sum(os.path.getsize(os.path.join(IMG, f)) for f in os.listdir(IMG))
    print(f"assets/img total: {total/1024:.0f} KB")


if __name__ == "__main__":
    main()
