// A presença do ponto de vista de quem vai: confirmar, combinar o acerto, pagar e mudar de ideia.
import { ASSINATURA_MAXIMA } from '../nucleo/compartilhado/casamento.js';
import { temBanco } from '../nucleo/servidor/banco.js';
import { fazer, ver } from '../nucleo/servidor/presenca.js';
import { corpo, json, Recusa, rota } from '../nucleo/servidor/resposta.js';

const precisaDoBanco = () => { if (!temBanco()) throw new Recusa('A confirmação abre em breve', 503); };

export const GET = rota(async (request) => {
  precisaDoBanco();
  const q = new URL(request.url).searchParams;
  return json(await ver(q.get('c'), q.get('pagamento') ?? ''));
});

export const POST = rota(async (request) => {
  precisaDoBanco();
  return json(await fazer(await corpo(request, ASSINATURA_MAXIMA + 12_000), request));
});
