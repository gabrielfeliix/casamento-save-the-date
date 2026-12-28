// O banco de dados (Postgres), o mesmo da lista de presentes. As tabelas daqui começam com presenca_ e se criam sozinhas na primeira visita.
// As da lista (pedidos, ajustes, tentativas, fotos) não são daqui: nada neste código escreve nelas.
import { attachDatabasePool } from '@vercel/functions';
import pg from 'pg';
import { Recusa } from './resposta.js';

/**
 * Trocar quando as tabelas mudarem: a próxima visita roda o ESQUEMA de novo.
 * As colunas mp_ guardam a resposta de quem recebeu o pagamento, seja o Mercado Pago ou o Asaas. `pix_id` é o número do código Pix no Asaas.
 * `a_mais` é o que a operadora recebeu além do valor (negativo quando ela devolveu uma parte), e `devolvido`, o que o casal devolveu na mão.
 * `antes` guarda o recado e a assinatura que a mesma pessoa tinha deixado em outro aparelho: só o casal vê.
 */
const VERSAO = 1;
const ESQUEMA = `
create table if not exists presenca_convidados (
  codigo           text primary key,
  segredo          text not null,
  tentativa        text unique,
  ip               text not null default '',
  criado_em        timestamptz not null default now(),
  mudou_em         timestamptz not null default now(),
  apagado_em       timestamptz,
  resposta         text not null check (resposta in ('vou', 'nao')),
  nome             text not null,
  whatsapp         text not null default '',
  recado           text not null default '',
  pessoas          jsonb not null default '[]'::jsonb,
  assinatura       text not null default '',
  antes            jsonb not null default '{}'::jsonb,
  origem           text not null default '' check (origem in ('', 'save-the-date', 'convite')),
  no_save_the_date timestamptz,
  no_convite       timestamptz,
  acerto           text check (acerto in ('agora', 'depois', 'dia')),
  acerto_mes       text,
  reconfirmou_em   timestamptz,
  pediram_em       timestamptz,
  nota             text not null default '',
  teste            boolean not null default false
);
create index if not exists presenca_convidados_whatsapp on presenca_convidados (whatsapp) where whatsapp <> '';
create table if not exists presenca_pagamentos (
  codigo        text primary key,
  segredo       text not null,
  tentativa     text unique,
  convidado     text not null references presenca_convidados (codigo),
  criado_em     timestamptz not null default now(),
  mudou_em      timestamptz not null default now(),
  adultos       integer not null default 0 check (adultos between 0 and 100),
  criancas      integer not null default 0 check (criancas between 0 and 100),
  valor_adulto  integer not null default 0 check (valor_adulto >= 0),
  valor_crianca integer not null default 0 check (valor_crianca >= 0),
  valor         integer not null check (valor >= 0),
  total         integer not null check (total >= 0),
  meio          text not null check (meio in ('pix', 'pix_asaas', 'cartao', 'fora')),
  como          text not null default '' check (como in ('', 'pix', 'dinheiro', 'restaurante')),
  estado        text not null default 'aberto' check (estado in ('aberto', 'avisado', 'pago', 'cancelado', 'devolvido')),
  avisou_em     timestamptz,
  pago_em       timestamptz,
  recebido      integer,
  pagou         integer,
  a_mais        integer not null default 0,
  devolvido     integer not null default 0 check (devolvido >= 0),
  libera_em     timestamptz,
  parcelas      integer,
  teste         boolean not null default false,
  nota          text not null default '',
  pix_codigo    text,
  pix_id        text,
  mp_endereco   text,
  mp_pagamento  text,
  mp_situacao   text,
  mp_detalhe    text,
  mp_versao     timestamptz,
  mp_visto_em   timestamptz
);
create index if not exists presenca_pagamentos_convidado on presenca_pagamentos (convidado, criado_em);
create index if not exists presenca_pagamentos_pix on presenca_pagamentos (pix_id) where pix_id is not null;
create table if not exists presenca_historico (
  numero    bigint generated always as identity primary key,
  convidado text not null references presenca_convidados (codigo),
  quando    timestamptz not null default now(),
  texto     text not null
);
create index if not exists presenca_historico_convidado on presenca_historico (convidado, numero);
create table if not exists presenca_ajustes (
  chave    text primary key,
  valor    jsonb not null,
  mudou_em timestamptz not null default now()
);
create table if not exists presenca_tentativas (
  chave  text not null,
  quando timestamptz not null default now()
);
create index if not exists presenca_tentativas_chave on presenca_tentativas (chave, quando);
`;

/**
 * @typedef {{ query(texto: string, valores?: unknown[]): Promise<{ rows: any[], rowCount?: number | null }> }} Conversa
 * @typedef {Conversa & { connect(): Promise<Conversa & { release(erro?: Error | boolean): void }> }} Piscina
 */

