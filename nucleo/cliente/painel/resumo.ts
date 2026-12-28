// A primeira aba: quantas pessoas vão, quem ainda precisa passar o valor e em que pé está o dinheiro.
import { quantasPessoas } from '../../compartilhado/casamento.js';
import { deCentavos } from '../../compartilhado/dinheiro.js';
import { el } from '../comum/dom.ts';
import { fecharFolha, type Vista } from './casa.ts';
import { mostrarSo } from './convidados.ts';
import type { Convidado, Pagamento, Painel } from './dados.ts';
import { deCentavosExato } from '../comum/dinheiro.ts';
import { abrirConvidado, chegou, naoChegou } from './detalhes.ts';
import { emGrupos, esteMes, diaInteiro, maiuscula, mesCurto, quais, quando, quantos, situacao } from './palavras.ts';
import { ligacao, selo } from './pecas.ts';
import { mudarQuemVai } from './quem-vai.ts';
import { paraCobrar, somar, type Somas } from './somas.ts';

const NS = 'http://www.w3.org/2000/svg', PONTOS = 48;
/** A costura em volta do número: fecha a volta conforme as pessoas acertam o valor. `parte` vai de 0 a 1. */
function costura(parte: number) {
  const feitos = parte >= 1 ? PONTOS : parte > 0 ? Math.min(PONTOS - 1, Math.max(1, Math.round(parte * PONTOS))) : 0;
  const svg = document.createElementNS(NS, 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 720 780', class: 'pontos', 'aria-hidden': 'true' })) svg.setAttribute(k, v);
  for (const [classe, tracos] of [['falta', '5.4 4.6'], ...(feitos ? [['feito', `${Array(feitos).fill('5.4 4.6').join(' ')} 0 ${(PONTOS - feitos) * 10}`]] : [])]) {
    const c = document.createElementNS(NS, 'circle');
    for (const [k, v] of Object.entries({ class: classe, cx: 360, cy: 408, r: 272, pathLength: PONTOS * 10, 'stroke-dasharray': tracos, transform: 'rotate(-90 360 408)' })) c.setAttribute(k, String(v));
    svg.append(c);
  }
  return svg;
}
/** Conta do número antigo até o novo: é a hora boa de quem está olhando o painel. */
function contar(onde: HTMLElement, de: number, ate: number) {
  if (de < 0 || de === ate || matchMedia('(prefers-reduced-motion: reduce)').matches) { onde.textContent = String(ate); return; }
  const inicio = performance.now(), dura = 900;
  const passo = (t: number) => {
    const k = Math.min(1, (t - inicio) / dura);
    onde.textContent = String(Math.round(de + (ate - de) * (1 - (1 - k) ** 3)));
    if (k < 1 && onde.isConnected) requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}

/** O que o casal precisa saber antes de olhar os números. */
export function alertas(p: Painel) {
  const { valendo, ajustes, mercadoPago: mp, asaas, deFora } = p, noAsaas = !!valendo.pix && ajustes.pix.modo === 'asaas', algum = !!valendo.pix || !!valendo.cartao;
  const l: (string | false)[] = [
    deFora > 0 && `São tantas confirmações que ${deFora === 1 ? 'uma não aparece' : `${deFora} não aparecem`} aqui nem nas somas. A planilha tem todas.`,
    ajustes.formas.agora && !algum && 'Ninguém consegue pagar pelo site ainda: falta ligar o Pix. Por enquanto, quem confirma só combina de passar o valor depois. Liguem em Ajustes.',
    !ajustes.aberta && 'As confirmações estão fechadas: quem abre o convite vê tudo, mas não consegue responder. Dá para abrir em Ajustes.',
    ajustes.aberta && !valendo.aberta && `O prazo para confirmar acabou em ${diaInteiro(ajustes.ate)}. Se quiserem receber mais respostas, mudem a data em Ajustes.`,
    ajustes.cartao.ligado && !!mp.erro && `${mp.erro}. Enquanto isso, o cartão pode falhar.`,
    ajustes.cartao.ligado && mp.teste && 'O Mercado Pago está ligado com uma conta de teste. Nenhum pagamento feito por ele é de verdade.',
    noAsaas && !!asaas.erro && `${asaas.erro}. Enquanto isso, o Pix pode falhar.`,
    noAsaas && asaas.teste && 'O Asaas está ligado com uma chave de teste. Nenhum Pix pago por ele é de verdade.',
    noAsaas && !!asaas.gratis && asaas.usados !== null && asaas.usados >= asaas.gratis && `Os ${asaas.gratis} Pix sem taxa deste mês já foram usados no Asaas. Até o mês virar, ele desconta ${asaas.taxa ? deCentavosExato(asaas.taxa) : 'a taxa dele'} de cada um.`,
  ];
  return l.filter((t): t is string => !!t).map((t) => el('p', { classe: 'alerta' }, t));
}

const ir = (filtro: string, texto: string) => el('a', { classe: 'ligacao', href: '#convidados', click: () => mostrarSo(filtro) }, texto);
const bloco = (titulo: string, ...corpo: (Node | false | null)[]) => el('section', { classe: 'bloco' }, el('h2', {}, titulo), ...corpo);

const devedor = (g: Convidado) => el('li', {}, el('button', { classe: 'devedor', type: 'button', click: () => abrirConvidado(g.codigo) },
  el('b', {}, g.nome), el('strong', {}, deCentavos(g.conta.falta)), selo(situacao(g)), el('span', {}, quantasPessoas(g.pessoas.length))));
const NA_FRENTE = 5;
/** A segunda coisa que o casal quer saber: quem falta. */
function quemFalta(p: Painel, s: Somas) {
  const l = paraCobrar(p.convidados, esteMes()), conferir = s.conferir.confirmacoes, sobra = l.length - NA_FRENTE;
  if (!l.length) return !s.vao.pessoas ? null : bloco('Quem falta passar o valor',
    el('p', { classe: 'bloco-nota' }, conferir ? 'Só falta conferir os Pix que já avisaram.' : s.dia.confirmacoes ? 'Só falta quem combinou de pagar no dia.' : 'Todo mundo já passou o valor.'));
  const quanto = l.reduce((t, g) => t + g.conta.falta, 0);
  return bloco('Quem falta passar o valor',
    el('p', { classe: 'bloco-nota' }, `${deCentavos(quanto)} de ${quantasPessoas(l.reduce((t, g) => t + g.conta.faltam.adultos + g.conta.faltam.criancas, 0))}. Toquem no nome para chamar no WhatsApp.`),
    el('ul', { classe: 'devedores' }, ...l.slice(0, sobra === 1 ? NA_FRENTE + 1 : NA_FRENTE).map(devedor)),
    sobra > 1 && ir('falta', `Ver todos os ${l.length}`));
}

const cartaDeConferir = (g: Convidado, p: Pagamento) => el('li', { classe: 'retalho' },
  el('p', { classe: 'retalho-topo' }, el('b', {}, g.nome), el('strong', {}, deCentavosExato(p.total))),
  el('p', { classe: 'retalho-oque' }, `De ${quais(p)}, avisou ${quando(p.avisouEm ?? p.criadoEm)}`),
  el('p', { classe: 'retalho-codigo' }, 'Código ', el('b', {}, emGrupos(p.codigo))),
  el('div', { classe: 'dois' },
    el('button', { classe: 'botao', type: 'button', click: () => chegou(g, p) }, 'Recebi'),
    el('button', { classe: 'botao botao-claro', type: 'button', click: () => naoChegou(g, p, fecharFolha) }, 'Não chegou')));
function vejamSeChegou(p: Painel) {
  const desde = (x: Pagamento) => Date.parse(x.avisouEm ?? x.criadoEm);
  // quem espera há mais tempo vem primeiro
  const l = p.convidados.filter((g) => !g.teste).flatMap((g) => g.pagamentos.filter((x) => x.estado === 'avisado').map((x) => [g, x] as const)).sort(([, a], [, b]) => desde(a) - desde(b));
  return !!l.length && bloco('Vejam se o Pix chegou', el('p', { classe: 'bloco-nota' }, 'Estas pessoas avisaram que fizeram o Pix. Procurem no banco pelo valor e pelo código.'), el('ul', { classe: 'retalhos' }, ...l.map(([g, x]) => cartaDeConferir(g, x))));
}

/** Uma linha com nome, número e a barra que mostra o tamanho dela perto das outras. */
function trilha(nome: string, numero: string, parte: number, nota = '', filtro = '') {
  const fio = el('span', { classe: 'fio' });
  fio.style.setProperty('--parte', String(parte));
  const dentro = [el('b', {}, nome), el('strong', {}, numero), el('span', { classe: 'trilho', 'aria-hidden': 'true' }, parte > 0 && fio), nota && el('small', {}, nota)];
  return el('li', {}, filtro ? el('a', { classe: 'caminho', href: '#convidados', click: () => mostrarSo(filtro) }, ...dentro) : el('div', { classe: 'caminho' }, ...dentro));
}
function comoEsta(s: Somas) {
  const linhas: [string, { pessoas: number; confirmacoes: number }, string, string][] = [
    ['Já pagaram', s.pagos, 'pagos', ''], ['Para conferir', s.conferir, 'conferir', ''], ['Pagaram uma parte', s.parte, 'parte', ''],
    ['Vão passar depois', s.depois, 'depois', ''], ['Pagam no dia', s.dia, 'dia', 'direto no restaurante'], ['Ainda não escolheram', s.semEscolha, 'semEscolha', ''],
  ];
  const maior = Math.max(1, ...linhas.map(([, g]) => g.pessoas));
  // as três respostas de sempre aparecem mesmo zeradas; as outras, só quando existem
  return bloco('Como cada um vai acertar', el('ul', { classe: 'caminhos' },
    ...linhas.filter(([, g, f]) => g.pessoas || ['pagos', 'depois', 'semEscolha'].includes(f)).map(([nome, g, filtro, nota]) => trilha(nome, g.pessoas ? quantasPessoas(g.pessoas) : 'ninguém', g.pessoas / maior, nota, g.pessoas ? filtro : ''))),
  s.naoVao > 0 && ir('nao', s.naoVao === 1 ? '1 pessoa avisou que não vai' : `${s.naoVao} avisaram que não vão`));
}
function dinheiro(p: Painel, s: Somas) {
  const linha = (rotulo: string, valor: string, nota = '') => el('div', {}, el('dt', {}, rotulo, nota && el('small', {}, nota)), el('dd', {}, valor)), { valor, crianca } = p.ajustes;
  return bloco('O dinheiro do rodízio',
    el('dl', { classe: 'contas-da-festa' },
      linha('Já chegou', deCentavos(s.chegou), s.pagoLa ? `${deCentavos(s.pagoLa)} direto no restaurante` : ''),
      linha('Falta receber', deCentavos(s.falta.valor), s.faltaNoDia ? `${deCentavos(s.faltaNoDia)} vão ser pagos no dia, no restaurante` : ''),
      linha('Valor de hoje', deCentavos(valor), `por pessoa${crianca.ate ? `. Criança até ${crianca.ate} anos ${crianca.valor ? `paga ${deCentavos(crianca.valor)}` : 'não paga'}` : ''}`),
      linha('Para passar ao restaurante', deCentavos(s.repassar), 'quando todo mundo acertar com vocês')),
    el('p', { classe: 'nota' }, 'Todo o valor vai para o restaurante. Nada fica com vocês.'),
    s.reajuste.valor > 0 && el('p', { classe: 'nota' }, `Quem pagou com o valor antigo: ${quantasPessoas(s.reajuste.pessoas)}, diferença de ${deCentavos(s.reajuste.valor)}.`),
    s.taxas > 0 && el('p', { classe: 'nota' }, `As taxas dos pagamentos pelo site descontaram ${deCentavosExato(s.taxas)}.`),
    ...s.sobras.map((g) => el('p', { classe: 'nota' }, `${g.resposta === 'vou' ? `${g.nome} pagou ${deCentavos(g.conta.sobra)} a mais.` : `${g.nome} não vai mais e já tinha pagado ${deCentavos(g.conta.sobra)}.`} `, ligacao('Ver', () => abrirConvidado(g.codigo)))));
}
function porMes(s: Somas) {
  if (!s.meses.length) return null;
  const maior = Math.max(...s.meses.map((m) => m.valor)), agora = esteMes();
  return bloco('A receber por mês', el('ul', { classe: 'caminhos' },
    ...s.meses.map((m) => trilha(maiuscula(mesCurto(m.mes)), deCentavos(m.valor), m.valor / maior, `${quantasPessoas(m.pessoas)}${m.mes < agora ? ', já passou' : m.mes === agora ? ', este mês' : ''}`, `mes-${m.mes}`))));
}
function deQueSite(s: Somas) {
  const l: [string, { pessoas: number; confirmacoes: number }, string][] = [['Pelo Save the Date', s.noSaveTheDate, 'save-the-date'], ['Pelo convite', s.noConvite, 'convite'], ['Anotados por vocês', s.porNos, 'nos']];
  const maior = Math.max(1, ...l.map(([, g]) => g.pessoas));
  return bloco('Por onde confirmaram', el('ul', { classe: 'caminhos' }, ...l.filter(([, g], i) => i < 2 || g.pessoas).map(([nome, g, f]) => trilha(nome, g.pessoas ? quantasPessoas(g.pessoas) : 'ninguém', g.pessoas / maior, '', g.pessoas ? f : ''))),
    s.nosDois.pessoas > 0 && el('p', { classe: 'nota' }, s.nosDois.confirmacoes === 1 ? `Quem confirmou nos dois conta nas duas linhas, mas uma vez só no total: ${quantasPessoas(s.nosDois.pessoas)}.` : `${maiuscula(quantasPessoas(s.nosDois.pessoas))} confirmaram nos dois. Contam nas duas linhas, mas uma vez só no total.`));
}
/** Enquanto ninguém confirmou, o caminho até a primeira resposta. */
function comecar(p: Painel) {
  const passo = (feito: boolean, texto: string, ...resto: (Node | string)[]) => el('li', { classe: feito ? 'feito' : '' }, el('b', { classe: 'passo-titulo' }, texto), feito && el('span', { classe: 'so-leitor' }, ' (feito)'), ...resto);
  return bloco('Antes de mandar o convite', el('ol', { classe: 'passos' },
    passo(p.ajustes.valor > 0, 'Conferir o valor', el('span', {}, `Hoje está em ${deCentavos(p.ajustes.valor)} por pessoa. Dá para mudar em `, el('a', { href: '#ajustes' }, 'Ajustes'), '.')),
    passo(!!p.valendo.pix, 'Ligar o Pix', el('span', {}, 'Em ', el('a', { href: '#ajustes' }, 'Ajustes'), ', escolham para onde vai o valor de quem paga pelo site.')),
    passo(false, 'Fazer uma confirmação de teste', el('span', {}, 'Confirmem pelo site e marquem como teste aqui. Ela não entra nas somas.')),
    passo(false, 'Mandar para os convidados', el('span', {}, 'Em ', el('a', { href: '#convite' }, 'Convite'), ', cada pessoa recebe o dela com o nome.'))));
}

export function resumo(): Vista {
  const numero = el('strong', { classe: 'medida-valor' }), nome = el('span', {}), nota = el('span', { classe: 'medida-nota' }), aro = el('span', { classe: 'bastidor' });
  const parte = el('p', { classe: 'medida-parte' }), topo = el('div', { classe: 'alertas' }), lado = el('div', { classe: 'resumo-lado' });
  const raiz = el('div', { classe: 'resumo' }, topo,
    el('section', { classe: 'medida', 'aria-label': 'Quantas pessoas vão' }, aro, el('p', { classe: 'medida-texto' }, numero, nome, nota), parte), lado);
  let antes = -1, desenhada = -1;
  return {
    raiz,
    mudar(p) {
      const s = somar(p), fracao = s.vao.pessoas ? s.acertadas / s.vao.pessoas : 0;
      topo.replaceChildren(...alertas(p));
      contar(numero, antes, s.vao.pessoas); antes = s.vao.pessoas;
      nome.textContent = s.vao.pessoas === 1 ? 'pessoa vai' : 'pessoas vão';
      nota.textContent = s.vao.confirmacoes ? `em ${quantos(s.vao.confirmacoes, 'confirmação', 'confirmações')}${s.criancas ? `, com ${quantos(s.criancas, 'criança', 'crianças')}` : ''}` : 'a lista está só começando';
      if (desenhada !== fracao) { desenhada = fracao; aro.replaceChildren(costura(fracao)); }
      parte.textContent = s.vao.pessoas ? `${s.acertadas} de ${s.vao.pessoas} já ${s.acertadas === 1 ? 'acertou' : 'acertaram'} o valor` : '';
      lado.replaceChildren(...(s.vao.confirmacoes || s.naoVao
        ? [quemFalta(p, s), vejamSeChegou(p), comoEsta(s), dinheiro(p, s), porMes(s), deQueSite(s)]
        : [comecar(p), el('div', { classe: 'ligacoes' }, ligacao('Adicionar quem já avisou', () => mudarQuemVai(null)))]).filter((n): n is HTMLElement => !!n));
    },
  };
}
