// Peças que se repetem nas telas do painel.
import { desenho, el, ICONE } from '../comum/dom.ts';
import { abrirFolha, avisar } from './casa.ts';
import type { Convidado } from './dados.ts';
import { deOnde, quando, quantosVao, situacao, type Cor, type Sinal } from './palavras.ts';

type Filho = Node | string | false | null;
const SINAL: Record<Sinal, string[]> = {
  certo: ['M4.500 12.500l5 5L19.500 6.500'],
  relogio: ['M12 3.500a8.500 8.500 0 1 0 0 17a8.500 8.500 0 1 0 0-17Z', 'M12 7.500V12l3 2.200'],
  mes: ['M4.500 6h15v14h-15Z', 'M4.500 10.500h15', 'M8.500 3.500V6', 'M15.500 3.500V6'],
  mesa: ['M7 3.500v17', 'M4 3.500V8a3 3 0 0 0 6 0V3.500', 'M17 20.500v-17c-2 1.500-3 4-3 8h3'],
  pergunta: ['M8 8.500a4 4 0 1 1 5.600 3.700c-1.100.500-1.600 1.200-1.600 2.500', 'M12 19.200v.300'],
  nao: ['M6 6l12 12', 'M18 6L6 18'],
};
/** Em que pé está: sempre com desenho e palavra, nunca só a cor. */
export const selo = ({ texto, cor, sinal }: { texto: string; cor: Cor; sinal: Sinal }) => el('span', { classe: `selo selo-${cor}` }, desenho('0 0 24 24', SINAL[sinal], 'selo-sinal'), el('span', {}, texto));
const balao = () => desenho('0 0 24 24', ['M4.500 5h15a1.500 1.500 0 0 1 1.500 1.500v8.500a1.500 1.500 0 0 1-1.500 1.500H11l-4.500 4v-4h-2A1.500 1.500 0 0 1 3 15V6.500A1.500 1.500 0 0 1 4.500 5Z'], 'balao');

/** O balão de quem deixou recado anda junto com o fim do nome. Palavra comprida demais para a tela pequena só leva as últimas letras, para poder quebrar. */
function comBalao(nome: string) {
  const letras = [...nome], palavra = letras.lastIndexOf(' ') + 1, i = letras.length - palavra > 11 ? letras.length - 3 : palavra;
  return [letras.slice(0, i).join(''), el('span', { classe: 'junto' }, letras.slice(i).join(''), balao()), el('span', { classe: 'so-leitor' }, ', deixou recado')];
}
/** Quantas pessoas são, no aro de costura do começo da linha. */
const aro = (g: Convidado) => (g.resposta === 'vou' ? el('span', { classe: 'quantos', 'aria-hidden': 'true' }, String(g.pessoas.length)) : el('span', { classe: 'quantos nenhum', 'aria-hidden': 'true' }, ICONE.fechar()));

/** Uma confirmação na lista. */
export const linhaDe = (g: Convidado, abrir: (codigo: string) => void) => el('li', {}, el('button', { classe: 'pessoa', type: 'button', click: () => abrir(g.codigo) },
  aro(g),
  el('span', { classe: 'pessoa-nome' }, ...(g.recado ? comBalao(g.nome) : [g.nome]), g.teste && el('span', { classe: 'etiqueta' }, 'teste')),
  el('span', { classe: 'pessoa-oque' }, g.resposta === 'vou' ? `${quantosVao(g)}, ${deOnde(g)}` : `Respondeu ${deOnde(g)}`),
  el('span', { classe: 'pessoa-selo' }, selo(situacao(g))),
  el('span', { classe: 'pessoa-como' }, `${g.resposta === 'vou' ? 'Confirmou' : 'Avisou'} ${quando(g.criadoEm)}`)));

/** Botão que espera a resposta do servidor antes de aceitar outro toque. `fazer` devolve o texto do erro, ou nada. */
export function botaoQueEspera(texto: string, fazer: () => Promise<string | void>, classe = 'botao') {
  const b = el('button', { type: 'button', classe, click: async () => {
    if (b.getAttribute('aria-disabled') === 'true') return;
    b.setAttribute('aria-disabled', 'true'); b.textContent = 'Só um instante';
    const erro = await fazer();
    b.removeAttribute('aria-disabled'); b.textContent = texto;
    if (erro) avisar(erro, { erro: true });
  } }, texto);
  return b;
}
export const ligacao = (texto: string, tocar: () => void, classe = 'ligacao') => el('button', { classe, type: 'button', click: tocar }, texto);

