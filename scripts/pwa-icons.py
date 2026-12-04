"""Icons for the web app (docs/app/icons) from the YHM 2027 app icon."""
import pathlib
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parent.parent
src = Image.open(ROOT / 'brand/app-icon.png').convert('RGBA')
out = ROOT / 'docs/app/icons'; out.mkdir(parents=True, exist_ok=True)
INK = (18, 21, 18, 255)
def flat(img, size):
    bg = Image.new('RGBA', img.size, INK); bg.alpha_composite(img); return bg.convert('RGB').resize((size, size), Image.LANCZOS)
flat(src, 180).save(out / 'apple-touch-icon.png')   # iOS adds its own rounded corners
flat(src, 192).save(out / 'icon-192.png')
flat(src, 512).save(out / 'icon-512.png')
m = Image.new('RGBA', (1024, 1024), INK); m.alpha_composite(src.resize((800, 800), Image.LANCZOS), (112, 112))
m.convert('RGB').resize((512, 512), Image.LANCZOS).save(out / 'icon-maskable-512.png')
print('icons written to', out)
