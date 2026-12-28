// Página de prova: uma lembrança simples e, com ?gesto, um gesto simples (assinar com o dedo), para ver o fluxo inteiro sem os sites. Fica fora do build.
import { abrirConfirmacao, deveRetomar } from '../../cliente/confirmar.ts';
import { el } from '../../cliente/comum/dom.ts';
import './confirmar.prova.css';

const NS = 'http://www.w3.org/2000/svg', pedido = new URLSearchParams(location.search);
function tracado(d: string, caixa: string) {
  const s = document.createElementNS(NS, 'svg'), c = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', caixa); s.setAttribute('class', 'prova-traco'); c.setAttribute('d', d); s.append(c);
  return { s, c };
}
function assinar(palco: HTMLElement, _quem: unknown, fim: AbortSignal) {
  return new Promise<{ assinatura: string }>((ok, erro) => {
    if (pedido.has('quebra')) return erro(new Error('cena de mentira que não abre'));
    let d = '';
    const { s, c } = tracado('', '0 0 320 200'), pronto = el('button', { classe: 'botao', type: 'button', hidden: true, click: () => ok({ assinatura: d }) }, 'Eu vou');
    const ponto = (e: PointerEvent) => { const r = s.getBoundingClientRect(); return `${Math.round((e.clientX - r.left) / r.width * 320)},${Math.round((e.clientY - r.top) / r.height * 200)}`; };
    s.addEventListener('pointerdown', (e) => { s.setPointerCapture(e.pointerId); d += `M${ponto(e)}`; }, { signal: fim });
    s.addEventListener('pointermove', (e) => { if (!e.buttons || !d) return; d += `L${ponto(e)}`; c.setAttribute('d', d); }, { signal: fim });
    s.addEventListener('pointerup', () => { pronto.hidden = d.length < 12; }, { signal: fim });
    palco.replaceChildren(el('div', { classe: 'prova-gesto' }, el('p', {}, 'Assine com o dedo'), s, pronto));
  });
}
const abrir = () => abrirConfirmacao({
  origem: 'convite',
  ...(pedido.has('gesto') || pedido.has('quebra') ? { gesto: assinar } : {}),
  lembranca(palco, p) { if (pedido.has('semlembranca')) return; palco.replaceChildren(el('div', { classe: 'prova-lembranca' }, el('p', {}, p.nome))); },
  aoPasso(passo, palco) { if (pedido.has('cena')) palco.replaceChildren(el('p', { classe: 'prova-cena' }, passo)); },
});
document.querySelector('#abrir')!.addEventListener('click', abrir);
if (deveRetomar()) abrir();
