// Uma vez por dia a Vercel bate aqui (vercel.json). A ronda acha o pagamento cujo aviso se perdeu e deixa ligado o aviso deste site no Asaas.
import { lerAjustes } from '../nucleo/servidor/ajustes.js';
import { conta, ligar, temAsaas } from '../nucleo/servidor/asaas.js';
import { podeTentar, temBanco } from '../nucleo/servidor/banco.js';
import { conferirVarios, paraConferir } from '../nucleo/servidor/pagamentos.js';
import { enderecoDoSite, json, rota, SITE } from '../nucleo/servidor/resposta.js';

export const GET = rota(async (request) => {
  // o endereço é aberto e não conta nada a ninguém: chamado muitas vezes, só responde
  if (!temBanco() || !(await podeTentar(`ronda|${SITE}`, 3, 60))) return json({ ok: true });
  if (temAsaas()) await ((await lerAjustes()).pix.modo === 'asaas' ? ligar(enderecoDoSite(request)) : conta()).catch((e) => console.error('ronda', e instanceof Error ? e.message : e));
  await conferirVarios(await paraConferir());
  return json({ ok: true });
});
