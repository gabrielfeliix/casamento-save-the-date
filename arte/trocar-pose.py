# Troca uma casa de uma folha por um desenho refeito à parte, no mesmo tamanho e no mesmo chão. uso: python arte/trocar-pose.py corpoele 2 4
import os, sys
import numpy as np
from PIL import Image
B = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'bruto'); nome, casa, total = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
f = Image.open(f'{B}/{nome}.png').convert('RGBA'); orig = f'{B}/{nome}-antes.png'
if not os.path.exists(orig): f.save(orig)
f = Image.open(orig).convert('RGBA'); w = f.width // total; n = Image.open(f'{B}/{nome}-{casa}.png').convert('RGBA')
def caixa(i): a = np.array(i)[..., 3] > 40; ys, xs = np.where(a); return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
def ombro(i, c):  # largura do paletó, que não muda com a pose
    a = np.array(i)[..., 3] > 40; y = int(c[1] + (c[3] - c[1]) * .60); xs = np.where(a[y, c[0]:c[2]])[0]; return xs.max() - xs.min()
p = f.crop((0, 0, w, f.height)); cp, cn = caixa(p), caixa(n); k = (cp[3] - cp[1]) / (cn[3] - cn[1]) * 1.012; n = n.crop(cn); n = n.resize((round(n.width * k), round(n.height * k)), Image.LANCZOS)
print('altura', cp[3] - cp[1], n.height, 'largura', cp[2] - cp[0], n.width)
x = (casa - 1) * w; f.paste((0, 0, 0, 0), (x, 0, x + w, f.height)); f.alpha_composite(n, (x + (w - n.width) // 2, cp[3] - n.height)); f.save(f'{B}/{nome}.png')
