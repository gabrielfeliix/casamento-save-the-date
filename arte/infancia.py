# Os rostos de infância: recorte da foto de verdade, só com limpeza (riscos, cor e nitidez). Nada do rosto é redesenhado.
# uso: python arte/infancia.py <foto do menino> <foto da menina>
import sys, os
import cv2, numpy as np
aqui = os.path.dirname(os.path.abspath(__file__)); saida = os.path.join(aqui, 'bruto', 'infancia'); os.makedirs(saida, exist_ok=True)

def suave(pontos, n=600):
    """Contorno de tesoura: curva fechada que passa pelos pontos."""
    p = np.array(pontos, float); m = len(p); r = []
    for i in range(m):
        a, b, c, d = p[(i - 1) % m], p[i], p[(i + 1) % m], p[(i + 2) % m]
        for t in np.linspace(0, 1, n // m, endpoint=False):
            r.append(0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t ** 3))
    return np.array(r)

def cuidar(img, caixa, contorno, escala, riscos, tom, nome, agarrar):
    x0, y0, x1, y1 = caixa
    c = img[y0:y1, x0:x1].copy()
    # riscos e pontos brancos do papel: pixels isolados muito mais claros que a vizinhança
    cinza = cv2.cvtColor(c, cv2.COLOR_BGR2GRAY)
    fundo = cv2.medianBlur(cinza, riscos[0] | 1)
    m = ((cinza.astype(int) - fundo) > riscos[1]).astype(np.uint8) * 255
    for (ax, ay, bx, by) in riscos[2]:  # olhos e boca ficam como estão
        m[ay - y0:by - y0, ax - x0:bx - x0] = 0
    m = cv2.dilate(m, np.ones((3, 3), np.uint8))
    c = cv2.inpaint(c, m, 3, cv2.INPAINT_TELEA)
    c = cv2.fastNlMeansDenoisingColored(c, None, *riscos[3], 5, 15)
    c = cv2.resize(c, None, fx=escala, fy=escala, interpolation=cv2.INTER_LANCZOS4)
    # cor: tira a dominante da foto e aproxima da paleta quente do site
    f = c.astype(np.float32) * np.array(tom[0], np.float32)
    f = 255 * np.power(np.clip((f - tom[3]) / (tom[4] - tom[3]), 0, 1), tom[1])
    borrado = cv2.GaussianBlur(f, (0, 0), max(1.6, escala * 0.9))
    c = np.clip(f + (f - borrado) * tom[2], 0, 255).astype(np.uint8)
    h, w = c.shape[:2]
    pts = (suave(contorno) - [x0, y0]) * escala
    forma = np.zeros((h, w), np.uint8); cv2.fillPoly(forma, [pts.round().astype(np.int32)], 255)
    if agarrar:  # ajusta o contorno ao cabelo de verdade
        dentro = cv2.erode(forma, np.ones((agarrar, agarrar), np.uint8)); fora = cv2.dilate(forma, np.ones((agarrar, agarrar), np.uint8))
        g = np.full((h, w), cv2.GC_BGD, np.uint8); g[fora > 0] = cv2.GC_PR_BGD; g[forma > 0] = cv2.GC_PR_FGD; g[dentro > 0] = cv2.GC_FGD
        cv2.grabCut(c, g, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK)
        r = np.where((g == cv2.GC_FGD) | (g == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
        r = cv2.morphologyEx(cv2.morphologyEx(r, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8)), cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
        n, rot, est, _ = cv2.connectedComponentsWithStats(r); r = np.where(rot == 1 + np.argmax(est[1:, 4]), 255, 0).astype(np.uint8)
        forma = (cv2.GaussianBlur(r, (0, 0), 5) > 127).astype(np.uint8) * 255
    # a tesoura passa um fio por dentro, para a cor do fundo da foto não aparecer na borda
    alfa = cv2.GaussianBlur(cv2.erode(forma, np.ones((7, 7), np.uint8)), (0, 0), 1.1)
    cv2.imwrite(os.path.join(saida, nome + '.png'), np.dstack([c, alfa])); print(nome, w, h)

menino, menina = cv2.imread(sys.argv[1]), cv2.imread(sys.argv[2])
cuidar(menino, (90, 76, 690, 830), [(400, 90), (330, 90), (262, 98), (212, 130), (186, 160), (152, 200), (132, 245), (127, 300), (121, 350), (119, 400), (126, 445), (137, 484), (124, 490), (109, 498), (106, 512), (110, 542), (127, 580), (147, 620), (168, 650), (190, 667), (202, 692), (220, 722), (245, 748), (275, 770), (305, 790), (345, 807), (390, 812), (430, 806), (472, 792), (512, 767), (546, 736), (570, 702), (582, 672), (588, 640), (598, 632), (618, 621), (639, 584), (654, 548), (663, 510), (662, 482), (654, 461), (641, 451), (630, 448), (630, 400), (624, 350), (613, 300), (598, 250), (578, 207), (549, 168), (519, 133), (482, 106), (450, 95)], 1.6,
       (15, 30, [(230, 480, 330, 550), (410, 480, 530, 540), (290, 660, 480, 760)], (3, 4)), ([1.0, 0.99, 1.06], 0.94, 0.55, 4, 250), 'menino', 0)
# o risco claro que atravessa o cabelo dela sai pelo vizinho, antes de tudo
r = np.zeros(menina.shape[:2], np.uint8); cv2.line(r, (633, 660), (638, 704), 255, 5); cv2.line(r, (598, 640), (600, 650), 255, 6)
menina = cv2.inpaint(menina, r, 4, cv2.INPAINT_TELEA)
cuidar(menina, (448, 596, 658, 872), [(548, 610), (522, 614), (502, 624), (489, 639), (480, 652), (466, 658), (463, 668), (465, 680), (469, 692), (469, 704), (466, 716), (470, 726), (477, 732), (472, 739), (473, 750), (480, 766), (488, 781), (496, 791), (501, 803), (508, 818), (517, 830), (530, 841), (543, 851), (558, 856), (572, 855), (588, 847), (601, 835), (610, 819), (614, 801), (616, 787), (625, 786), (633, 777), (639, 762), (642, 745), (638, 734), (630, 730), (632, 714), (636, 705), (642, 700), (645, 684), (645, 660), (641, 643), (630, 637), (618, 640), (605, 637), (590, 625), (568, 613)], 5.4,
       (9, 40, [(475, 740, 610, 850)], (2, 4)), ([1.07, 1.0, 0.97], 0.96, 1.1, 50, 232), 'menina', 0)
