// A palavra "Date" em um traço só, para se escrever na tela: os pontos por onde a caneta passa, ligados por curvas.
const D = [470, 140, 435, 168, 412, 212, 400, 268, 390, 330, 376, 392, 351, 448, 312, 498, 260, 535, 190, 552, 125, 537, 95, 497, 115, 455, 175, 441, 245, 455, 320, 487, 400, 525, 480, 548, 545, 556, 620, 545, 695, 500, 745, 430, 767, 340, 755, 250, 710, 165, 635, 100, 530, 60, 400, 49, 280, 62, 190, 100, 138, 155, 123, 215, 140, 270, 175, 308, 217, 326];
const ATE = [955, 416, 915, 400, 870, 410, 838, 447, 827, 495, 840, 537, 870, 551, 905, 532, 930, 492, 938, 467, 942, 500, 958, 538, 990, 553, 1030, 532, 1070, 482, 1104, 425, 1132, 340, 1150, 240, 1150, 180, 1125, 146, 1098, 175, 1078, 250, 1072, 350, 1078, 430, 1095, 490, 1125, 535, 1163, 553, 1200, 532, 1240, 487, 1285, 505, 1320, 475, 1337, 435, 1325, 406, 1303, 398, 1275, 415, 1258, 460, 1263, 505, 1290, 544, 1330, 557, 1375, 540, 1410, 500, 1440, 455];
const CORTE = [925, 216, 1050, 205, 1200, 199, 1372, 190];

/** Curva suave que passa por todos os pontos. */
function curva(p: readonly number[]) {
  const n = p.length / 2, x = (i: number) => p[2 * Math.min(n - 1, Math.max(0, i))], y = (i: number) => p[2 * Math.min(n - 1, Math.max(0, i)) + 1], f = (v: number) => Math.round(v * 10) / 10;
  let d = `M${x(0)} ${y(0)}`;
  for (let i = 0; i < n - 1; i++) d += `C${f(x(i) + (x(i + 1) - x(i - 1)) / 6)} ${f(y(i) + (y(i + 1) - y(i - 1)) / 6)} ${f(x(i + 1) - (x(i + 2) - x(i)) / 6)} ${f(y(i + 1) - (y(i + 2) - y(i)) / 6)} ${x(i + 1)} ${y(i + 1)}`;
  return d;
}
/** Na ordem em que a mão escreve: o D, o resto da palavra e o corte do t. Inclinar com skewX(-9) deixa a letra igual à da referência. */
export const DATE = { caixa: '0 0 1500 620', tracos: [curva(D), curva(ATE), curva(CORTE)] } as const;
