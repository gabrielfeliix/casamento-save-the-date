// @ts-nocheck
// As funções de api/ rodando neste computador como na Vercel, com um banco leve, um Mercado Pago e um Asaas de mentira.
// MODO: demo (sem banco), vazio (com banco e nada ligado), chave (Pix na chave da lista de presentes), completo (chave e cartão), asaas (Pix no Asaas e cartão).
import { asaasFalso, CHAVE_ASAAS } from './asaas-falso.mjs';
import { bancoLeve } from './banco-leve.mjs';
import { mercadoFalso } from './mercado-falso.mjs';

export const SENHA = 'casamento-teste', CHAVE_PIX = '123e4567-e12b-12d1-a456-426655440000';
/** A tabela de ajustes da lista de presentes, que mora no mesmo banco. Aqui só existe para ser lida. */
export async function porListaDePresentes(consultar, pix = { ligado: true, modo: 'chave', tipo: 'aleatoria', chave: CHAVE_PIX, nome: 'Fulano de Tal', cidade: 'Natal' }) {
  await consultar('create table if not exists ajustes (chave text primary key, valor jsonb not null, mudou_em timestamptz not null default now())');
  await consultar(`insert into ajustes (chave, valor) values ('geral', $1::jsonb) on conflict (chave) do update set valor = excluded.valor`, [JSON.stringify({ aberta: true, pix })]);
}

