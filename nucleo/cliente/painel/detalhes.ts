// A folha de uma confirmação: tudo o que se sabe dela e o que dá para fazer.
import { igualar, mostrarWhatsapp } from '../../compartilhado/casamento.js';
import { deCentavos } from '../../compartilhado/dinheiro.js';
import { deCentavosExato } from '../comum/dinheiro.ts';
import { el } from '../comum/dom.ts';
import { comoChamar } from '../comum/nome.ts';
import { sortear } from '../comum/sortear.ts';
import { assinatura } from './assinatura.ts';
import { abrirFolha, agir, agora, avisar, fecharFolha, lembrarFolha } from './casa.ts';
import type { Convidado, Pagamento } from './dados.ts';
import { botaoDeCopiar, mandar } from './mandar.ts';
import { comoPagou, deOnde, emGrupos, estadoDe, linkDela, mensagensPara, mesmoNumero, operadora, quais, quando, quantosVao, repetidoEm, situacao, venceu } from './palavras.ts';
import { botaoQueEspera, contador, escrito, formulario, ligacao, opcoes, perguntar, selo } from './pecas.ts';
import { mudarQuemVai } from './quem-vai.ts';
import type { Rascunho } from './rascunho.ts';
import { deve, taxaDe } from './somas.ts';

const achar = (codigo: string) => agora().convidados.find((x) => x.codigo === codigo);
export const TUDO_VAI = 'O valor vai inteiro para o restaurante.';

/** O link que oferece o obrigado depois que o dinheiro chega. */
const agradecer = (codigo: string) => ligacao('Agradecer', () => { const g = achar(codigo); if (g) mandar(g, null, mensagensPara(g)[0].valor); });
/** Confirma que o Pix caiu. `depois` cuida da folha, se ela ainda for a mesma. */
export async function recebi(g: Convidado, p: Pagamento, depois: () => void) {
  const { erro, aqui } = await agir('recebi', { codigo: g.codigo, pagamento: p.codigo });
  if (erro) return erro;
  if (aqui()) depois();
  avisar(`Pronto. O lugar de ${comoChamar(g.nome)} já mostra que o valor chegou.`, { link: agradecer(g.codigo) });
}
export const naoChegou = (g: Convidado, p: Pagamento, voltar = () => abrirConvidado(g.codigo)) => perguntar('O Pix não chegou?', `${comoChamar(g.nome)} continua na lista de quem vai, e o valor volta para o que falta receber. Se o Pix aparecer depois, dá para marcar como pago.`, 'Não chegou',
  async () => { const { erro, aqui } = await agir('naoChegou', { codigo: g.codigo, pagamento: p.codigo }, 'Pronto. O valor voltou para o que falta receber.'); if (erro) return erro; if (aqui()) abrirConvidado(g.codigo); }, voltar);
/** Confirmar é dizer à pessoa que o dinheiro chegou: antes, a folha repete de quem é e quanto é. */
export const chegou = (g: Convidado, p: Pagamento) => abrirFolha(`Chegou o Pix de ${g.nome}?`,
  el('p', { classe: 'detalhe-valor' }, el('strong', {}, deCentavosExato(p.total)), el('span', {}, `de ${quais(p)}`)),
  el('p', { classe: 'folha-texto' }, 'Confiram no banco o valor e o código ', el('b', { classe: 'junto' }, emGrupos(p.codigo)), `, no campo Identificador. A página de ${comoChamar(g.nome)} muda na hora. ${TUDO_VAI}`),
  el('div', { classe: 'acoes' }, botaoQueEspera('Recebi', () => recebi(g, p, fecharFolha)), el('button', { classe: 'botao botao-claro', type: 'button', click: fecharFolha }, 'Voltar')));

