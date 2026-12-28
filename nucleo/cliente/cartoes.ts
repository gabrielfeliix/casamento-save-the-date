// Os cartões do fim da confirmação, que também formam o lugar da pessoa: quem vai, em que pé está o acerto, o link, a agenda e o recado.
import { juntarNomes } from '../compartilhado/casamento.js';
import { andamento, ONDE, REPASSE } from './acerto.ts';
import { comoFalha, mudar, type Presenca } from './api.ts';
import { guardarNaAgenda } from './comum/agenda.ts';
import { copiar, responder } from './comum/copiar.ts';
import { el } from './comum/dom.ts';
import { esperar } from './comum/esperar.ts';
import { comoChamar } from './comum/nome.ts';
import { selo } from './comum/selo.ts';
import { botao, DIA_E_HORA } from './fluxo.ts';

export const guardadoDe = (quantos: number) => (quantos > 1 ? 'Seus lugares estão guardados' : 'Seu lugar está guardado');
export const enderecoDe = (p: Presenca) => `${location.origin}/meu?c=${p.codigo}`;

export function resumoDoLugar(p: Presenca) {
  // com muita gente, o nome inteiro de cada um vira uma parede de texto
  const quem = juntarNomes(p.pessoas.map((x) => (p.pessoas.length > 4 ? comoChamar(x.nome) : x.nome)));
  return el('dl', { classe: 'recibo recibo-lugar' }, ...([['Quem vai', quem], ['Quando', DIA_E_HORA], ['Onde', ONDE]] as const).map(([r, v]) => el('div', {}, el('dt', {}, r), el('dd', {}, v))));
}
export function cartaoDoAcerto(p: Presenca) {
  const a = andamento(p);
  return !!a && el('div', { classe: 'combinado' }, selo({ texto: a.texto, cor: a.cor }), el('p', {}, a.nota), a.cor !== 'bom' && p.acerto !== 'dia' && el('p', {}, REPASSE));
}
export function botaoDaAgenda(p: Presenca, classe = 'botao') {
  const b = botao('Colocar na minha agenda', () => { guardarNaAgenda(`O seu lugar: ${enderecoDe(p)}`); responder(b, 'Abra o arquivo que baixou'); }, classe);
  return b;
}
export function botaoGuardarLink(p: Presenca) {
  const b = botao('Guardar o meu link', async () => {
    const url = enderecoDe(p);
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: 'Meu lugar no casamento de Gabriel e Dayseanne', url }); return; } catch (x) { if ((x as Error).name === 'AbortError') return; } }
    responder(b, await copiar(url) ? 'Link copiado' : 'Não deu para copiar');
  }, 'botao botao-claro');
  return b;
}
/** O recado vem depois da palavra dada: antes dela seria mais um campo no caminho. */
export function caixaDeRecado(p: Presenca, mudou: (novo: Presenca) => void) {
  const texto = el('textarea', { rows: 3, maxlength: 500, 'aria-label': 'Recado para nós dois', placeholder: 'Uma mensagem para nós dois' }), erro = el('p', { classe: 'erro', role: 'alert' });
  texto.value = p.recado;
  const abrir = botao(p.recado ? 'Mudar o meu recado' : 'Deixar um recado para nós dois', () => { abrir.hidden = true; caixa.hidden = false; texto.focus(); caixa.scrollIntoView({ block: 'nearest' }); }, 'ligacao');
  const enviar = botao(p.recado ? 'Guardar o recado' : 'Enviar o recado', () => void esperar(enviar, async () => {
    erro.textContent = '';
    try { p = await mudar(p.codigo, p.pessoas, texto.value.trim()); } catch (x) { erro.textContent = comoFalha(x).message; return; }
    caixa.hidden = true; abrir.hidden = false; abrir.textContent = p.recado ? 'Recado guardado, obrigado' : 'Deixar um recado para nós dois'; abrir.focus({ preventScroll: true });
    mudou(p);
  }), 'botao botao-claro');
  const caixa = el('div', { classe: 'campo recado', hidden: true }, texto, erro, enviar);
  return el('div', { classe: 'recado-caixa' }, abrir, caixa);
}