/** @type {Piscina | null} */
let piscina = null;
/** @type {Promise<void> | null} */
let preparo = null;

const endereco = () => process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
export const temBanco = () => !!piscina || !!endereco();
/** Nos testes entra outro banco no lugar. @param {Piscina | null} outra */
export function usarBanco(outra) { piscina = outra; preparo = null; }

/** Lê o endereço à mão: os avisos extras dele (channel_binding e afins) não são para o servidor de conexões. @param {string} url */
export function lerEndereco(url) {
  const u = new URL(url), casa = ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
  return {
    host: u.hostname, port: Number(u.port || 5432), user: decodeURIComponent(u.username), password: decodeURIComponent(u.password),
    database: decodeURIComponent(u.pathname.slice(1)) || 'postgres',
    // o certificado do Neon é público e dá para conferir; outros servidores usam certificado próprio
    ssl: casa ? false : { rejectUnauthorized: /\.neon\.tech$/.test(u.hostname) },
  };
}

function abrir() {
  const p = new pg.Pool({ ...lerEndereco(endereco()), max: 4, idleTimeoutMillis: 5000, connectionTimeoutMillis: 12_000, query_timeout: 12_000 });
  p.on('error', (e) => console.error('uma conexão parada caiu', /** @type {{ code?: string }} */ (e).code ?? e.message));
  // fecha as conexões paradas antes de a Vercel adormecer a função
  attachDatabasePool(p);
  return /** @type {Piscina} */ (/** @type {unknown} */ (p));
}

async function preparar() {
  const p = /** @type {Piscina} */ (piscina);
  try {
    const { rows } = await p.query(`select valor from presenca_ajustes where chave = 'versao'`);
    // durante uma publicação, a versão de antes ainda atende por alguns instantes: ela não pode voltar o número para trás
    if (rows[0]?.valor >= VERSAO) return;
  } catch (e) { if (/** @type {{ code?: string }} */ (e).code !== '42P01') throw e; }
  const c = await p.connect();
  try {
    await c.query('begin');
    // duas visitas ao mesmo tempo na estreia: uma espera a outra
    await c.query('select pg_advisory_xact_lock(9102028)');
    for (const comando of ESQUEMA.split(/;\s*\n/).filter((t) => t.trim())) await c.query(comando);
    await c.query(`insert into presenca_ajustes (chave, valor) values ('versao', $1::jsonb) on conflict (chave) do update set valor = excluded.valor, mudou_em = now()`, [JSON.stringify(VERSAO)]);
    await c.query('commit');
    c.release();
  } catch (e) { await c.query('rollback').catch(() => {}); c.release(true); throw e; }
}

/**
 * Faz tudo ou nada: se algo falhar no meio, o banco volta para como estava.
 * @template T @param {(c: Conversa) => Promise<T>} fazer @returns {Promise<T>}
 */
export async function juntos(fazer) {
  const c = await (await banco()).connect();
  try {
    await c.query('begin');
    const r = await fazer(c);
    await c.query('commit');
    c.release();
    return r;
  } catch (e) { await c.query('rollback').catch(() => {}); c.release(!(e instanceof Recusa)); throw e; }
}

async function banco() {
  piscina ??= abrir();
  preparo ??= preparar().catch((e) => { preparo = null; throw e; });
  await preparo;
  return piscina;
}

/** @param {string} texto @param {unknown[]} [valores] @returns {Promise<any[]>} */
export async function consultar(texto, valores = []) { return (await (await banco()).query(texto, valores)).rows; }
/** Primeira linha, ou nada. @param {string} texto @param {unknown[]} [valores] @returns {Promise<any | null>} */
export async function uma(texto, valores = []) { return (await consultar(texto, valores))[0] ?? null; }

/**
 * Conta esta tentativa e diz se ainda pode. Vale por chave (de onde veio, por exemplo) dentro da janela em minutos.
 * @param {string} chave @param {number} maximo @param {number} minutos
 */
export async function podeTentar(chave, maximo, minutos) {
  // a recusa não conta: numa festa com uma internet só, quem insiste manteria todo mundo esperando
  const r = await uma(`with antes as (select count(*)::int as n from presenca_tentativas where chave = $1 and quando > now() - make_interval(mins => $2)),
    nova as (insert into presenca_tentativas (chave) select $1 from antes where n < $3)
    select n from antes`, [chave, minutos, maximo]);
  // de vez em quando joga fora as antigas
  if (Math.random() < 0.02) await consultar(`delete from presenca_tentativas where quando < now() - interval '2 days'`);
  return r.n < maximo;
}
