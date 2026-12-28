# Separa os enfeites pintados (grade 4 por 4) em um arquivo cada.
import os, sys
import numpy as np, cv2
from PIL import Image
aqui = os.path.dirname(os.path.abspath(__file__)); saida = os.path.join(aqui, '..', 'public', 'arte', 'enfeites'); os.makedirs(saida, exist_ok=True)
NOMES = ['coracao', 'coracoes', 'sol', 'nuvem', 'coqueiro', 'onda', 'duna', 'rosa', 'ramo-esquerda', 'ramo-direita', 'anemona', 'barco', 'aliancas', 'laco', 'aviao', 'estrela']
a = np.array(Image.open(os.path.join(aqui, 'bruto', 'enfeites.png')).convert('RGBA')); h, w = a.shape[:2]
n, rot, est, cen = cv2.connectedComponentsWithStats((a[..., 3] > 24).astype(np.uint8)); casas = [[] for _ in NOMES]
for k in range(1, n):
    if est[k, 4] > 12: casas[int(cen[k][1] * 4 / h) * 4 + int(cen[k][0] * 4 / w)].append(k)
for nome, c in zip(NOMES, casas):
    m = cv2.dilate(np.isin(rot, c).astype(np.uint8), np.ones((3, 3), np.uint8)); q = a.copy(); q[m == 0] = 0; i = Image.fromarray(q, 'RGBA'); i = i.crop(i.getbbox()); i.thumbnail((300, 300), Image.LANCZOS); i.save(os.path.join(saida, nome + '.webp'), quality=84, method=6); print(nome, i.size, end=' ')
i = Image.open(os.path.join(aqui, 'bruto', 'restaurante.png')).convert('RGBA'); i = i.crop(i.getbbox()); i.save(os.path.join(saida, '..', 'restaurante.webp'), quality=84, method=6); print('\nrestaurante', i.size)
