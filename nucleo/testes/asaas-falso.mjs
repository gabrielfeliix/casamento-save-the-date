// @ts-nocheck
// Um Asaas de mentira, só com o que o site usa: chaves Pix, código estático, cobranças e avisos. Recusa o que o de verdade recusa.
import { createServer } from 'node:http';
import { copiaECola } from '../servidor/pix.js';

export const CHAVE_ASAAS = '$aact_prod_CHAVE-DE-TESTE', PIX_ASAAS = 'aaaaaaaa-e12b-12d1-a456-426655440000';
const DE_PARTIDA = () => ({
  caido: false, chaveErrada: false, proibido: '', pixRecusado: '', chaves: [{ id: '1', key: '+5584999990000', type: 'PHONE', status: 'ACTIVE' }, { id: '2', key: PIX_ASAAS, type: 'EVP', status: 'ACTIVE' }],
  dono: { name: 'Fulano de Tal', companyName: null, email: 'dono@exemplo.com' }, usados: 3,
});

/** @returns {any} */
export function asaasFalso() {
  const a = { ...DE_PARTIDA(), codigos: new Map(), cobrancas: new Map(), avisos: [], chamadas: [], proximo: 1, base: '' };
  a.zerar = () => { Object.assign(a, DE_PARTIDA()); a.codigos.clear(); a.cobrancas.clear(); a.avisos.length = 0; a.chamadas.length = 0; };
  a.codigoDe = (codigo) => [...a.codigos.values()].find((c) => c.externalReference === `P-${codigo}`);
  /** Alguém pagou por este código, ou o pagamento dele mudou. */
  a.pagar = (codigo, d = {}) => {
    const c = a.codigoDe(codigo), antes = [...a.cobrancas.values()].find((x) => x.pixQrCodeId === c.id), id = antes?.id ?? `pay_${String(a.proximo++).padStart(16, '0')}`, value = d.value ?? antes?.value ?? c.value;
    a.cobrancas.set(id, { object: 'payment', id, value, netValue: value, billingType: 'PIX', status: 'RECEIVED', paymentDate: '2026-12-26', externalReference: null, deleted: false, pixQrCodeId: c.id, refunds: null, ...antes, ...d });
    return a.cobrancas.get(id);
  };
  /** Bate no endereço que o site cadastrou, como o de verdade. */
  a.avisar = async (payment, event = 'PAYMENT_RECEIVED') => {
    for (const w of a.avisos.filter((x) => x.enabled && !x.interrupted && x.events.includes(event))) await fetch(w.url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'asaas-access-token': w.authToken }, body: JSON.stringify({ id: `evt_${a.proximo++}`, event, payment }) }).catch(() => {});
  };
  const servidor = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x'), rota = url.pathname.replace(/^\/v3/, '').replace(/\/$/, ''), partes = []; for await (const p of req) partes.push(p);
    const texto = Buffer.concat(partes).toString(), corpo = texto ? JSON.parse(texto) : null;
    const dizer = (status, d) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(d)); };
    const recusar = (status, code, description) => dizer(status, { errors: [{ code, description }] }), lista = (data) => dizer(200, { object: 'list', hasMore: false, totalCount: data.length, limit: 100, offset: 0, data });
    a.chamadas.push({ metodo: req.method, rota, corpo });
    if (a.caido) { res.writeHead(503); return res.end('fora do ar'); }
    if (req.headers.access_token !== CHAVE_ASAAS || a.chaveErrada) return recusar(401, 'invalid_access_token', 'A chave de API fornecida é inválida');
    if (!req.headers['user-agent'] || (req.method === 'GET' && texto)) return recusar(403, 'forbidden', 'Requisição recusada');
    if (a.proibido && rota.startsWith(a.proibido)) return recusar(403, 'insufficient_permission', 'A chave de API não tem permissão');
    const um = /^\/(\w+(?:\/\w+)*)\/([\w-]+)$/.exec(rota);
    if (rota === '/pix/addressKeys') return lista(a.chaves.filter((c) => c.status === url.searchParams.get('status')));
    if (rota === '/myAccount/commercialInfo') return dizer(200, a.dono);
    if (rota === '/myAccount/fees') return dizer(200, { payment: { pix: { fixedFeeValue: 1.99, fixedFeeValueWithDiscount: null, discountExpiration: null, monthlyCreditsWithoutFee: 100, creditsReceivedOfCurrentMonth: a.usados } } });
    if (req.method === 'POST' && rota === '/pix/qrCodes/static') {
      if (a.pixRecusado) return recusar(400, 'invalid_action', a.pixRecusado);
      if (!a.chaves.some((c) => c.key === corpo.addressKey)) return recusar(400, 'invalid_object', 'A chave Pix informada não foi encontrada');
      if (!(corpo.value > 0) || (corpo.externalReference ?? '').length > 100) return recusar(400, 'invalid_object', 'Confira os dados');
      const id = `QR${String(a.proximo++).padStart(12, '0')}ASA`, payload = copiaECola({ chave: corpo.addressKey, nome: a.dono.name, cidade: 'Natal', centavos: Math.round(corpo.value * 100), identificador: id, descricao: corpo.description ?? '' });
      a.codigos.set(id, { ...corpo, id, payload });
      return dizer(200, { id, payload, allowsMultiplePayments: corpo.allowsMultiplePayments, expirationDate: null, externalReference: corpo.externalReference, description: corpo.description });
    }
    if (req.method === 'DELETE' && um?.[1] === 'pix/qrCodes/static') return a.codigos.delete(um[2]) ? dizer(200, { deleted: true, id: um[2] }) : recusar(404, 'not_found', 'Não encontrado');
    if (rota === '/payments') return lista([...a.cobrancas.values()].filter((c) => c.pixQrCodeId === url.searchParams.get('pixQrCodeId')));
    if (um?.[1] === 'payments') { const c = a.cobrancas.get(um[2]); return c ? dizer(200, c) : recusar(404, 'not_found', 'Não encontrado'); }
    if (rota.startsWith('/webhooks')) {
      const mostrar = ({ authToken, ...w }) => ({ ...w, hasAuthToken: !!authToken });
      if (req.method === 'GET') return lista(a.avisos.map(mostrar));
      if (!corpo.name || !corpo.url || !corpo.email || !corpo.events?.length || corpo.sendType !== 'NON_SEQUENTIALLY' || (corpo.authToken ?? '').length < 32 || corpo.authToken.length > 255) return recusar(400, 'invalid_object', 'Confira os dados do Webhook');
      if (req.method === 'POST') { const w = { ...corpo, id: `wh-${a.proximo++}`, penalizedRequestsCount: 0 }; a.avisos.push(w); return dizer(200, { ...mostrar(w), authToken: w.authToken }); }
      const w = a.avisos.find((x) => x.id === um?.[2]);
      return w ? dizer(200, mostrar(Object.assign(w, corpo))) : recusar(404, 'not_found', 'Não encontrado');
    }
    recusar(404, 'not_found', 'Rota desconhecida');
  });
  a.abrir = (porta = 0) => new Promise((ok) => servidor.listen(porta, '127.0.0.1', () => { a.base = `http://127.0.0.1:${servidor.address().port}/v3`; ok(a); }));
  a.fechar = () => new Promise((ok) => { servidor.closeAllConnections(); servidor.close(() => ok()); });
  return a;
}
