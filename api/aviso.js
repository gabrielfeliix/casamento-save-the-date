// O Mercado Pago bate aqui quando um pagamento muda. O aviso não prova nada: ele só diz a hora de conferir direto na API.
import { temBanco } from '../nucleo/servidor/banco.js';
import { buscarPagamento, chaveConfere, conferir } from '../nucleo/servidor/pagamentos.js';
import { json, rota } from '../nucleo/servidor/resposta.js';

export const POST = rota(async (request) => {
  const q = new URL(request.url).searchParams, p = temBanco() ? await buscarPagamento(q.get('pagamento') ?? '') : null;
  // cada pagamento tem o seu endereço de aviso, com uma chave que só o Mercado Pago recebeu
  if (!p || !chaveConfere(p, q.get('chave') ?? '')) return json({ erro: 'não encontrado' }, 404);
  const tipo = q.get('type') ?? q.get('topic') ?? '';
  let numero = tipo === '' || tipo === 'payment' ? q.get('data.id') ?? q.get('id') ?? '' : '';
  if (!numero && (tipo === '' || tipo === 'payment')) {
    const d = await request.json().catch(() => null);
    if (d?.type === 'payment' || d?.data?.id) numero = String(d.data?.id ?? '');
  }
  // se a API falhar aqui, a resposta 500 faz o Mercado Pago avisar de novo mais tarde
  await conferir(p, numero);
  return json({ ok: true });
});