/** O valor chegou por fora do site, e o casal anota de quantas pessoas foi. */
export function marcarPago(g: Convidado, antes: Rascunho | null = null) {
  const { valor, crianca } = agora().ajustes, { adultos, criancas } = g.conta.cobrarDe, comCrianca = criancas > 0 && crianca.valor > 0, tentativa = antes?.tentativa ?? sortear();
  const quer = { adultos, criancas: comCrianca ? criancas : 0 }, total = () => quer.adultos * valor + quer.criancas * crianca.valor;
  const conta = el('p', { classe: 'nota', role: 'status' }), contar = () => { conta.textContent = total() ? `${deCentavos(total())}, pelo valor de hoje. ${TUDO_VAI}` : 'Escolham pelo menos uma pessoa'; };
  contar();
  abrirFolha(`${comoChamar(g.nome)} passou o valor`, formulario('Marcar como pago', async (d) => {
    if (!total()) return 'Escolham pelo menos uma pessoa';
    const { erro, aqui } = await agir('pagou', { codigo: g.codigo, ...quer, esperado: total(), como: escrito(d, 'como'), tentativa });
    if (erro) return erro;
    if (aqui()) abrirConvidado(g.codigo);
    avisar(`Anotado: ${deCentavos(total())} de ${comoChamar(g.nome)}`, { link: agradecer(g.codigo) });
  },
    opcoes('como', 'Como foi', [
      { valor: 'pix', texto: 'Pix', nota: 'Caiu na conta de vocês' }, { valor: 'dinheiro', texto: 'Dinheiro', nota: 'Está com vocês' },
      { valor: 'restaurante', texto: 'Direto no restaurante', nota: 'Não passa por vocês' }], 'pix'),
    adultos > 0 && contador('adultos', comCrianca ? 'Adultos' : 'Quantas pessoas', adultos, 0, adultos, (n) => { quer.adultos = n; contar(); }),
    comCrianca && contador('criancas', 'Crianças', criancas, 0, criancas, (n) => { quer.criancas = n; contar(); }),
    conta), el('div', { classe: 'ligacoes' }, ligacao('Voltar', () => abrirConvidado(g.codigo))));
  lembrarFolha({ tipo: 'pago', id: g.codigo, tentativa }, antes);
}

/** O que passou a mais voltou para a pessoa por fora do site. Dizer duas vezes mostraria dinheiro que não saiu: a folha repete quanto e o servidor confere. */
const devolvemos = (g: Convidado) => perguntar(`Vocês devolveram ${deCentavos(g.conta.sobra)}?`, `Marquem só depois de mandar o valor de volta para ${comoChamar(g.nome)}. Ele sai do que já chegou.`, 'Já devolvemos',
  async () => { const { erro, aqui } = await agir('devolvi', { codigo: g.codigo, valor: g.conta.sobra }, 'A devolução está anotada'); if (erro) return erro; if (aqui()) abrirConvidado(g.codigo); }, () => abrirConvidado(g.codigo));

/** O que está acontecendo, quando a situação sozinha não explica. */
function explicar(g: Convidado) {
  const { conta } = g, quem = comoChamar(g.nome), porOnde = g.pagamentos.filter((p) => p.estado === 'pago').map(operadora).find(Boolean);
  const l: (string | false)[] = [
    g.teste && 'Esta confirmação é de teste. Ela não entra em nenhuma soma nem na planilha.',
    g.situacao === 'nao' && conta.sobra > 0 && `Já tinha pagado ${deCentavos(conta.sobra)} e avisou que não vai. Combinem a devolução.`,
    g.situacao === 'semEscolha' && 'Confirmou a presença e ainda não disse como prefere acertar o valor.',
    g.situacao === 'agora' && 'Escolheu pagar pelo site e não terminou. Se o valor chegou de outro jeito, marquem como pago.',
    g.situacao === 'depois' && (venceu(g) ? 'O mês combinado já passou. Vale chamar e combinar de novo.' : 'O valor cobrado vai ser o do dia em que a pessoa pagar.'),
    g.situacao === 'dia' && 'Combinou de pagar no dia, direto no restaurante. Não passa por vocês.',
    g.situacao === 'analise' && 'A pessoa pagou, e quem recebe segurou o valor para uma conferência. O resultado aparece aqui sozinho.',
    g.situacao === 'parte' && `Já passou ${deCentavos(conta.pago)}. Falta o valor de ${quais(conta.faltam)}.`,
    g.situacao !== 'nao' && conta.sobra > 0 && `Pagou ${deCentavos(conta.sobra)} a mais do que precisa para quem vai. Combinem a devolução.`,
    conta.sobra > 0 && !!porOnde && `Se a devolução for pelo ${porOnde}, ela aparece aqui sozinha. Se for de outro jeito, toquem em Já devolvemos.`,
    conta.reajuste.valor > 0 && `Pagou quando o valor era menor e está quitado. A diferença para o valor de hoje é de ${deCentavos(conta.reajuste.valor)}.`,
    !!g.reconfirmouEm && g.resposta === 'vou' && `${quem} confirmou de novo ${quando(g.reconfirmouEm)}.`,
    !!g.pediramEm && `Vocês chamaram ${quem} ${quando(g.pediramEm)}.`,
  ];
  return l.filter((t): t is string => !!t).map((t) => el('p', { classe: 'folha-texto' }, t));
}
const secao = (titulo: string, ...corpo: (Node | false | null)[]) => el('section', { classe: 'parte' }, el('h3', {}, titulo), ...corpo);

