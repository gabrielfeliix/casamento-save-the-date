// O que está sendo preenchido no painel fica guardado neste aparelho: o celular descarta a página de quem sai para ver outro aplicativo.

export interface Rascunho {
  /** Que folha é esta e de quem ela fala. */
  tipo: string; id: string | null;
  /** Só os campos mexidos, do mais antigo para o último: repor nessa ordem refaz as contas entre eles, e o que o outro mudou continua valendo. */
  campos: [nome: string, valor: string | boolean][];
  /** Vai junto para o envio repetido não criar dois. */
  tentativa?: string;
  /** Os nomes de quem vai: a quantidade de campos muda, então eles são guardados à parte. */
  pessoas?: { nome: string; crianca: boolean }[];
}
const CHAVE = 'presenca-painel-escrevendo';
const ler = (): Record<string, Rascunho | undefined> => { try { return JSON.parse(sessionStorage.getItem(CHAVE) ?? '{}'); } catch { return {}; } };
export const lerRascunho = (onde: string): Rascunho | null => ler()[onde] ?? null;
export function guardarRascunho(onde: string, r: Rascunho | null) {
  try { sessionStorage.setItem(CHAVE, JSON.stringify({ ...ler(), [onde]: r ?? undefined })); } catch { /* sem armazenamento */ }
}
export function esquecerRascunhos() { try { sessionStorage.removeItem(CHAVE); } catch { /* sem armazenamento */ } }

function repor(raiz: HTMLElement, nome: string, valor: string | boolean) {
  const todos = [...raiz.querySelectorAll<HTMLInputElement>(`[name="${nome}"]`)], c = todos[0]?.type === 'radio' ? todos.find((x) => x.value === valor) : todos[0];
  if (!c || c.disabled) return;
  if (c.type === 'radio') c.checked = true; else if (c.type === 'checkbox') c.checked = !!valor; else c.value = String(valor);
  for (const e of ['input', 'change']) c.dispatchEvent(new Event(e, { bubbles: true }));
}
/** Repõe o que `antes` guardou e passa a guardar cada mudança. */
export function acompanhar(raiz: HTMLElement, onde: string, base: Omit<Rascunho, 'campos'>, antes: Rascunho | null) {
  let campos = new Map(antes?.campos), pessoas = antes?.pessoas;
  const guardar = () => { if (raiz.isConnected) guardarRascunho(onde, { ...base, campos: [...campos], pessoas }); };
  for (const [nome, valor] of [...campos]) repor(raiz, nome, valor);
  raiz.addEventListener('input', (e) => {
    const c = e.target as HTMLInputElement;
    if (!c.name) return;
    campos.delete(c.name); campos.set(c.name, c.type === 'checkbox' ? c.checked : c.value);
    guardar();
  });
  return {
    guardar,
    comPessoas(novas: Rascunho['pessoas']) { pessoas = novas; guardar(); },
    limpar() { campos = new Map(); pessoas = undefined; guardarRascunho(onde, null); },
  };
}
