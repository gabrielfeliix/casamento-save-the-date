// Ajustes: o valor do rodízio, as confirmações, o Pix, o cartão e a cópia dos dados.
import { CASAMENTO } from '../../compartilhado/casamento.js';
import { deCentavos } from '../../compartilhado/dinheiro.js';
import { deCentavosExato, emCentavos, lerReais } from '../comum/dinheiro.ts';
import { el } from '../comum/dom.ts';
import { qr } from '../comum/qr.ts';
import { abrirFolha, agir, agora, temDados, type Vista } from './casa.ts';
import { baixarPlanilha } from './convidados.ts';
import type { Painel } from './dados.ts';
import { botaoDeCopiar } from './mandar.ts';
import { diaInteiro, porCento } from './palavras.ts';
import { botaoQueEspera, campo, escolha, escrito, formulario, interruptor, opcoes } from './pecas.ts';
import { acompanhar, esquecerRascunhos, lerRascunho } from './rascunho.ts';

const titulo = (texto: string, ligado?: boolean, sim = 'ligado', nao = 'desligado') => el('h2', {}, texto, ' ', ligado !== undefined && el('span', { classe: `estado${ligado ? ' ligado' : ''}` }, ligado ? sim : nao));
export const passos = (...l: (string | Node)[][]) => el('ol', { classe: 'passos' }, ...l.map((x) => el('li', {}, ...x)));
const b = (t: string) => el('b', {}, t);
const fora = (href: string, texto: string) => el('a', { href, target: '_blank', rel: 'noopener' }, texto);

const TIPOS = [['aleatoria', 'Chave aleatória'], ['cpf', 'CPF'], ['celular', 'Celular'], ['email', 'E-mail'], ['cnpj', 'CNPJ']] as const;
const EXEMPLO: Record<string, string> = { aleatoria: '123e4567-e89b-12d3-a456-426614174000', cpf: '000.000.000-00', celular: '84 99999 0000', email: 'nome@exemplo.com', cnpj: '00.000.000/0000-00' };

/**
 * Cada parte dos ajustes se redesenha quando o que é dela muda, e nunca por cima do que alguém está escrevendo.
 * `salvar` manda o que está na tela e depois mostra como ficou guardado.
 */
interface Parte { raiz: HTMLElement; mudar(p: Painel): void; mexida(): boolean; salvar(acao: string, dados: Record<string, unknown>, feito: string): Promise<string> }
function parte(id: string, dela: (p: Painel) => unknown, desenhar: (p: Painel, eu: Parte) => (Node | false)[]): Parte {
  const raiz = el('section', { classe: 'bloco' });
  let cara = '', toques = 0, guardados = 0, caderno: ReturnType<typeof acompanhar> | null = null;
  raiz.addEventListener('input', () => { toques++; });
  const eu: Parte = {
    raiz, mexida: () => toques !== guardados,
    mudar(p) {
      const nova = JSON.stringify(dela(p));
      if (nova === cara || eu.mexida()) return;
      cara = nova;
      raiz.replaceChildren(...desenhar(p, eu).filter((n): n is Node => !!n));
      // só na primeira vez: repõe o que estava escrito quando o aparelho descartou a página
      caderno ??= acompanhar(raiz, `ajustes-${id}`, { tipo: id, id: null }, lerRascunho(`ajustes-${id}`));
    },
    async salvar(acao, dados, feito) {
      const ate = toques, { erro } = await agir(acao, dados, feito);
      // continuou escrevendo enquanto salvava: o que está na tela ainda não foi guardado
      if (erro || toques !== ate) return erro;
      const focava = raiz.contains(document.activeElement);
      guardados = toques; cara = ''; caderno?.limpar();
      eu.mudar(agora());
      if (focava) raiz.querySelector<HTMLElement>('[type=submit]')?.focus({ preventScroll: true });
      return '';
    },
  };
  return eu;
}
/** Vai só o que mudou: salvar o valor não desfaz a data que o outro acabou de mudar. */
const soOQueMudou = (novo: Record<string, unknown>, antes: Record<string, unknown>) => Object.fromEntries(Object.entries(novo).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(antes[k])));
const dinheiro = (nome: string, centavos: number) => { const c = el('input', { name: nome, type: 'text', inputmode: 'decimal', autocomplete: 'off', maxlength: 14, placeholder: 'R$ 119' }); c.value = deCentavos(centavos); return c; };
const dia = (nome: string, valor: string) => { const c = el('input', { name: nome, type: 'date', max: CASAMENTO.dia }); c.value = valor; return c; };

