"""Stills → opening/art/tour-k.webp (1100 px). Frames → opening/tour-NN.bin (8 WebPs each, 840 px)."""
import glob, io, os, sys
from PIL import Image, ImageCms
REPO = sys.argv[1]
icc = ImageCms.ImageCmsProfile(ImageCms.createProfile('sRGB')).tobytes()
def webp(path, q):
    b = io.BytesIO(); Image.open(path).convert('RGB').save(b, 'WEBP', quality=q, method=6, icc_profile=icc); return b.getvalue()
stills = sorted(glob.glob('stills/*.png')); assert len(stills) == 8, len(stills)
for k, f in enumerate(stills):
    open(f'{REPO}/opening/art/tour-{k}.webp', 'wb').write(webp(f, 84))
frames = sorted(glob.glob('frames/*.png')); assert len(frames) == 127, len(frames)
total = 0
for n in range(0, 127, 8):
    blob = b''.join(webp(f, 78) for f in frames[n:n+8])
    total += len(blob)
    open(f'{REPO}/opening/tour-{n//8+1:02d}.bin', 'wb').write(blob)
print('frames MB', round(total/1e6, 2), 'stills KB', sum(os.path.getsize(f'{REPO}/opening/art/tour-{k}.webp') for k in range(8))//1000)
