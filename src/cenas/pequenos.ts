// Desde pequenos: os dois trocam de pose em corte seco, como slide de apresentação, e os enfeites pulam de lugar junto.
import { boneco, quieto } from '../boneco.ts';
import { emCena } from '../comum/rolagem.ts';

/** Onde cada enfeite cai em cada slide: esquerda e alto em porcento da cena, e o quanto entorta. */
const LUGARES: Record<string, readonly (readonly [number, number, number])[]> = {
  sol: [[4, 3, 0], [80, 2, 14], [42, 0, -8]], nuvem: [[74, 4, 0], [5, 5, -4], [4, 2, 3]], aviao: [[40, 1, -8], [43, 6, 6], [78, 5, -14]],
  estrela: [[4, 93, -10], [82, 93, 16], [44, 94, 0]], onda: [[80, 93, 0], [4, 93, 0], [82, 93, 0]], barco: [[42, 94, 0], [43, 94, -6], [4, 94, 5]], coqueiro: [[86, 38, 0], [-3, 40, -5], [87, 43, 6]],
};
export function pequenos() {
  const cena = document.querySelector<HTMLElement>('.pequenos-cena')!, enfeites = [...cena.querySelectorAll<HTMLElement>('[data-enfeite]')];
  let slide = 0;
  const arrumar = () => enfeites.forEach((e) => { const l = LUGARES[e.dataset.enfeite!], [x, y, g] = l[slide % l.length]; e.style.left = `${x}%`; e.style.top = `${y}%`; e.style.rotate = `${g}deg`; });
  const crianca = (nome: 'retratoele' | 'retratoela', cada: number, ordem: readonly number[]) => {
    const botao = cena.querySelector<HTMLButtonElement>(`.${nome}`)!, b = boneco(botao.querySelector('.cena-boneco')!, nome);
    let i = 0, relogio = 0;
    const trocar = () => { b.quadro(ordem[++i % ordem.length]); if (nome === 'retratoele' || i % 3 === 0) { slide++; arrumar(); } };
    const andar = () => { clearInterval(relogio); if (!quieto()) relogio = window.setInterval(() => { if (!document.hidden) trocar(); }, cada); };
    botao.addEventListener('click', () => { trocar(); if (relogio) andar(); });
    return { andar, parar: () => { clearInterval(relogio); relogio = 0; } };
  };
  const ele = crianca('retratoele', 1100, [0, 1, 2, 3, 2, 1, 0, 3]), ela = crianca('retratoela', 1240, [0, 3, 1, 2, 0, 1, 3, 2]);
  arrumar();
  emCena(cena, () => { ele.andar(); setTimeout(() => ela.andar(), 420); }, () => { ele.parar(); ela.parar(); }, 0.3);
}