/** Pergunta antes de fazer algo que não tem volta fácil. */
export const perguntar = (titulo: string, texto: string, sim: string, fazer: () => Promise<string | void>, voltar: () => void) => abrirFolha(titulo, el('p', { classe: 'folha-texto' }, texto),
  el('div', { classe: 'acoes' }, botaoQueEspera(sim, fazer), el('button', { classe: 'botao botao-claro', type: 'button', click: voltar }, 'Voltar')));

export const interruptor = (nome: string, texto: string, nota: string, ligado: boolean, mudou?: (ligado: boolean) => void) => el('label', { classe: 'interruptor' },
  el('span', {}, el('b', {}, texto), nota && el('small', {}, nota)),
  el('input', { type: 'checkbox', role: 'switch', name: nome, checked: ligado, change: (e: Event) => mudou?.((e.currentTarget as HTMLInputElement).checked) }));

export const campo = (texto: string, entrada: HTMLElement, nota = '') => el('label', { classe: 'campo' }, el('span', {}, texto), entrada, nota && el('small', {}, nota));
export function escolha(nome: string, opcoes: readonly (readonly [string, string])[], atual: string, mudou?: (v: string) => void) {
  const s = el('select', { name: nome, change: () => mudou?.(s.value) }, ...opcoes.map(([v, t]) => el('option', { value: v }, t)));
  s.value = atual;
  return s;
}
/** Uma pergunta de escolher um só, com a explicação de cada opção. */
export const opcoes = (nome: string, pergunta: string, lista: { valor: string; texto: string; nota?: string; fora?: boolean }[], atual: string, mudou?: (v: string) => void) => el('fieldset', { classe: 'formas opcoes' },
  el('legend', { classe: 'legenda' }, pergunta),
  ...lista.map((o) => el('label', { classe: 'forma' },
    el('input', { type: 'radio', name: nome, value: o.valor, checked: o.valor === atual, disabled: !!o.fora, change: () => mudou?.(o.valor) }),
    el('b', {}, o.texto), o.nota && el('small', {}, o.nota))));

/** Quantos, com os botões de menos e mais. O valor mora num campo escondido, para entrar no rascunho. */
export function contador(nome: string, texto: string, atual: number, minimo: number, maximo: number, mudou: (n: number) => void) {
  const saida = el('output', {}, ''), guarda = el('input', { type: 'hidden', name: nome });
  const menos = el('button', { type: 'button', 'aria-label': 'Tirar um', click: () => por(ler() - 1) }, '−'), mais = el('button', { type: 'button', 'aria-label': 'Somar um', click: () => por(ler() + 1) }, '+');
  const ler = () => Number(guarda.value);
  const por = (n: number) => {
    guarda.value = String(Math.min(maximo, Math.max(minimo, n)));
    saida.textContent = guarda.value; menos.disabled = ler() <= minimo; mais.disabled = ler() >= maximo;
    mudou(ler());
  };
  guarda.value = String(atual);
  saida.textContent = String(atual); menos.disabled = atual <= minimo; mais.disabled = atual >= maximo;
  return el('div', { classe: 'contador', role: 'group', 'aria-label': texto }, el('b', {}, texto), el('span', { classe: 'passo' }, menos, saida, mais), guarda);
}

/** Formulário com o erro escrito em cima do botão. `enviar` devolve o texto do erro, ou nada. */
export function formulario(textoDoBotao: string, enviar: (d: FormData) => Promise<string | void>, ...campos: Filho[]) {
  const erro = el('p', { classe: 'folha-falha', role: 'alert' }), botao = el('button', { classe: 'botao', type: 'submit' }, textoDoBotao);
  const f = el('form', { classe: 'formulario', novalidate: true, submit: async (e: SubmitEvent) => {
    e.preventDefault();
    if (botao.getAttribute('aria-disabled') === 'true') return;
    erro.textContent = ''; botao.setAttribute('aria-disabled', 'true'); botao.textContent = 'Só um instante';
    const r = await enviar(new FormData(f));
    botao.removeAttribute('aria-disabled'); botao.textContent = textoDoBotao;
    if (!r) return;
    // a folha foi fechada antes da resposta: o erro não pode sumir com ela
    if (!f.isConnected) return avisar(r, { erro: true });
    erro.textContent = r; erro.scrollIntoView({ block: 'nearest' });
  } }, ...campos, erro, botao);
  return f;
}
export const escrito = (d: FormData, k: string) => String(d.get(k) ?? '').trim();
