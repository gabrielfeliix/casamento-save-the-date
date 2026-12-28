// O painel do casal. Sem a senha não sai nada daqui.
import { temBanco } from '../nucleo/servidor/banco.js';
import { ACOES, emPlanilha, tudo } from '../nucleo/servidor/painel.js';
import { corpo, enderecoDoSite, json, Recusa, rota } from '../nucleo/servidor/resposta.js';
import { entrar, estaDentro, sair, temSenha } from '../nucleo/servidor/sessao.js';
import { lembrarSite } from '../nucleo/servidor/sites.js';

/** O que falta na Vercel para o painel funcionar. */
const falta = () => [!temBanco() && 'banco', !temSenha() && 'senha'].filter(Boolean);
/** O painel pode estar aberto no endereço de uma publicação só, que pede login a quem é de fora: os links para os convidados usam sempre o principal. @param {Request} request */
async function tela(request) { await lembrarSite(request); return tudo(enderecoDoSite(request)); }

export const GET = rota(async (request) => {
  if (falta().length) return json({ falta: falta() }, 503);
  if (!estaDentro(request)) return json({ entrar: true }, 401);
  if (new URL(request.url).searchParams.has('planilha')) return new Response(await emPlanilha(), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="quem-vai.csv"', 'Cache-Control': 'no-store' } });
  return json(await tela(request));
});

export const POST = rota(async (request) => {
  if (falta().length) return json({ falta: falta() }, 503);
  const d = await corpo(request), acao = String(d.acao ?? '');
  if (acao === 'entrar') { const biscoito = await entrar(request, d.senha); return json(await tela(request), 200, { 'Set-Cookie': biscoito }); }
  if (acao === 'sair') return json({ ok: true }, 200, { 'Set-Cookie': sair(request) });
  if (!estaDentro(request)) return json({ entrar: true, erro: 'Entre de novo' }, 401);
  if (!Object.hasOwn(ACOES, acao)) throw new Recusa('Ação desconhecida', 404);
  const extra = await ACOES[acao](d, enderecoDoSite(request));
  return json({ ...(await tela(request)), extra: extra ?? null });
});
