// O dia na agenda: o Google abre pronto numa ligação, e o arquivo serve para o iPhone e para o resto.
import { el } from './comum/dom.ts';

const TITULO = 'Casamento de Gabriel e Dayseanne', ONDE = 'Restaurante Tábua de Carne, Via Costeira Senador Dinarte Medeiros Mariz, 229, Parque das Dunas, Natal, RN';
const GOOGLE = `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: TITULO, dates: '20271009T152000/20271009T210000', ctz: 'America/Fortaleza', location: ONDE, details: 'Cerimônia às 15h20 e festa no mesmo lugar' })}`;

/** O botão abre as duas escolhas logo abaixo, sem janela. */
export function porNaAgenda(lugar: HTMLElement, classe = 'botao') {
  const escolhas = el('div', { classe: 'agenda-escolhas', hidden: true },
    el('a', { href: GOOGLE, target: '_blank', rel: 'noopener' }, 'Google Agenda'),
    el('a', { href: '/casamento.ics', download: 'casamento-gabriel-e-dayseanne.ics' }, 'iPhone e outros'));
  const botao = el('button', { type: 'button', classe, 'aria-expanded': 'false', click: () => { escolhas.hidden = !escolhas.hidden; botao.setAttribute('aria-expanded', String(!escolhas.hidden)); if (!escolhas.hidden) escolhas.querySelector('a')!.focus({ preventScroll: true }); } }, 'Colocar na agenda');
  lugar.append(el('div', { classe: 'na-agenda' }, botao, escolhas));
}
