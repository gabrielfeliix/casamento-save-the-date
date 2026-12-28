// @ts-nocheck
// Um substituto da API para olhar as telas sem banco: guarda tudo na memória e segue docs/nucleo.md ao pé da letra.
// Não prova nada do servidor de verdade. As contas, os nomes e o código do Pix são os mesmos módulos que ele usa.
import { randomBytes } from 'node:crypto';
import { assinaturaVale, hoje, igualar, lerWhatsapp, mesesParaAcertar, primeiroNome } from '../../compartilhado/casamento.js';
import { contar } from '../../compartilhado/contas.js';
import { comTaxa } from '../../compartilhado/dinheiro.js';
import { copiaECola } from '../../servidor/pix.js';

const LETRAS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ', sortear = (n) => [...randomBytes(n)].map((b) => LETRAS[b & 31]).join('');
const PADRAO = { aberta: true, ate: '', valor: 11900, crianca: { ate: 0, valor: 0 }, formas: { agora: true, depois: true, dia: false }, pix: 'chave', cartao: null, prazo: '', maximo: 8, recebe: true };

export function apiDeMentira() {
  let a = structuredClone(PADRAO), gente = new Map(), cobrancas = [], feitas = new Map(), falhar = null, demora = 0;
  const recusa = (erro, status = 400, extra = {}) => Object.assign(new Error(erro), { status, extra });
  const contaDe = (g) => contar(g, cobrancas.filter((p) => p.convidado === g.codigo), a);
  const temPix = () => !!a.pix, formas = () => ({ ...a.formas, agora: a.formas.agora && !!(a.pix || a.cartao) });
  const casamento = () => { const f = formas(); return { aberta: a.aberta && (!a.ate || hoje() <= a.ate), ate: a.ate, valor: a.valor, crianca: a.crianca, formas: { ...f, depois: f.depois || (!f.agora && !f.dia) }, pix: temPix(), cartao: a.cartao, prazo: a.prazo, maximo: a.maximo, recebe: a.recebe }; };
  const visto = (g) => {
    const p = cobrancas.filter((x) => x.convidado === g.codigo && x.estado !== 'cancelado').at(-1);
    return { codigo: g.codigo, resposta: g.resposta, nome: g.nome, pessoas: g.pessoas, recado: g.recado, origem: g.origem, acerto: g.acerto, mes: g.mes, reconfirmou: g.reconfirmou, assinatura: g.assinatura, conta: contaDe(g),
      pagamento: p ? { codigo: p.codigo, meio: p.meio, estado: p.estado, total: p.total, valor: p.valor, taxa: p.total - p.valor, pix: p.estado === 'aberto' || (p.estado === 'avisado' && p.meio === 'pix') ? p.pix : null, ir: p.estado === 'aberto' ? p.ir : null, espera: !!p.espera } : null };
  };
  const precisa = (c) => { const g = gente.get(String(c ?? '').toUpperCase()); if (!g) throw recusa('Não achei essa confirmação. Confira o link.', 404); return g; };
  const lerPessoas = (v) => {
    const l = (Array.isArray(v) ? v : []).map((p) => ({ nome: String(p?.nome ?? '').trim().slice(0, 60), crianca: a.crianca.ate > 0 && p?.crianca === true }));
    if (!l.length || l.some((p) => p.nome.length < 2)) throw recusa('Falta o nome de alguém', 400, { campo: 'pessoas' });
    if (l.length > a.maximo) throw recusa(`Cada confirmação leva até ${a.maximo} pessoas`, 400, { campo: 'pessoas' });
    return l;
  };
  const guardar = (d, resposta) => {
    if (!casamento().aberta) throw recusa('As confirmações encerraram', 409, { atualizar: true });
    const nome = String(d.nome ?? '').trim();
    if (nome.length < 2) throw recusa('Escreva o seu nome', 400, { campo: 'nome' });
    const whatsapp = lerWhatsapp(String(d.whatsapp ?? ''));
    if (resposta === 'vou' && !whatsapp) throw recusa('Confira o seu WhatsApp', 400, { campo: 'whatsapp' });
    if (d.assinatura && !assinaturaVale(d.assinatura)) throw recusa('A assinatura não chegou inteira. Tente de novo.');
    if (feitas.has(d.tentativa)) return feitas.get(d.tentativa);
    let g = gente.get(d.codigo) ?? [...gente.values()].find((x) => whatsapp && x.whatsapp === whatsapp && primeiroNome(x.nome) === primeiroNome(nome));
    const novo = { resposta, nome, whatsapp: whatsapp || g?.whatsapp || '', recado: d.recado ?? '', pessoas: resposta === 'vou' ? lerPessoas(d.pessoas) : [], ...(d.assinatura ? { assinatura: d.assinatura } : {}) };
    if (g) Object.assign(g, novo); else gente.set((g = { codigo: sortear(12), assinatura: '', origem: d.origem, acerto: null, mes: null, reconfirmou: null, ...novo }).codigo, g);
    feitas.set(d.tentativa, g);
    return g;
  };
  const ACOES = {
    confirmar: (d) => guardar(d, 'vou'),
    recusar: (d) => guardar(d, 'nao'),
    acertar(d) {
      const g = precisa(d.codigo);
      if (!casamento().formas[d.acerto]) throw recusa('Essa forma saiu do ar. Escolha outra.', 409, { atualizar: true });
      if (d.acerto === 'depois' && !mesesParaAcertar(hoje(), a.prazo).includes(d.mes)) throw recusa('Escolha outro mês');
      g.acerto = d.acerto; g.mes = d.acerto === 'depois' ? d.mes : null;
      return g;
    },
    pagar(d) {
      const g = precisa(d.codigo), c = contaDe(g), taxa = d.forma === 'cartao' ? a.cartao?.taxa ?? 0 : 0, total = taxa ? comTaxa(c.cobrar, taxa) : c.cobrar;
      if (feitas.has(d.tentativa)) return g;
      if (!c.cobrar) return g;
      if (d.esperado !== total) throw recusa('O valor mudou. Confira de novo antes de pagar.', 409, { atualizar: true });
      for (const p of cobrancas) if (p.convidado === g.codigo && p.estado === 'aberto') p.estado = 'cancelado';
      const codigo = sortear(12), pix = d.forma === 'pix';
      cobrancas.push({ codigo, convidado: g.codigo, estado: 'aberto', meio: pix ? (a.pix === 'asaas' ? 'pix_asaas' : 'pix') : 'cartao', ...c.cobrarDe, valor_adulto: a.valor, valor_crianca: a.crianca.valor, valor: c.cobrar, total,
        pix: pix ? copiaECola({ chave: '123e4567-e12b-12d1-a456-426655440000', nome: 'Fulano de Tal', cidade: 'Natal', centavos: total, identificador: codigo }) : null, ir: pix ? null : `/meu?c=${g.codigo}&payment_id=123&status=approved` });
      g.acerto ??= 'agora';
      feitas.set(d.tentativa, g);
      return g;
    },
    avisei(d) { const g = precisa(d.codigo), p = cobrancas.find((x) => x.codigo === d.pagamento && x.convidado === g.codigo); if (p?.estado === 'aberto' && p.meio === 'pix') p.estado = 'avisado'; return g; },
    mudar(d) { const g = precisa(d.codigo), pessoas = lerPessoas(d.pessoas); Object.assign(g, { pessoas, nome: pessoas[0].nome, recado: d.recado ?? '' }); return g; },
    desistir(d) { return Object.assign(precisa(d.codigo), { resposta: 'nao', pessoas: [], recado: d.recado ?? '' }); },
    reconfirmar(d) { return Object.assign(precisa(d.codigo), { reconfirmou: new Date().toISOString() }); },
  };
  const teste = {
    limpar(d) { a = { ...structuredClone(PADRAO), ...d }; gente = new Map(); cobrancas = []; feitas = new Map(); falhar = null; demora = 0; return {}; },
    ajustar(d) { a = { ...a, ...d }; return {}; },
    /** `como`: 'rede' derruba a conexão, 'erro' responde 500. `quando`: só esta ação. */
    falhar(d) { falhar = d.como ? d : null; return {}; },
    demorar(d) { demora = d.ms ?? 0; return {}; },
    pagou(d) { for (const p of cobrancas) if (p.convidado === d.codigo && ['aberto', 'avisado'].includes(p.estado)) p.estado = 'pago'; return {}; },
    quantos() { return { gente: [...gente.values()].filter((g) => igualar(g.nome)), cobrancas }; },
  };
  return async function atender(req, res, seguir) {
    const url = new URL(req.url, 'http://x'), nome = /^\/teste\/(\w+)$/.exec(url.pathname)?.[1];
    if (!nome && !['/api/casamento', '/api/presenca'].includes(url.pathname)) return seguir();
    const partes = []; for await (const p of req) partes.push(p);
    const d = partes.length ? JSON.parse(Buffer.concat(partes)) : {};
    const responder = (dados, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(dados)); };
    if (nome) return responder(teste[nome]?.(d) ?? {});
    if (demora) await new Promise((ok) => { setTimeout(ok, demora); });
    if (falhar && (!falhar.quando || falhar.quando === (d.acao ?? 'ver'))) { if (falhar.como === 'rede') return req.socket.destroy(); return responder({ erro: 'Algo falhou do nosso lado. Tente de novo em instantes.' }, 500); }
    try {
      if (url.pathname === '/api/casamento') return responder(casamento());
      if (!a.recebe) throw recusa('A confirmação abre em breve', 503);
      if (req.method === 'GET') return responder(visto(precisa(url.searchParams.get('c'))));
      if (!Object.hasOwn(ACOES, d.acao)) throw recusa('Formato inesperado');
      return responder(visto(ACOES[d.acao](d)));
    } catch (e) { if (!e.status) console.error(e); return responder({ erro: e.status ? e.message : 'Algo falhou do nosso lado.', ...e.extra }, e.status ?? 500); }
  };
}
