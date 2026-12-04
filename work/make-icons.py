from PIL import Image, ImageDraw
import os

SRC = '/home/hatch/workspace/dinka-hymnal-android/app/assets-src/media-generation-dinka-hymnal-icon-0-183dd5e3-c036-4035-b7b5-3620590a5842.webp'
RES = '/home/hatch/workspace/dinka-hymnal-android/app/android/app/src/main/res'
GREEN = (27, 94, 32, 255)  # #1b5e20

master = Image.open(SRC).convert('RGBA')
print('master:', master.size)

def save(img, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path, 'PNG')
    print('wrote', path, img.size)

# 1. Legacy launcher icons (full-bleed artwork)
for d, size in [('mdpi',48),('hdpi',72),('xhdpi',96),('xxhdpi',144),('xxxhdpi',192)]:
    save(master.resize((size,size), Image.LANCZOS), f'{RES}/mipmap-{d}/ic_launcher.png')

# 2. Round icons (circular crop, centered)
for d, size in [('mdpi',48),('hdpi',72),('xhdpi',96),('xxhdpi',144),('xxxhdpi',192)]:
    icon = master.resize((size,size), Image.LANCZOS).copy()
    mask = Image.new('L', (size,size), 0)
    ImageDraw.Draw(mask).ellipse([0,0,size,size], fill=255)
    icon.putalpha(mask)
    save(icon, f'{RES}/mipmap-{d}/ic_launcher_round.png')

# 3. Adaptive icon foreground: 432x432, artwork scaled to 66% safe zone, centered on transparency
fg = Image.new('RGBA', (432,432), (0,0,0,0))
art = master.resize((284,284), Image.LANCZOS)
fg.alpha_composite(art, ((432-284)//2, (432-284)//2))
save(fg, f'{RES}/mipmap-xxxhdpi/ic_launcher_foreground.png')

# 4. Splash screen (portrait, used as launch background): green + centered icon
splash = Image.new('RGBA', (1080,1920), GREEN)
icon512 = master.resize((512,512), Image.LANCZOS)
splash.alpha_composite(icon512, ((1080-512)//2, (1920-512)//2 - 120))
save(splash.convert('RGB'), f'{RES}/drawable/splash.png')

# 5. Web/favicon copy for the www folder + Play store listing asset (512)
save(master.resize((512,512), Image.LANCZOS), '/home/hatch/workspace/dinka-hymnal-android/app/www/icon-512.png')
save(master.resize((192,192), Image.LANCZOS), '/home/hatch/workspace/dinka-hymnal-android/app/www/icon-192.png')

# 6. Adaptive background color -> deep green
open(f'{RES}/values/ic_launcher_background.xml','w').write(
  '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#1B5E20</color>\n</resources>\n')
print('background color set to #1B5E20')