function umPagamento(g: Convidado, p: Pagamento) {
  const quem = operadora(p), pelaMao = !quem, pago = p.estado === 'pago', em = p.pagoEm ?? p.avisouEm ?? p.criadoEm;
  const fazer = async (acao: string, feito: string) => { const { erro, aqui } = await agir(acao, { codigo: g.codigo, pagamento: p.codigo }, feito); if (erro) return erro; if (aqui()) abrirConvidado(g.codigo); };
  return el('li', { classe: 'pagamento' },
    el('b', {}, deCentavos(p.valor)), selo(estadoDe(p)),
    el('span', {}, `${comoPagou(p)}, de ${quais(p)}, ${quando(em)}`),
    p.total !== p.valor && el('span', {}, `Com a taxa do cartão, a pessoa pagou ${deCentavosExato(p.pagou ?? p.total)}`),
    p.teste && !g.teste && el('span', {}, 'Feito em conta de teste. Não é dinheiro de verdade e não conta.'),
    pago && p.diferenca !== 0 && el('span', {}, p.diferenca < 0 ? `Já devolvemos ${deCentavos(-p.diferenca)}` : `Chegaram ${deCentavos(p.diferenca)} a mais neste pagamento`),
    pago && p.recebido !== null && taxaDe(p) > 0 && el('span', {}, `Depois da taxa do ${quem || 'banco'}, chegaram ${deCentavosExato(p.recebido)}`),
    pago && p.devolvido > 0 ? botaoQueEspera('Desfazer a devolução', () => fazer('desfazer', 'A devolução foi desfeita'), 'ligacao') : pago && pelaMao && botaoQueEspera('Desfazer', () => fazer('desfazer', 'O pagamento foi desfeito'), 'ligacao'),
    p.estado === 'cancelado' && p.meio === 'pix' && botaoQueEspera('O Pix apareceu', () => recebi(g, p, () => abrirConvidado(g.codigo)), 'ligacao'),
    !!quem && botaoQueEspera(`Conferir no ${quem}`, () => fazer('conferir', `Conferido agora no ${quem}`), 'ligacao'));
}
function pagamentos(g: Convidado) {
  const parou = (p: Pagamento) => p.estado === 'cancelado' || (p.estado === 'aberto' && !p.espera), valem = g.pagamentos.filter((p) => !parou(p)), outros = g.pagamentos.filter(parou);
  const lista = (l: Pagamento[]) => el('ul', { classe: 'pagamentos' }, ...[...l].reverse().map((p) => umPagamento(g, p)));
  if (!g.pagamentos.length) return null;
  return secao('Pagamentos', !!valem.length && lista(valem),
    !!outros.length && (valem.length ? el('details', {}, el('summary', { classe: 'ligacao' }, 'Ver os que não terminaram'), lista(outros)) : lista(outros)));
}

function conferir(g: Convidado) {
  const p = g.pagamentos.findLast((x) => x.estado === 'avisado');
  if (!p) return null;
  return el('div', { classe: 'retalho' },
    el('p', { classe: 'retalho-topo' }, el('b', {}, 'Vejam se o Pix chegou'), el('strong', {}, deCentavosExato(p.total))),
    el('p', { classe: 'retalho-codigo' }, `Avisou ${quando(p.avisouEm ?? p.criadoEm)}. No comprovante, o código é `, el('b', {}, emGrupos(p.codigo))),
    el('div', { classe: 'dois' }, el('button', { classe: 'botao', type: 'button', click: () => chegou(g, p) }, 'Recebi'), el('button', { classe: 'botao botao-claro', type: 'button', click: () => naoChegou(g, p) }, 'Não chegou')));
}

async function tirar(g: Convidado) {
  const { erro, aqui } = await agir('tirar', { codigo: g.codigo });
  if (erro) return erro;
  if (aqui()) fecharFolha();
  avisar(`${comoChamar(g.nome)} saiu da lista`, { link: ligacao('Desfazer', async () => { const r = await agir('devolver', { codigo: g.codigo }, `${comoChamar(g.nome)} voltou para a lista`); if (r.erro) avisar(r.erro, { erro: true }); }) });
}

