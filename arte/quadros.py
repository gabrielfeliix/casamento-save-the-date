# Recorta as folhas de animação em quadros, assenta todos no mesmo chão e grava uma tira por animação.
# uso: python arte/quadros.py <config.json> <pasta das folhas> <pasta de saída> <quadros.json> [nomes...]
import sys, os, json
import cv2, numpy as np
from PIL import Image
conf = json.load(open(sys.argv[1], encoding='utf8')); origem, saida, indice = sys.argv[2:5]; so = sys.argv[5:]
os.makedirs(saida, exist_ok=True)
medidas = json.load(open(indice, encoding='utf8')) if os.path.exists(indice) else {}

def separar(img, col, lin):
    """Cada desenho inteiro, mesmo quando um pincel passa da casa: a peça vai para a casa onde está o seu centro."""
    a = (img[..., 3] > 28).astype(np.uint8); h, w = a.shape
    n, rot, est, cen = cv2.connectedComponentsWithStats(a, connectivity=8)
    casas = [[] for _ in range(col * lin)]
    for k in range(1, n):
        if est[k, 4] < 60: continue
        casas[min(lin - 1, int(cen[k][1] * lin / h)) * col + min(col - 1, int(cen[k][0] * col / w))].append(k)
    r = []
    for i, c in enumerate(casas):
        m = np.isin(rot, c); q = img.copy(); perto = cv2.dilate(m.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
        q[~perto] = 0; r.append(q)
    return r

def caixa(q):
    ys, xs = np.where(q[..., 3] > 28); return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1

for nome, c in conf.items():
    if so and nome not in so: continue
    arq = os.path.join(origem, nome + '.png')
    if not os.path.exists(arq): print('falta', nome); continue
    img = np.array(Image.open(arq).convert('RGBA')); col, lin = c['grade']; H, W = img.shape[:2]; cw, ch = W / col, H / lin
    qs = separar(img, col, lin); voa = set(c.get('voa', [])); cx = [caixa(q) for q in qs]
    chao = []
    for l in range(lin):
        base = [cx[l * col + k][3] for k in range(col) if l * col + k not in voa]; chao.append(np.median(base) if base else (l + 1) * ch)
    pecas = []
    for i, q in enumerate(qs):
        x0, y0, x1, y1 = cx[i]; faixa = c.get('prende', [0.86, 1.0])  # parte do desenho que fica parada entre os quadros
        fy0, fy1 = int(y0 + (y1 - y0) * faixa[0]), int(y0 + (y1 - y0) * faixa[1]); al = q[fy0:fy1, :, 3].astype(float)
        meio = (al.sum(0) * np.arange(W)).sum() / max(1, al.sum()) if c.get('eixo', 'peso') == 'peso' else (np.where(al.sum(0) > 0)[0].min() + np.where(al.sum(0) > 0)[0].max()) / 2
        baixo = chao[i // col] if i in voa else y1
        pecas.append([q, meio, baixo, x0, y0, x1, y1])
    # acerto fino: encaixa a parte parada de cada quadro na do primeiro
    if c.get('fino'):
        def parte(p, dx=0, dy=0):
            q, m, b = p[0], p[1], p[2]; f0, f1 = c['fino']; alt = p[6] - p[4]
            y0 = int(b - alt * f1); y1 = int(b - alt * f0); x0 = int(m - 200); return q[y0 - dy:y1 - dy, max(0, x0 - dx):x0 + 400 - dx].astype(np.float32) * (q[y0 - dy:y1 - dy, max(0, x0 - dx):x0 + 400 - dx, 3:4] / 255)
        ref = parte(pecas[0])
        for p in pecas[1:]:
            melhor = (1e18, 0, 0)
            for dy in range(-6, 7, 1):
                for dx in range(-14, 15, 1):
                    o = parte(p, dx, dy)
                    if o.shape != ref.shape: continue
                    e = np.abs(o[::3, ::3] - ref[::3, ::3]).mean()
                    if e < melhor[0]: melhor = (e, dx, dy)
            p[1] -= melhor[1]; p[2] -= melhor[2]
    ordem = c.get('ordem', range(len(pecas))); pecas = [pecas[i] for i in ordem]
    esq = max(p[1] - p[3] for p in pecas); dir_ = max(p[5] - p[1] for p in pecas); cima = max(p[2] - p[4] for p in pecas); abaixo = max(0, max(p[6] - p[2] for p in pecas))
    fw, fh = int(esq + dir_) + 12, int(cima + abaixo) + 10; k = c.get('altura', 520) / fh; k = min(k, c.get('maximo', 1.25))
    lw, lh = round(fw * k), round(fh * k); tira = Image.new('RGBA', (lw * len(pecas), lh))
    for i, p in enumerate(pecas):
        ox, oy = p[1] - esq - 6, p[2] - cima - 5
        m = np.float32([[1, 0, -ox], [0, 1, -oy]]); pre = p[0].astype(np.float32); pre[..., :3] *= pre[..., 3:4] / 255
        f = cv2.warpAffine(pre, m, (fw, fh), flags=cv2.INTER_CUBIC); f = cv2.resize(f, (lw, lh), interpolation=cv2.INTER_LANCZOS4 if k > 1 else cv2.INTER_AREA); f = np.clip(f, 0, 255)
        a = f[..., 3:4]; f[..., :3] = np.where(a > 0, f[..., :3] * 255 / np.maximum(a, 1), 0); tira.paste(Image.fromarray(np.clip(f, 0, 255).astype(np.uint8), 'RGBA'), (i * lw, 0))
    tira.save(os.path.join(saida, nome + '.webp'), quality=c.get('q', 86), alpha_quality=90, method=6)
    medidas[nome] = {'l': lw, 'a': lh, 'n': len(pecas), 'x': round((esq + 6) * k), 'y': round((cima + 5) * k)}
    print(nome, medidas[nome], os.path.getsize(os.path.join(saida, nome + '.webp')) // 1024, 'KB')
json.dump(medidas, open(indice, 'w', encoding='utf8'), indent=1)
