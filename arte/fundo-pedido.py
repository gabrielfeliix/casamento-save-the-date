# Quem estava sentado no mato, ao fundo do pedido, volta para a sombra: só escurece aquele canto do arbusto. O casal não é tocado.
import glob, os
import numpy as np, cv2
d = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'arte', 'pedido')
for k, f in enumerate(sorted(glob.glob(d + '/[0-9][0-9].webp'))):
    i = cv2.imread(f).astype(np.float32); h, w = i.shape[:2]; y, x = np.mgrid[0:h, 0:w].astype(np.float32); x /= w; y /= h
    s = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
    if k >= 22: continue  # aqui a câmera já fechou no abraço e não aparece mais ninguém
    esq = .885 if k < 14 else .87 if k == 14 else .885 if k == 21 else .80
    m = s(esq - .015, esq + .015, x) * s(.50, .55, y) * s(.80, .765, y); l = i @ np.array([.11, .59, .30], np.float32)
    teto = 30 + 10 * cv2.GaussianBlur(np.random.default_rng(3).random((h, w)).astype(np.float32), (0, 0), 2.2) * 3
    alvo = np.stack([teto * .78, teto * .84, teto * 1.18], -1); q = np.where((l > teto)[..., None], alvo + (i - l[..., None]) * .05, i)
    cv2.imwrite(f, np.clip(i * (1 - m[..., None]) + q * m[..., None], 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 76])
