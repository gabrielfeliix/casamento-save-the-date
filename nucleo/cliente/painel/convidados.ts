// Convidados: a lista de quem respondeu, com busca, filtro, planilha e quem o casal anota.
import { hoje, igualar, quantasPessoas } from '../../compartilhado/casamento.js';
import { deCentavos } from '../../compartilhado/dinheiro.js';
import { planilha } from '../../compartilhado/planilha.js';
import { el } from '../comum/dom.ts';
import { agora, avisar, type Vista } from './casa.ts';
import type { Convidado } from './dados.ts';
import { abrirConvidado, TUDO_VAI } from './detalhes.ts';
import { mesCurto, quantos } from './palavras.ts';
import { escolha, ligacao, linhaDe } from './pecas.ts';
import { mudarQuemVai } from './quem-vai.ts';
import { deve } from './somas.ts';

const FILTROS: [string, string, (g: Convidado) => boolean][] = [
  ['todos', 'Todo mundo', () => true],
  ['falta', 'Falta pagar', deve],
  ['pagos', 'Já pagaram', (g) => g.situacao === 'pago'],
  ['conferir', 'Para conferir', (g) => g.situacao === 'conferir' || g.situacao === 'analise'],
  ['parte', 'Pagaram uma parte', (g) => g.situacao === 'parte'],
  ['depois', 'Vão passar depois', (g) => g.situacao === 'depois'],
  ['dia', 'Pagam no dia', (g) => g.situacao === 'dia'],
  ['semEscolha', 'Ainda não escolheram', (g) => g.situacao === 'semEscolha' || g.situacao === 'agora'],
  ['nao', 'Não vão', (g) => g.resposta === 'nao'],
  ['save-the-date', 'Pelo Save the Date', (g) => !!g.noSaveTheDate],
  ['convite', 'Pelo convite', (g) => !!g.noConvite],
  ['nos', 'Anotados por nós', (g) => !g.noSaveTheDate && !g.noConvite],
  ['recado', 'Deixaram recado', (g) => !!g.recado || !!g.assinatura],
  ['teste', 'Testes', (g) => g.teste],
];
/** Estes aparecem sempre; os outros, só quando têm alguém. */
const SEMPRE = ['todos', 'falta', 'pagos', 'dia', 'nao', 'save-the-date', 'convite'];
const POR_VEZ = 60;
let filtro = 'todos', busca = '';
/** Deixa a aba pronta com um filtro escolhido por outra tela. */
export const mostrarSo = (qual: string) => { filtro = qual; busca = ''; };

export function baixarPlanilha() {
  const a = document.createElement('a'), { convidados, deFora } = agora();
  // lista grande demais para a tela: a planilha inteira vem do servidor
  a.href = deFora ? '/api/painel?planilha' : URL.createObjectURL(new Blob([planilha(convidados)], { type: 'text/csv;charset=utf-8' }));
  a.download = `quem-vai-${hoje()}.csv`;
  a.click();
  if (!deFora) setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
  avisar('Planilha baixada');
}

export function convidados(): Vista {
  let vendo = POR_VEZ;
  const seletor = escolha('filtro', [], '', (v) => { filtro = v; vendo = POR_VEZ; mostrar(); });
  const procura = el('input', { type: 'search', placeholder: 'Buscar pelo nome', 'aria-label': 'Buscar pelo nome ou pelo WhatsApp', autocomplete: 'off', enterkeyhint: 'search', input: () => { busca = procura.value; vendo = POR_VEZ; mostrar(); } });
  procura.value = busca;
  const conta = el('p', { classe: 'contas', role: 'status' }), destino = el('p', { classe: 'nota' }, TUDO_VAI), lista = el('ul', { classe: 'pessoas' }), mais = el('button', { classe: 'botao botao-claro mais', type: 'button', click: () => { vendo += POR_VEZ; mostrar(); } }, 'Mostrar mais');
  /** Os filtros com quantas confirmações cada um tem. Vindo de "A receber por mês", o mês entra na lista. */
  function filtros() {
    const todos = agora().convidados, mes = /^mes-(\d{4}-\d{2})$/.exec(filtro)?.[1];
    const l = mes ? [...FILTROS, [filtro, `Combinaram ${mesCurto(mes)}`, (g: Convidado) => deve(g) && g.acerto === 'depois' && g.mes === mes] as typeof FILTROS[number]] : FILTROS;
    const cheios = l.map(([v, t, passa]) => ({ v, t, passa, n: todos.filter((g) => passa(g) && (v === 'teste' || v === 'todos' || !g.teste)).length })).filter(({ v, n }) => n || v === filtro || SEMPRE.includes(v));
    seletor.replaceChildren(...cheios.map(({ v, t, n }) => el('option', { value: v }, `${t} (${n})`)));
    seletor.value = filtro;
    return cheios.find(({ v }) => v === filtro)!.passa;
  }
  function mostrar() {
    const passa = filtros(), t = igualar(busca), numeros = busca.replace(/\D/g, '');
    // o teste só aparece junto de todo mundo ou no filtro dele: nos outros ele não conta
    const achados = agora().convidados.filter((g) => passa(g) && (!g.teste || filtro === 'teste' || filtro === 'todos')
      && (!t || igualar(`${g.nome} ${g.pessoas.map((p) => p.nome).join(' ')}`).includes(t) || (numeros.length > 3 && g.whatsapp.includes(numeros))));
    const contam = achados.filter((g) => !g.teste), pessoas = contam.reduce((s, g) => s + (g.resposta === 'vou' ? g.pessoas.length : 0), 0), falta = contam.reduce((s, g) => s + g.conta.falta, 0);
    conta.textContent = achados.length ? [quantos(achados.length, 'resposta', 'respostas'), pessoas && quantasPessoas(pessoas), falta && `faltam ${deCentavos(falta)}`].filter(Boolean).join(', ')
      : t || filtro !== 'todos' ? 'Ninguém por aqui com esse filtro' : 'Ninguém respondeu ainda. Quando alguém confirmar, aparece aqui.';
    lista.replaceChildren(...achados.slice(0, vendo).map((g) => linhaDe(g, abrirConvidado)));
    lista.hidden = !achados.length; destino.hidden = !falta;
    mais.hidden = achados.length <= vendo;
  }
  return {
    raiz: el('div', { classe: 'quem' },
      el('div', { classe: 'filtro' }, el('label', { classe: 'campo-filtro' }, el('span', { classe: 'so-leitor' }, 'Mostrar'), seletor), el('label', { classe: 'campo-filtro' }, procura),
        el('button', { classe: 'botao', type: 'button', click: () => mudarQuemVai(null) }, 'Adicionar alguém')),
      conta, lista, mais, destino,
      el('div', { classe: 'ligacoes' }, ligacao('Baixar em planilha', baixarPlanilha))),
    mudar: mostrar,
  };
}