const rodizio = () => parte('rodizio', (p) => [p.ajustes.valor, p.ajustes.crianca, p.ajustes.formas, p.ajustes.prazo, p.valendo], (p, eu) => {
  const a = p.ajustes, comPix = !!p.valendo.pix || !!p.valendo.cartao, valorDela = campo('Quanto a criança paga', dinheiro('criancaValor', a.crianca.valor), 'Se não paga, escrevam 0');
  const ate = escolha('criancaAte', [['0', 'Todo mundo paga o mesmo'], ...Array.from({ length: 12 }, (_, i) => [String(i + 1), i ? `Até ${i + 1} anos` : 'Até 1 ano'] as const)], String(a.crianca.ate), (v) => { valorDela.hidden = v === '0'; });
  valorDela.hidden = !a.crianca.ate;
  return [titulo('O rodízio'), el('p', { classe: 'bloco-nota' }, 'O valor que o restaurante cobra por pessoa, e vai inteiro para ele. Quem já pagou continua quitado, mesmo que suba.'),
    formulario('Salvar', async (d) => {
      const valor = emCentavos(lerReais(escrito(d, 'valor'))), idade = Number(escrito(d, 'criancaAte')), dela = idade ? emCentavos(lerReais(escrito(d, 'criancaValor'))) : a.crianca.valor;
      if (!(valor > 0)) return 'Escrevam o valor por pessoa, como 119 ou 119,90';
      if (Number.isNaN(dela)) return 'Escrevam quanto a criança paga. Se não paga, escrevam 0.';
      return eu.salvar('geral', soOQueMudou({ valor, crianca: { ate: idade, valor: dela }, formas: { agora: d.has('agora'), depois: d.has('depois'), dia: d.has('dia') }, prazo: escrito(d, 'prazo') }, a as unknown as Record<string, unknown>), 'Salvo. Já está valendo nos dois sites.');
    },
      campo('Valor por pessoa', dinheiro('valor', a.valor)), campo('Criança', ate), valorDela,
      el('fieldset', { classe: 'grupo' }, el('legend', { classe: 'legenda' }, 'Como cada um pode acertar'),
        interruptor('agora', 'Pagar pelo site', comPix ? 'Na hora de confirmar ou depois, pelo link da pessoa' : 'Só aparece depois que o Pix ou o cartão estiver ligado', a.formas.agora),
        interruptor('depois', 'Passar o valor depois', 'A pessoa escolhe o mês e vocês chamam no WhatsApp', a.formas.depois),
        interruptor('dia', 'Pagar no dia', 'Direto no restaurante', a.formas.dia)),
      campo('Até quando passar o valor', dia('prazo', a.prazo), a.prazo ? '' : 'Sem data, os meses vão até setembro de 2027'))];
});

const confirmacoes = () => parte('confirmacoes', (p) => [p.ajustes.aberta, p.ajustes.ate, p.ajustes.maximo, p.valendo.aberta], (p, eu) => {
  const a = p.ajustes;
  return [titulo('As confirmações', p.valendo.aberta, 'abertas', 'fechadas'),
    a.aberta && !p.valendo.aberta && el('p', { classe: 'bloco-nota' }, `O prazo acabou em ${diaInteiro(a.ate)}.`),
    formulario('Salvar', (d) => eu.salvar('geral', soOQueMudou({ aberta: d.has('aberta'), ate: escrito(d, 'ate'), maximo: Number(escrito(d, 'maximo')) }, a as unknown as Record<string, unknown>), 'Salvo. Já está valendo nos dois sites.'),
      interruptor('aberta', 'Receber confirmações', 'Fechadas, dá para ver o convite, mas não para responder', a.aberta),
      campo('Até quando confirmar', dia('ate', a.ate), a.ate ? '' : 'Sem data, dá para confirmar até vocês fecharem'),
      campo('Quantas pessoas em cada confirmação', escolha('maximo', Array.from({ length: 20 }, (_, i) => [String(i + 1), i ? `Até ${i + 1} pessoas` : 'Só quem confirma'] as const), String(a.maximo))))];
});

