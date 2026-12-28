// Guarde esta data: a beira do mar, quantos dias faltam e a folha de outubro com o dia 9 dentro de um coração.
import { porNaAgenda } from '../agenda.ts';
import { boneco, quieto } from '../boneco.ts';
import { filmeNaVista } from '../comum/filme.ts';
import { emCena } from '../comum/rolagem.ts';
import { CORACAO_A_MAO, folhinha } from '../folhinha.ts';
import { no } from '../letras.ts';

const DIA = '2027-10-09', emNatal = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza', year: 'numeric', month: '2-digit', day: '2-digit' });
export const faltam = (agora = new Date()) => Math.round((Date.parse(DIA) - Date.parse(emNatal.format(agora))) / 864e5);

export function data() {
  const secao = document.querySelector<HTMLElement>('.praia')!, filme = secao.querySelector('video')!, conta = secao.querySelector<HTMLElement>('.quantos-dias')!;
  const n = faltam();
  if (n > 0) { conta.textContent = n === 1 ? 'Falta 1 dia' : `Faltam ${n} dias`; conta.hidden = false; }
  const larga = () => innerWidth > innerHeight * 1.05;
  filme.poster = `/arte/praia-${larga() ? 'largo' : 'alto'}.webp`;
  if (!quieto()) filmeNaVista(filme, () => larga() ? '/video/praia.mp4' : '/video/praia-r.mp4');

  const folha = document.querySelector<HTMLElement>('.folha-cena')!, { svg, sobre } = folhinha();
  const coracao = no('path', { d: CORACAO_A_MAO, class: 'f-coracao', pathLength: 1, transform: 'scale(1.02) translate(0 1)' });
  sobre.append(coracao); folha.querySelector('.folha-lugar')!.append(svg);
  porNaAgenda(folha.querySelector('.folha-agenda')!);
  const dois = boneco(folha.querySelector('.cena-boneco')!, 'rodar');
  // ele pega, gira e devolve ao chão: o abraço do fim dura mais que o giro
  emCena(svg, () => folha.classList.add('marcada'), () => folha.classList.remove('marcada'), 0.6);
  emCena(dois.el, () => void dois.roteiro([[0, 500], [1, 80], [2, 0], [3, 0], [2, 0], [3, 0], [2, 0], [3, 0], [4, 120], [5, 4200]]), () => { dois.parar(); dois.quadro(0); }, 0.5);
  if (quieto()) void dois.ir(5);
}
