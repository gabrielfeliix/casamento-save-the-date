// O endereço de cada um dos dois sites. Cada um conta o seu ao passar por aqui, e o painel de um sabe montar o link do outro.
import { consultar, uma } from './banco.js';
import { enderecoDoSite, SITE } from './resposta.js';

let contado = '';
/** @param {Request} request */
export async function lembrarSite(request) {
  // o endereço de uma publicação só pede login a quem é de fora: não serve para convidado
  if (process.env.VERCEL && process.env.VERCEL_ENV !== 'production') return;
  const endereco = enderecoDoSite(request);
  if (endereco === contado) return;
  await consultar(`insert into presenca_ajustes (chave, valor) values ('sites', $1::jsonb)
    on conflict (chave) do update set valor = presenca_ajustes.valor || excluded.valor, mudou_em = now() where not presenca_ajustes.valor @> excluded.valor`, [JSON.stringify({ [SITE]: endereco })]);
  contado = endereco;
}
/** @returns {Promise<Partial<Record<import('../compartilhado/casamento.js').Site, string>>>} */
export const lerSites = async () => (await uma(`select valor from presenca_ajustes where chave = 'sites'`))?.valor ?? {};
