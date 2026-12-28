# Mostra folhas lado a lado no fundo do site, para conferir. uso: python arte/ver.py saida.jpg largura colunas arquivo...
import sys
from PIL import Image
saida, w, c, fs = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]
ims = []
for f in fs:
    i = Image.open(f).convert('RGBA'); i = i.resize((w, round(i.height * w / i.width))); ims.append(i)
h = max(i.height for i in ims); r = -(-len(ims) // c)
o = Image.new('RGB', ((w + 10) * min(c, len(ims)), (h + 10) * r), (200, 170, 140))
for n, i in enumerate(ims):
    b = Image.new('RGB', (w, h), (241, 231, 221)); b.paste(i, (0, 0), i); o.paste(b, ((n % c) * (w + 10), (n // c) * (h + 10)))
o.save(saida, quality=88); print(o.size)