function provar(codigo: string, dono: { chave: string; nome: string }) {
  abrirFolha('Testar a chave', el('p', { classe: 'folha-texto' }, 'Abram este código no aplicativo de outro banco ou peçam para alguém abrir. Tem que aparecer o nome de vocês. Nem precisa pagar o centavo.'),
    el('p', { classe: 'folha-texto' }, 'Chave ', el('b', { classe: 'retalho-chave' }, dono.chave), `, em nome de ${dono.nome}`),
    el('div', { classe: 'prova' }, qr(codigo), botaoDeCopiar('Copiar código do Pix', () => codigo, 'botao')));
}
/** Dentro da opção do Asaas: como ligar ou, já ligado, em que conta o Pix cai e quantos ainda são sem taxa. */
function noAsaas({ ligado, conta, teste, erro, gratis, usados, taxa, avisa }: Painel['asaas'], valendo: boolean) {
  if (!ligado) return [
    el('p', { classe: 'nota' }, 'É a mesma chave da lista de presentes. Se ela já existe, basta repetir neste projeto.'),
    passos(
      ['No Asaas, em ', fora('https://www.asaas.com/pixAddressKey/index', 'Minhas chaves'), ', cadastrem uma ', b('chave aleatória'), '.'],
      ['Em ', fora('https://www.asaas.com/customerApiAccessToken/index', 'Chaves de API'), ', toquem em ', b('Gerar chave de API'), '. Deixem a permissão de saque desmarcada. O Asaas mostra a chave uma vez só: copiem.'],
      ['Na Vercel, nos projetos do Save the Date e do convite, abram ', b('Settings'), ' e ', b('Environment Variables'), ' e criem ', b('ASAAS_API_KEY'), ' com essa chave, só em Production.'],
      ['Em ', b('Deployments'), ', no mais novo, toquem em ', b('Redeploy'), '. Depois voltem aqui, escolham ', b('Pelo Asaas'), ' e salvem.']),
    el('p', { classe: 'nota' }, 'Essa chave vale como senha da conta. Ela só vai na Vercel: não mandem por mensagem nem colem aqui.')];
  if (erro) return [el('p', { classe: 'alerta' }, `${erro}.`)];
  const cota = gratis === null || usados === null ? '' : ` Neste mês, ${usados} dos ${gratis} Pix sem taxa já foram usados, contando os da lista de presentes. ${taxa ? `Depois deles, o Asaas desconta ${deCentavosExato(taxa)} de cada um.` : ''}`;
  return [el('p', { classe: 'nota' }, `${valendo ? 'O valor cai' : 'O valor vai cair'} na conta do Asaas${conta ? ` de ${conta}` : ''}${teste ? ', que é de teste' : ''}.${cota}`),
    valendo && !avisa && el('p', { classe: 'nota' }, 'O aviso automático do Asaas não está ligado. Salvem o Pix de novo para ligar. Até lá, a página de quem pagou pergunta sozinha.')];
}

