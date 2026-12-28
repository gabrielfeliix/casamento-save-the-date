# Cola o rosto de infância (recorte da foto) no quadro que o corpo desenhado segura. Em cada pose muda só a inclinação, o tamanho e o lugar do recorte.
import os, json, sys
import cv2, numpy as np
from PIL import Image, ImageFilter
aqui = os.path.dirname(os.path.abspath(__file__)); B = os.path.join(aqui, 'bruto')
GESTOS = {'corpoele': ('menino', 1.17, [(-3, 0, 0), (7, .01, -.02), (-8, -.01, -.05), (5, .02, .01)]), 'corpoela': ('menina', 1.2, [(3, 0, 0), (-7, -.01, .01), (8, 0, -.05), (-4, .02, .02)])}
for corpo, (rosto, tam, gestos) in GESTOS.items():
    im = Image.open(os.path.join(B, corpo + '.png')).convert('RGBA'); a = np.array(im); H, W = a.shape[:2]
    r = Image.open(os.path.join(B, 'infancia', rosto + '.png')).convert('RGBA'); r = r.crop(r.getbbox())
    # filete de papel em volta, como recorte de tesoura
    folga = 40; q = Image.new('RGBA', (r.width + 2 * folga, r.height + 2 * folga)); q.paste(r, (folga, folga)); al = np.array(q)[..., 3]
    papel = cv2.GaussianBlur(cv2.dilate(al, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31))), (0, 0), 3); papel = np.where(papel > 127, 255, papel * 0).astype(np.uint8); papel = cv2.GaussianBlur(papel, (0, 0), 1.2)
    base = np.zeros((*al.shape, 4), np.uint8); base[..., :3] = (251, 245, 238); base[..., 3] = papel
    colado = Image.alpha_composite(Image.fromarray(base, 'RGBA'), q); final = im.copy(); pos = []
    for i, (gira, dx, dy) in enumerate(gestos):
        x0, x1 = W * i // 4, W * (i + 1) // 4; c = a[:, x0:x1].astype(int)
        # o vidro do quadro: a maior mancha clara e lisa na metade de cima
        claro = ((c[..., 0] > 232) & (c[..., 1] > 215) & (c[..., 2] > 190) & (c[..., 3] > 200)).astype(np.uint8); claro[int(H * .47):] = 0
        claro = cv2.morphologyEx(claro, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8)); n, rot, est, _ = cv2.connectedComponentsWithStats(claro); k = 1 + int(np.argmax(est[1:, 4]))
        (cx, cy), (w, h), ang = cv2.minAreaRect(cv2.findNonZero((rot == k).astype(np.uint8))); ang = (ang + 45) % 90 - 45; lado = max(w, h)
        alt = lado * tam * (1 + .04 * (i % 2)); f = colado.resize((round(colado.width * alt / r.height), round(colado.height * alt / r.height)), Image.LANCZOS).rotate(-(ang + gira), Image.BICUBIC, expand=True)
        px, py = round(x0 + cx + dx * lado - f.width / 2), round(cy + (dy - .02) * lado - f.height / 2)
        s = Image.new('RGBA', im.size); m = Image.new('L', im.size); m.paste(f.getchannel('A'), (px + 4, py + 7)); m = m.filter(ImageFilter.GaussianBlur(6)).point(lambda v: v * .42)
        s.paste((70, 30, 24, 255), (0, 0), m); s.putalpha(m); s = Image.composite(s, Image.new('RGBA', im.size), im.getchannel('A')); final = Image.alpha_composite(final, s); camada = Image.new('RGBA', im.size); camada.paste(f, (px, py)); final = Image.alpha_composite(final, camada)
    final.save(os.path.join(B, corpo.replace('corpo', 'retrato') + '.png')); print(corpo, 'ok')
