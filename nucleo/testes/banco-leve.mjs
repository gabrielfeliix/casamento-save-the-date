// @ts-nocheck
// Um Postgres inteiro dentro do Node (PGlite), com a mesma cara do conjunto de conexões do pg.
import { PGlite } from '@electric-sql/pglite';

/** @param {string} [pasta] @returns {any} */
export function bancoLeve(pasta) {
  const db = new PGlite(pasta); let fila = Promise.resolve();
  // uma conexão só: quem abre uma transação segura as outras até acabar
  const connect = async () => {
    let soltar; const antes = fila; fila = new Promise((ok) => { soltar = ok; }); await antes;
    return { query: async (t, v) => (v ? db.query(t, v) : (await db.exec(t)).at(-1) ?? { rows: [] }), release: () => soltar() };
  };
  return { connect, async query(t, v) { const c = await connect(); try { return await c.query(t, v ?? []); } finally { c.release(); } }, fechar: () => db.close() };
}
