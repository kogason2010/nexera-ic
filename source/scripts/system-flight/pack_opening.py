"""op_near/kNN.png and op_wide/kNN.png → opening/opening-NN.bin: five views to a file, two WebPs to a view."""
import io, os, sys
from PIL import Image, ImageCms
REPO, DRAFT = sys.argv[1], '--draft' in sys.argv
icc = ImageCms.ImageCmsProfile(ImageCms.createProfile('sRGB')).tobytes()
def webp(path, q):
    if DRAFT and not os.path.exists(path): return b'RIFF\x04\x00\x00\x00WEBP'
    b = io.BytesIO(); Image.open(path).convert('RGB').save(b, 'WEBP', quality=q, method=2 if DRAFT else 6, icc_profile=icc); return b.getvalue()
data = [webp(f'op_near/k{n:02d}.png', 84) + webp(f'op_wide/k{n:02d}.png', 78) for n in range(13)]
for n in range(0, 13, 5): open(f'{REPO}/opening/opening-{n//5+1:02d}.bin', 'wb').write(b''.join(data[n:n+5]))
print('opening MB', round(sum(map(len, data))/1e6, 2))
