// O único lugar que liga este site ao núcleo da confirmação. Ele só é baixado quando alguém toca em confirmar.
import { boneco, type Cena, type Roteiro } from './boneco.ts';
import { el } from './comum/dom.ts';
import type { Pessoa, PresencaFeita } from './lembranca.ts';

interface Opcoes {
  origem: 'save-the-date';
  gesto(palco: HTMLElement, quem: { nome: string; pessoas: Pessoa[] }, fim: AbortSignal): Promise<{ assinatura?: string }>;
  lembranca(palco: HTMLElement, presenca: PresencaFeita): void | Promise<void>;
  aoPasso?(passo: string, palco: HTMLElement): void;
  textos?: Record<string, string>;
}
interface Nucleo { abrirConfirmacao(o: Opcoes): void }
// o núcleo chega por cópia do convite (npm run nucleo): sem ele a lista vem vazia e o site monta do mesmo jeito
const nucleo = import.meta.glob<Nucleo>('../nucleo/cliente/confirmar.ts');

/** Quem acompanha a pessoa na toalha ao lado, na tela grande: a animação e o roteiro de poses. No passo do gesto os dois já estão na folhinha. */
const NA_MESA: Record<string, { tira: Cena; ordem: Roteiro } | undefined> = {
  acerto: { tira: 'rodizio', ordem: [[0, 1600], [1, 1500], [2, 1900], [3, 2100]] },
  pronto: { tira: 'pular', ordem: [[0, 700], [1, 60], [2, 0], [3, 70], [4, 40], [3, 70], [4, 60], [5, 2600]] },
}, ACENAM = { tira: 'acenar' as Cena, ordem: [[0, 0], [1, 0], [2, 0], [1, 0], [0, 0], [4, 1800], [5, 900]] as Roteiro };
let naMesa: Cena | null = null, soltar = () => {};
function porNaMesa(passo: string, palco: HTMLElement) {
  if (passo === 'gesto' || !matchMedia('(min-width: 900px) and (min-height: 600px)').matches) return soltar();
  const { tira, ordem } = NA_MESA[passo] ?? ACENAM;
  // de um passo para o outro a cena pode ser a mesma: ela continua de onde está
  if (naMesa === tira && palco.childElementCount) return;
  soltar();
  const gente = el('div', { classe: 'cena-boneco' });
  palco.replaceChildren(el('div', { classe: `eles eles-${tira}` }, el('span', { classe: 'chao' }), gente));
  const b = boneco(gente, tira);
  void b.roteiro(ordem);
  naMesa = tira;
  soltar = () => { b.fim(); palco.replaceChildren(); naMesa = null; soltar = () => {}; };
}

let abrindo = false;
export async function confirmar(botao?: HTMLButtonElement) {
  if (abrindo) return;
  abrindo = true; botao?.setAttribute('aria-disabled', 'true');
  try {
    const abrir = nucleo['../nucleo/cliente/confirmar.ts'];
    if (!abrir) throw new Error('o núcleo da confirmação ainda não foi copiado para este site');
    const [{ abrirConfirmacao }, { gesto }, { lembranca }] = await Promise.all([abrir(), import('./gesto.ts'), import('./lembranca.ts')]);
    soltar();
    abrirConfirmacao({ origem: 'save-the-date', gesto, lembranca, aoPasso: porNaMesa, textos: { gesto: 'Segure o dia 9 até o coração fechar', gestoNota: '', gestoPasso: 'O dia 9' } });
  } catch (e) {
    console.warn('confirmação', e);
    const aviso = document.querySelector<HTMLElement>('.aviso')!;
    aviso.hidden = false; aviso.scrollIntoView({ block: 'center', behavior: 'smooth' });
  } finally { abrindo = false; botao?.removeAttribute('aria-disabled'); }
}
/** O celular recarregou a página com a confirmação aberta, ou o endereço já pede para confirmar. */
export const deveRetomar = () => (history.state as { folha?: unknown } | null)?.folha === 'presenca' || new URLSearchParams(location.search).has('confirmar');