const pix = () => parte('pix', (p) => [p.ajustes.pix, p.valendo.pix, p.recebedor, p.daLista, p.asaas], (p, eu) => {
  const a = p.ajustes.pix, { daLista } = p;
  const chave = el('input', { name: 'chave', type: 'text', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', maxlength: 120, placeholder: EXEMPLO[a.tipo] });
  const nome = el('input', { name: 'nome', type: 'text', autocomplete: 'off', maxlength: 60, placeholder: 'Como está na conta do banco' }), cidade = el('input', { name: 'cidade', type: 'text', autocomplete: 'off', maxlength: 40, placeholder: 'Natal' });
  chave.value = a.chave; nome.value = a.nome; cidade.value = a.cidade;
  const outra = el('div', { classe: 'formulario', hidden: a.mesma },
    campo('Tipo da chave', escolha('tipo', TIPOS, a.tipo, (v) => { chave.placeholder = EXEMPLO[v]; })),
    campo('Chave Pix', chave, 'Quem recebe o código do Pix consegue ler a chave nele. A aleatória não mostra documento, celular nem e-mail.'),
    campo('Nome de quem recebe', nome), campo('Cidade', cidade));
  const daLi = el('p', { classe: 'nota', hidden: !a.mesma }, ...(daLista ? ['A chave da lista é ', el('b', { classe: 'retalho-chave' }, daLista.chave), `, em nome de ${daLista.nome}.`] : ['A lista de presentes ainda não tem uma chave Pix. Cadastrem lá ou escrevam outra chave aqui.']));
  const daChave = el('div', { classe: 'formulario', hidden: a.modo !== 'chave' },
    opcoes('mesma', 'Em qual chave', [{ valor: 'sim', texto: 'A mesma da lista de presentes' }, { valor: 'nao', texto: 'Outra chave', nota: 'Para separar o valor do rodízio do dinheiro dos presentes' }], a.mesma ? 'sim' : 'nao', (v) => { outra.hidden = v === 'sim'; daLi.hidden = v !== 'sim'; }),
    daLi, outra);
  const doAsaas = el('div', { classe: 'formulario', hidden: a.modo !== 'asaas' }, ...noAsaas(p.asaas, a.modo === 'asaas' && !!p.valendo.pix));
  const provarChave = !!p.recebedor && a.modo === 'chave' && botaoQueEspera('Testar a chave com 1 centavo', async () => {
    if (eu.mexida()) return 'Salvem o Pix primeiro. O teste usa a chave que está salva.';
    const { erro, extra } = await agir('provarPix'); if (erro) return erro; provar(String(extra?.codigo), agora().recebedor!);
  }, 'ligacao');
  return [titulo('Pix', !!p.valendo.pix),
    formulario('Salvar o Pix', (d) => eu.salvar('pix', { ligado: d.has('ligado'), modo: escrito(d, 'modo'), mesma: escrito(d, 'mesma') !== 'nao', tipo: escrito(d, 'tipo'), chave: escrito(d, 'chave'), nome: escrito(d, 'nome'), cidade: escrito(d, 'cidade') }, 'Pix salvo. Já está valendo nos dois sites.'),
      interruptor('ligado', 'Receber por Pix', '', a.ligado),
      opcoes('modo', 'Como vocês ficam sabendo que chegou', [
        { valor: 'asaas', texto: 'Pelo Asaas', nota: `Confirma sozinho. Sem taxa nos ${p.asaas.gratis ?? 100} primeiros Pix de cada mês.` },
        { valor: 'chave', texto: 'Direto na nossa chave', nota: 'Sem taxa para ninguém. Vocês olham no banco e tocam em Recebi.' },
      ], a.modo, (v) => { daChave.hidden = v !== 'chave'; doAsaas.hidden = v !== 'asaas'; if (provarChave) provarChave.hidden = v !== 'chave'; }),
      doAsaas, daChave),
    provarChave];
});

const PRAZOS = [[498, 'Na hora'], [449, 'Em 14 dias'], [398, 'Em 30 dias']] as const;
const cartao = () => parte('cartao', (p) => [p.ajustes.cartao, p.valendo.cartao, p.mercadoPago], (p, eu) => {
  const a = p.ajustes.cartao, mp = p.mercadoPago;
  if (!mp.ligado) return [titulo('Cartão de crédito', false),
    el('p', { classe: 'bloco-nota' }, 'O cartão passa pelo Mercado Pago, e a taxa vai somada para quem paga. Se a lista de presentes já recebe no cartão, a chave é a mesma. Para ligar:'),
    passos(
      ['Em ', fora('https://www.mercadopago.com.br/developers/panel/app', 'Suas integrações'), ', abram a aplicação da lista de presentes ou criem uma de ', b('Checkout Pro'), '.'],
      ['Em ', b('Credenciais'), ' e ', b('Produção'), ', copiem o ', b('Access Token'), '.'],
      ['Na Vercel, nos projetos do Save the Date e do convite, abram ', b('Settings'), ' e ', b('Environment Variables'), ' e criem ', b('MP_ACCESS_TOKEN'), ' com esse código, só em Production.'],
      ['Em ', b('Deployments'), ', no mais novo, toquem em ', b('Redeploy'), '. Depois voltem aqui para ligar o cartão.']),
    el('p', { classe: 'nota' }, 'O Access Token vale como senha da conta. Ele só vai na Vercel: não mandem por mensagem nem colem aqui.')];
  const outra = !PRAZOS.some(([t]) => t === a.taxa), taxa = el('input', { name: 'taxa', type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: '4,98' });
  taxa.value = outra ? (a.taxa / 100).toFixed(2).replace('.', ',') : '';
  const caixa = campo('Taxa do cartão, em %', taxa); caixa.hidden = !outra;
  return [titulo('Cartão de crédito', !!p.valendo.cartao),
    el('p', { classe: 'bloco-nota' }, mp.conta ? `Ligado na conta do Mercado Pago de ${mp.conta}${mp.teste ? ', que é uma conta de teste' : ''}.` : mp.erro ? `${mp.erro}.` : 'Conferindo a conta do Mercado Pago.'),
    formulario('Salvar o cartão', async (d) => {
      const outraTaxa = escrito(d, 'prazo') === 'outra', escrita = escrito(d, 'taxa').replace(/[%\s]/g, '').replace(',', '.');
      if (outraTaxa && !/^\d{1,2}(\.\d{1,2})?$/.test(escrita)) return 'Escrevam a taxa, como 4,98';
      return eu.salvar('cartao', { ligado: d.has('ligado'), taxa: outraTaxa ? Math.round(Number(escrita) * 100) : Number(escrito(d, 'prazo')), parcelas: Number(escrito(d, 'parcelas')) }, 'Cartão salvo. Já está valendo nos dois sites.');
    },
      interruptor('ligado', 'Receber no cartão', '', a.ligado),
      opcoes('prazo', 'Quando o Mercado Pago libera o dinheiro', [
        ...PRAZOS.map(([t, nome]) => ({ valor: String(t), texto: `${nome}, taxa de ${porCento(t)}` })),
        { valor: 'outra', texto: 'Outra taxa' },
      ], outra ? 'outra' : String(a.taxa), (v) => { caixa.hidden = v !== 'outra'; }),
      caixa,
      el('p', { classe: 'nota' }, 'Escolham o mesmo prazo que está na conta de vocês no Mercado Pago. É por ele que o site soma a taxa para quem paga.'),
      campo('Parcelar em até', escolha('parcelas', Array.from({ length: 12 }, (_, i) => [String(i + 1), i ? `${i + 1} vezes` : 'Só à vista'] as const), String(a.parcelas)), 'Os juros do parcelamento são de quem parcela'))];
});

export function ajustes(): Vista {
  const partes = [rodizio(), confirmacoes(), pix(), cartao()];
  return {
    raiz: el('div', { classe: 'ajustes' }, ...partes.map((x) => x.raiz),
      el('section', { classe: 'bloco' }, el('h2', {}, 'Guardar e sair'),
        el('p', { classe: 'bloco-nota' }, 'A planilha tem todas as pessoas que vão, uma por linha, para levar ao restaurante. Baixem de vez em quando: ela também é a cópia de vocês.'),
        el('div', { classe: 'acoes' }, el('button', { classe: 'botao', type: 'button', click: baixarPlanilha }, 'Baixar a planilha')),
        botaoQueEspera('Sair do painel neste aparelho', async () => { const { erro } = await agir('sair'); if (!temDados()) esquecerRascunhos(); return temDados() ? erro : ''; }, 'ligacao'))),
    mudar(p) { for (const x of partes) x.mudar(p); },
  };
}
