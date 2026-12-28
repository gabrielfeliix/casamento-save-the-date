// O que o site precisa saber antes de alguém confirmar: se está aberto, o valor de hoje e os jeitos de acertar.
import { escolhas, estaAberta, formas, lerAjustes, PADRAO } from '../nucleo/servidor/ajustes.js';
import { temBanco } from '../nucleo/servidor/banco.js';
import { json, rota } from '../nucleo/servidor/resposta.js';
import { lembrarSite } from '../nucleo/servidor/sites.js';

export const GET = rota(async (request) => {
  const recebe = temBanco(), a = recebe ? await lerAjustes() : { ...PADRAO, recebedor: null, daLista: null }, f = formas(a);
  if (recebe) await lembrarSite(request).catch((e) => console.error('endereço', e instanceof Error ? e.message : e));
  return json({
    aberta: estaAberta(a), ate: a.ate, valor: a.valor, crianca: a.crianca, formas: escolhas(a), pix: !!f.pix, cartao: f.cartao && { taxa: f.cartao.taxa }, prazo: a.prazo, maximo: a.maximo, recebe,
  }, 200, { 'Cache-Control': 'public, max-age=0, s-maxage=10, stale-while-revalidate=30' });
});
