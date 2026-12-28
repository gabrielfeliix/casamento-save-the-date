// @ts-nocheck
// Um Mercado Pago de mentira, só com o que o site usa. Serve para os testes e para ver as telas de cartão sem cobrar ninguém.
import { createServer } from 'node:http';

/** @returns {any} */
export function mercadoFalso() {
  const m = { preferencias: [], pagamentos: new Map(), chamadas: [], caido: false, buscaAtrasada: false, buscaFora: false, contaDeTeste: false, dono: 555, proximo: 9_000_001, base: '' };
  /** Cria ou muda um pagamento, como se a pessoa tivesse pago. */
  m.pagar = (codigo, d = {}) => {
    const id = d.id ?? m.proximo++, agora = new Date().toISOString(), antes = m.pagamentos.get(String(id)) ?? {};
    const valor = d.transaction_amount ?? antes.transaction_amount ?? 0, taxa = Math.round(valor * 4.98) / 100, vezes = d.installments ?? antes.installments ?? 1;
    m.pagamentos.set(String(id), {
      status: 'approved', status_detail: 'accredited', currency_id: 'BRL', live_mode: true, collector_id: m.dono, installments: 1, transaction_amount_refunded: 0, date_created: agora, date_approved: agora,
      money_release_date: new Date(Date.now() + 14 * 86_400_000).toISOString(), payment_type_id: 'credit_card', ...antes,
      // parcelado, quem paga arca com os juros: o valor do rodízio continua o mesmo e a fatura é maior
      transaction_details: { net_received_amount: Math.round((valor - taxa) * 100) / 100, total_paid_amount: Math.round(valor * (vezes > 1 ? 1 + vezes * 0.025 : 1) * 100) / 100 }, ...d, id, external_reference: `P-${codigo}`, date_last_updated: d.date_last_updated ?? new Date(Date.now() + m.pagamentos.size).toISOString(),
    });
    return m.pagamentos.get(String(id));
  };
  const servidor = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x'), partes = []; for await (const p of req) partes.push(p);
    const texto = Buffer.concat(partes).toString(), corpo = texto && /json/.test(req.headers['content-type'] ?? '') ? JSON.parse(texto) : {};
    const dizer = (status, d) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(d)); };
    const pagina = (t) => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(`<!doctype html><meta name="viewport" content="width=device-width"><title>Pagamento de mentira</title><body style="font:18px system-ui;padding:24px;max-width:420px;margin:auto">${t}`); };
    if (url.pathname === '/pagar') {
      const pref = m.preferencias.find((p) => p.id === url.searchParams.get('pref_id'));
      if (!pref) return pagina('Não achei esta cobrança');
      const situacao = url.searchParams.get('situacao');
      if (situacao) {
        const jeito = { aprovado: {}, recusado: { status: 'rejected', status_detail: 'cc_rejected_insufficient_amount', date_approved: null }, analise: { status: 'in_process', status_detail: 'pending_review_manual', date_approved: null } }[situacao];
        const p = m.pagar(pref.external_reference.slice(2), { transaction_amount: pref.items[0].unit_price, installments: 3, ...jeito });
        await fetch(`${pref.notification_url}&data.id=${p.id}&type=payment`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'payment', data: { id: String(p.id) } }) }).catch(() => {});
        res.writeHead(302, { Location: `${pref.back_urls.success}&payment_id=${p.id}&status=${p.status}&external_reference=${pref.external_reference}` });
        return res.end();
      }
      return pagina(`<h1 style="font-size:22px">Pagamento de mentira</h1><p>${pref.items[0].title}<br><b>R$ ${pref.items[0].unit_price.toFixed(2)}</b></p>${[['aprovado', 'Aprovar'], ['recusado', 'Recusar'], ['analise', 'Deixar em análise']].map(([s, t]) => `<p><a href="?pref_id=${pref.id}&situacao=${s}">${t}</a></p>`).join('')}<p><a href="${pref.back_urls.failure}">Voltar sem pagar</a></p>`);
    }
    m.chamadas.push({ metodo: req.method, rota: url.pathname, corpo, repeticao: req.headers['x-idempotency-key'] ?? null });
    if (m.caido) return dizer(503, { message: 'fora do ar' });
    if (req.headers.authorization !== 'Bearer CHAVE-DE-TESTE') return dizer(401, { message: 'invalid token' });
    if (url.pathname === '/users/me') return dizer(200, { id: m.dono, first_name: 'Conta', last_name: 'de Mentira', nickname: m.contaDeTeste ? 'TESTUSER123' : 'CONTAMENTIRA', tags: m.contaDeTeste ? ['normal', 'test_user'] : ['normal'] });
    if (req.method === 'POST' && url.pathname === '/checkout/preferences') {
      const p = { ...corpo, id: `pref-${m.preferencias.length + 1}` }; m.preferencias.push(p);
      return dizer(201, { id: p.id, init_point: `${m.base}/pagar?pref_id=${p.id}` });
    }
    if (url.pathname === '/v1/payments/search') {
      // o de verdade recusa intervalo de 365 dias ou mais
      const quando = (t) => { const [, n, u] = /^NOW(?:-(\d+)(DAYS|MONTHS))?$/.exec(t ?? '') ?? [], d = new Date(); if (u === 'DAYS') d.setDate(d.getDate() - n); if (u === 'MONTHS') d.setMonth(d.getMonth() - n); return d; };
      if ((quando(url.searchParams.get('end_date')) - quando(url.searchParams.get('begin_date'))) / 86_400_000 > 364.5) return dizer(400, { message: 'invalid date range', cause: [{ code: 9062 }] });
      if (m.buscaFora) return dizer(500, { message: 'internal_error' });
    }
    if (url.pathname === '/v1/payments/search') return dizer(200, { results: m.buscaAtrasada ? [] : [...m.pagamentos.values()].filter((p) => p.external_reference === url.searchParams.get('external_reference')).reverse() });
    const um = /^\/v1\/payments\/(\d+)$/.exec(url.pathname);
    if (um) { const p = m.pagamentos.get(um[1]); return p ? dizer(200, p) : dizer(404, { message: 'Payment not found' }); }
    dizer(404, { message: 'rota desconhecida' });
  });
  m.abrir = (porta = 0) => new Promise((ok) => servidor.listen(porta, '127.0.0.1', () => { m.base = `http://127.0.0.1:${servidor.address().port}`; ok(m); }));
  m.fechar = () => new Promise((ok) => { servidor.closeAllConnections(); servidor.close(() => ok()); });
  return m;
}
