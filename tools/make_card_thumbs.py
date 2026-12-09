"""Select-card web copies: assets/select_cards/<key>_select.png (1024x1536, ~2.6 MB each) ->
assets/select_cards/web/<key>.webp (512x768, ~60 KB). The game loads the web copies; the PNGs stay as the masters.
Run after adding or changing a card:  python3 tools/make_card_thumbs.py"""
import glob, os
from PIL import Image
root = os.path.join(os.path.dirname(__file__), '..', 'assets', 'select_cards')
out = os.path.join(root, 'web'); os.makedirs(out, exist_ok=True)
total = 0
for f in sorted(glob.glob(os.path.join(root, '*_select.png'))) + [os.path.join(root, 'random_card.jpg')]:
    key = os.path.basename(f).replace('_select.png', '').replace('.jpg', '')
    im = Image.open(f).convert('RGB')
    w, h = im.size; tw = 512; th = round(h * tw / w)
    im = im.resize((tw, th), Image.LANCZOS)
    p = os.path.join(out, key + '.webp'); im.save(p, 'WEBP', quality=84, method=6); total += os.path.getsize(p)
    print(f'{key:22s} {w}x{h} -> {tw}x{th} {os.path.getsize(p)//1024} KB')
print('total', total // 1024, 'KB')
