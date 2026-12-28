// O que muda depois que o site está no ar: o valor de hoje, as formas de acertar e se a confirmação está aberta.
export interface Casamento { aberta: boolean; valor: number; formas: { agora: boolean; depois: boolean; dia: boolean } }
const PADRAO: Casamento = { aberta: true, valor: 11900, formas: { agora: true, depois: true, dia: false } };

let pedido: Promise<Casamento> | null = null;
/** Sem resposta do servidor, vale o combinado de hoje: a página nunca fica sem o valor. */
export const buscarCasamento = () => pedido ??= fetch('/api/casamento', { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(8000) }).then(async (r) => {
  if (!r.ok) return PADRAO;
  const d = await r.json() as Partial<Casamento>;
  return { aberta: d.aberta !== false, valor: Number(d.valor) > 0 ? Number(d.valor) : PADRAO.valor, formas: d.formas ?? PADRAO.formas };
}).catch(() => PADRAO);

export const reais = (centavos: number) => (centavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: centavos % 100 ? 2 : 0 });
const ou = new Intl.ListFormat('pt-BR', { type: 'disjunction' });
export function comoAcertar({ agora, depois, dia }: Casamento['formas']) {
  const f = [agora && 'paga já', depois && 'passa o valor depois', dia && 'acerta no dia da festa'].filter((x) => x !== false);
  return f.length > 1 ? `Você confirma agora e escolhe: ${ou.format(f)}` : f.length ? `Você confirma agora e ${f[0]}` : 'Você confirma agora e a gente combina o resto com você';
}

/** Quem já confirmou neste aparelho (o núcleo guarda aqui). */
export function minhaPresenca(): { codigo: string; nome: string } | null {
  try { const l = JSON.parse(localStorage.getItem('minhas-presencas') ?? '[]') as { codigo?: unknown; nome?: unknown }[]; const m = l.find((x) => typeof x?.codigo === 'string' && typeof x.nome === 'string'); return m ? m as { codigo: string; nome: string } : null; } catch { return null; }
}