export function abrirConvidado(codigo: string) {
  const g = achar(codigo);
  if (!g) return fecharFolha();
  const vai = g.resposta === 'vou', { conta } = g, iguais = mesmoNumero(g, agora()), xara = g.teste || iguais.length ? undefined : repetidoEm(g, agora()), assinou = assinatura(g.assinatura || (g.antes.assinatura ?? ''), g.nome);
  const falta = deve(g), podeMarcar = conta.cobrar > 0, fazer = async (acao: string, dados: Record<string, unknown>, feito: string) => { const { erro, aqui } = await agir(acao, { codigo, ...dados }, feito); if (erro) return erro; if (aqui()) abrirConvidado(codigo); };
  const nota = el('textarea', { name: 'nota', rows: 2, maxlength: 1000, placeholder: 'Só vocês dois veem' });
  nota.value = g.nota;
  abrirFolha(g.nome,
    el('p', { classe: 'detalhe-oque' }, vai ? `${quantosVao(g)}, ${deOnde(g)}` : `Respondeu ${deOnde(g)}`),
    el('p', { classe: 'detalhe-valor' }, falta ? el('strong', {}, `Falta ${deCentavos(conta.falta)}`) : vai && conta.pago > 0 && el('strong', {}, deCentavos(conta.pago)), selo(situacao(g))),
    ...explicar(g),
    conferir(g),
    el('div', { classe: 'acoes' },
      el('button', { classe: g.situacao === 'conferir' ? 'botao botao-claro' : 'botao', type: 'button', click: () => mandar(g) }, 'Chamar no WhatsApp'),
      vai && podeMarcar && el('button', { classe: 'botao botao-claro', type: 'button', click: () => marcarPago(g) }, 'Marcar como pago'),
      conta.sobra > 0 && el('button', { classe: 'botao botao-claro', type: 'button', click: () => devolvemos(g) }, 'Já devolvemos')),
    falta && g.situacao !== 'dia' && el('p', { classe: 'nota' }, TUDO_VAI),
    !!iguais.length && el('p', { classe: 'alerta' }, `Mesmo número de ${iguais.map((x) => x.nome).join(' e de ')}. Se for a mesma pessoa, tirem uma das duas. `, ligacao(`Ver ${comoChamar(iguais[0].nome)}`, () => abrirConvidado(iguais[0].codigo))),
    !!xara && el('p', { classe: 'alerta' }, `${igualar(xara.g.nome) === igualar(xara.nome) ? `Há outra confirmação de ${xara.nome}${xara.g.resposta === 'vou' ? '' : ', que avisou que não vai'}` : `${xara.nome} também está na confirmação de ${xara.g.nome}`}. Se for a mesma pessoa, deixem em uma só. `, ligacao(`Ver a de ${comoChamar(xara.g.nome)}`, () => abrirConvidado(xara.g.codigo))),
    !!g.recado && el('p', { classe: 'detalhe-recado' }, g.recado),
    assinou,
    !!g.antes.recado && g.antes.recado !== g.recado && secao('Antes tinha escrito', el('p', { classe: 'detalhe-recado' }, g.antes.recado)),
    secao(vai ? 'Quem vai' : 'Quem respondeu',
      el('ul', { classe: 'nomes' }, ...(vai ? g.pessoas : [{ nome: g.nome, crianca: false }]).map((p) => el('li', {}, p.nome, p.crianca && el('span', { classe: 'etiqueta' }, 'criança')))),
      el('p', { classe: 'nota' }, g.whatsapp ? `WhatsApp ${mostrarWhatsapp(g.whatsapp)}` : 'Sem WhatsApp anotado'),
      ligacao(vai ? 'Mudar quem vai' : 'Mudar a resposta', () => mudarQuemVai(g))),
    pagamentos(g),
    secao('Nossa nota', formulario('Guardar a nota', (d) => fazer('nota', { nota: escrito(d, 'nota') }, 'Nota guardada'), el('label', { classe: 'campo' }, el('span', { classe: 'so-leitor' }, 'Nossa nota'), nota))),
    secao('O que já aconteceu', el('ul', { classe: 'historia-dela' }, ...[...g.historico].reverse().map((h) => el('li', {}, el('span', {}, h.texto), el('small', {}, quando(h.quando)))))),
    el('div', { classe: 'ligacoes' },
      botaoDeCopiar('Copiar o link da pessoa', () => linkDela(g)),
      botaoQueEspera(g.teste ? 'Não é teste' : 'Marcar como teste', () => fazer('teste', { sim: !g.teste }, g.teste ? 'Voltou a contar nas somas' : 'Marcada como teste. Não entra nas somas.'), 'ligacao'),
      conta.pago + conta.sobra > 0
        ? ligacao('Tirar da lista', () => perguntar(`Tirar ${comoChamar(g.nome)} da lista?`, `Esta confirmação já tem ${deCentavos(conta.pago)} pagos. O valor também sai das somas, mas o dinheiro continua com vocês.`, 'Tirar', () => tirar(g), () => abrirConvidado(codigo)), 'ligacao perigo')
        : botaoQueEspera('Tirar da lista', () => tirar(g), 'ligacao perigo')));
  lembrarFolha({ tipo: 'convidado', id: codigo });
}
