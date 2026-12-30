"""keys/kNNN.png and wide/kNNN.png → opening/flight-NN.bin and opening/art/tour-k.webp (the eight stops).
Each .bin holds six steps, and each step is two WebPs: the 5:4 frame, then its surroundings."""
import io, os, sys
from PIL import Image, ImageCms
REPO, DRAFT = sys.argv[1], '--draft' in sys.argv      # --draft leaves holes for renders that are not done
icc = ImageCms.ImageCmsProfile(ImageCms.createProfile('sRGB')).tobytes()
HOLE = b'RIFF\x04\x00\x00\x00WEBP'
def webp(path, q):
    if DRAFT and not os.path.exists(path): return HOLE
    b = io.BytesIO(); Image.open(path).convert('RGB').save(b, 'WEBP', quality=q, method=2 if DRAFT else 6, icc_profile=icc); return b.getvalue()
steps = [n for n in range(85) if n % 2 == 0 or n < 24 or n > 60]      # RENDERS in flight.js
data = [webp(f'keys/k{n:03d}.png', 82) + webp(f'wide/k{n:03d}.png', 76) for n in steps]
for n in range(0, len(data), 6):
    open(f'{REPO}/opening/flight-{n//6+1:02d}.bin', 'wb').write(b''.join(data[n:n+6]))
if not DRAFT:
    for k in range(8): open(f'{REPO}/opening/art/tour-{k}.webp', 'wb').write(webp(f'keys/k{k*12:03d}.png', 84))
print('flight MB', round(sum(map(len, data))/1e6, 2))