export async function apiLocal(modo = process.env.MODO ?? 'completo') {
  process.env.PAINEL_SENHA = SENHA;
  delete process.env.VERCEL; delete process.env.DATABASE_URL; delete process.env.POSTGRES_URL;
  const { consultar, usarBanco } = await import('../servidor/banco.js');
  const { mudarCartao, mudarGeral, mudarPix } = await import('../servidor/ajustes.js');
  const { esquecerConta } = await import('../servidor/mercadopago.js');
  const { esquecerConta: esquecerAsaas } = await import('../servidor/asaas.js');
  const { ACOES } = await import('../servidor/painel.js');
  const { semear } = await import('./visual/semear.mjs');
  const rotas = {}; for (const f of ['casamento', 'presenca', 'aviso', 'painel', 'asaas', 'ronda']) rotas[`/api/${f}`] = await import(`../../api/${f}.js`);
  const mercado = await mercadoFalso().abrir(), asaas = await asaasFalso().abrir(), leve = bancoLeve();
  process.env.MP_API = mercado.base; process.env.ASAAS_API = asaas.base;
  let falhar = null, demora = 0;
  const pagamentos = (codigo) => consultar('select codigo from presenca_pagamentos where convidado = $1 or codigo = $1 order by criado_em', [codigo]);

  const teste = {
    /** Começa do zero no modo pedido. O que mais vier muda os ajustes: `{ modo: 'chave', geral: { valor: 13000 } }`. */
    async limpar({ modo: outro = modo, geral } = {}, site = 'http://127.0.0.1:5310') {
      falhar = null; demora = 0;
      asaas.zerar();
      if (outro === 'asaas') process.env.ASAAS_API_KEY = CHAVE_ASAAS; else delete process.env.ASAAS_API_KEY;
      esquecerAsaas();
      if (outro === 'demo') { usarBanco(null); delete process.env.MP_ACCESS_TOKEN; return {}; }
      usarBanco(leve);
      for (const t of ['presenca_historico', 'presenca_pagamentos', 'presenca_convidados', 'presenca_tentativas']) await consultar(`delete from ${t}`);
      await consultar(`delete from presenca_ajustes where chave in ('geral', 'asaas')`);
      mercado.preferencias.length = 0; mercado.pagamentos.clear(); mercado.caido = false; mercado.contaDeTeste = false;
      const cartao = outro === 'completo' || outro === 'asaas';
      if (cartao) process.env.MP_ACCESS_TOKEN = 'CHAVE-DE-TESTE'; else delete process.env.MP_ACCESS_TOKEN;
      esquecerConta();
      if (outro === 'vazio') await consultar('drop table if exists ajustes'); else await porListaDePresentes(consultar);
      if (cartao) await mudarCartao({ ligado: true, taxa: 498, parcelas: 3 });
      if (outro === 'asaas') await mudarPix({ ligado: true, modo: 'asaas' }, site);
      if (geral) await mudarGeral(geral);
      return {};
    },
    /** Muda os ajustes como o casal mudaria no painel. */
    async ajustar(d) { await mudarGeral(d); return {}; },
    async mercado(d) { Object.assign(mercado, d); return {}; },
    /** Muda o Asaas de mentira. Com `ligado`, é como se a chave tivesse entrado na Vercel. */
    async asaas({ ligado, ...d }) { if (ligado) process.env.ASAAS_API_KEY = CHAVE_ASAAS; Object.assign(asaas, d); esquecerAsaas(); return {}; },
    /** `como`: 'rede' derruba a conexão, 'erro' responde 500. `quando`: só esta ação ('ver' é a leitura). */
    async falhar(d) { falhar = d.como ? d : null; return {}; },
    async demorar(d) { demora = d.ms ?? 0; return {}; },
    /** O dinheiro chegou no último pagamento desta confirmação. O Asaas avisa o site, a não ser com `calado`; no Pix da chave é o casal que confirma. */
    async pagou({ codigo, calado = false, ...d }) {
      const p = (await pagamentos(codigo)).at(-1).codigo;
      if (asaas.codigoDe(p)) { const pago = asaas.pagar(p, d); if (!calado) await asaas.avisar(pago); return {}; }
      const [{ convidado, meio, total }] = await consultar('select convidado, meio, total from presenca_pagamentos where codigo = $1', [p]);
      if (meio === 'cartao') { mercado.pagar(p, { transaction_amount: total / 100, ...d }); await ACOES.conferir({ codigo: convidado }); } else await ACOES.recebi({ codigo: convidado, pagamento: p });
      return {};
    },
    /** Como se a confirmação tivesse sido feita dias antes. */
    async envelhecer({ codigo, dias }) { for (const [t, c] of [['presenca_convidados', 'codigo'], ['presenca_pagamentos', 'convidado']]) await consultar(`update ${t} set criado_em = criado_em - make_interval(days => $2) where ${c} = $1`, [codigo, dias]); return {}; },
    /** Uma lista já começada, para ver o painel cheio. Devolve o código de cada nome. */
    async semear() { return semear(consultar); },
    async quantos() { return { gente: await consultar('select codigo, resposta, nome, whatsapp, pessoas, recado, assinatura, acerto, acerto_mes from presenca_convidados order by criado_em'), cobrancas: await consultar('select codigo, convidado, meio, estado, valor, total from presenca_pagamentos order by criado_em') }; },
  };
  await teste.limpar();

  return {
    teste, mercado, asaas,
    /** Atende /api e /teste. Devolve falso quando o endereço não é dele. */
    async atender(req, res) {
      const url = new URL(req.url, `http://${req.headers.host}`), rota = rotas[url.pathname], nome = /^\/teste\/(\w+)$/.exec(url.pathname)?.[1];
      if (!rota && !nome) return false;
      const partes = []; for await (const p of req) partes.push(p);
      const corpo = Buffer.concat(partes);
      if (nome) {
        const r = Object.hasOwn(teste, nome) ? await teste[nome](corpo.length ? JSON.parse(corpo) : {}, url.origin) : null;
        res.writeHead(r ? 200 : 404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(r)); return true;
      }
      const fazer = rota[req.method];
      if (!fazer) { res.writeHead(405); res.end(); return true; }
      if (demora) await new Promise((ok) => { setTimeout(ok, demora); });
      if (falhar && url.pathname === '/api/presenca' && (!falhar.quando || falhar.quando === (corpo.length ? JSON.parse(corpo).acao : 'ver'))) {
        if (falhar.como === 'rede') { req.socket.destroy(); return true; }
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify({ erro: 'Algo falhou do nosso lado. Tente de novo em instantes.' })); return true;
      }
      const headers = new Headers(); for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
      const r = await fazer(new Request(url, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : corpo }));
      res.statusCode = r.status;
      for (const [k, v] of r.headers) res.setHeader(k, v);
      res.end(Buffer.from(await r.arrayBuffer()));
      return true;
    },
  };
}
