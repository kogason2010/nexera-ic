"""keys/kNNN.png → opening/flight-NN.bin (six WebPs each) and opening/art/tour-k.webp (the eight stops)."""
import io, sys
from PIL import Image, ImageCms
REPO = sys.argv[1]
icc = ImageCms.ImageCmsProfile(ImageCms.createProfile('sRGB')).tobytes()
def webp(path, q):
    b = io.BytesIO(); Image.open(path).convert('RGB').save(b, 'WEBP', quality=q, method=6, icc_profile=icc); return b.getvalue()
steps = [n for n in range(85) if n % 2 == 0 or n < 24 or n > 60]      # RENDERS in flight.js
keys = [f'keys/k{n:03d}.png' for n in steps]
data = [webp(f, 82) for f in keys]
for n in range(0, len(data), 6):
    open(f'{REPO}/opening/flight-{n//6+1:02d}.bin', 'wb').write(b''.join(data[n:n+6]))
for k in range(8):
    open(f'{REPO}/opening/art/tour-{k}.webp', 'wb').write(webp(f'keys/k{k*12:03d}.png', 84))
print('flight MB', round(sum(map(len, data))/1e6, 2))
