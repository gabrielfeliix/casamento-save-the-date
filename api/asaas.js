// O Asaas bate aqui quando um Pix muda. O aviso não prova nada: ele só diz a hora de conferir direto na API.
import { avisoConfere, temAsaas } from '../nucleo/servidor/asaas.js';
import { temBanco } from '../nucleo/servidor/banco.js';
import { conferir, pelaReferencia, peloPix } from '../nucleo/servidor/pagamentos.js';
import { json, rota } from '../nucleo/servidor/resposta.js';

export const POST = rota(async (request) => {
  if (!temBanco() || !temAsaas() || !(await avisoConfere(request.headers.get('asaas-access-token') ?? ''))) return json({ erro: 'não autorizado' }, 401);
  const cobranca = (await request.json().catch(() => null))?.payment, p = (await peloPix(cobranca?.pixQrCodeId)) ?? (await pelaReferencia(cobranca?.externalReference));
  // a conta também recebe a lista de presentes e outros Pix, que não são daqui. Se a API falhar, a resposta 500 faz o Asaas avisar de novo mais tarde
  if (p) await conferir(p, String(cobranca.id ?? ''));
  return json({ ok: true });
});
