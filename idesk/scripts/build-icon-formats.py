from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parents[1]
image=Image.open(root/'build/iDesk-Prism.png').convert('RGBA')
image.save(root/'build/iDesk-Prism.ico',sizes=[(n,n) for n in [16,24,32,48,64,128,256]])
image.save(root/'build/iDesk-Prism.icns',sizes=[(n,n) for n in [16,32,64,128,256,512,1024]])
