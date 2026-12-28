// O único lugar que liga este site ao núcleo da confirmação. Ele só é baixado quando alguém toca em confirmar.
import type { Pessoa, PresencaFeita } from './lembranca.ts';

interface Opcoes {
  origem: 'save-the-date';
  gesto(palco: HTMLElement, quem: { nome: string; pessoas: Pessoa[] }, fim: AbortSignal): Promise<{ assinatura?: string }>;
  lembranca(palco: HTMLElement, presenca: PresencaFeita): void | Promise<void>;
  textos?: Record<string, string>;
}
interface Nucleo { abrirConfirmacao(o: Opcoes): void }
// o núcleo chega por cópia do convite (npm run nucleo): sem ele a lista vem vazia e o site monta do mesmo jeito
const nucleo = import.meta.glob<Nucleo>('../nucleo/cliente/confirmar.ts');

let abrindo = false;
export async function confirmar(botao?: HTMLButtonElement) {
  if (abrindo) return;
  abrindo = true; botao?.setAttribute('aria-disabled', 'true');
  try {
    const abrir = nucleo['../nucleo/cliente/confirmar.ts'];
    if (!abrir) throw new Error('o núcleo da confirmação ainda não foi copiado para este site');
    const [{ abrirConfirmacao }, { gesto }, { lembranca }] = await Promise.all([abrir(), import('./gesto.ts'), import('./lembranca.ts')]);
    abrirConfirmacao({ origem: 'save-the-date', gesto, lembranca, textos: { gesto: 'Segure o dia 9 até o coração fechar', gestoNota: '' } });
  } catch (e) {
    console.warn('confirmação', e);
    const aviso = document.querySelector<HTMLElement>('.aviso')!;
    aviso.hidden = false; aviso.scrollIntoView({ block: 'center', behavior: 'smooth' });
  } finally { abrindo = false; botao?.removeAttribute('aria-disabled'); }
}
/** O celular recarregou a página com a confirmação aberta, ou o endereço já pede para confirmar. */
export const deveRetomar = () => (history.state as { folha?: unknown } | null)?.folha === 'presenca' || new URLSearchParams(location.search).has('confirmar');
