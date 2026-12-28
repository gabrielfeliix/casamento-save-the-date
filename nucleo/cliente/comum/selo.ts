import { desenho, el } from './dom.ts';

export type Cor = 'bom' | 'espera' | 'parado' | 'ruim';
const SINAL: Record<Cor, string[]> = {
  bom: ['M4.500 12.500l5 5L19.500 6.500'],
  espera: ['M12 3.500a8.500 8.500 0 1 0 0 17a8.500 8.500 0 1 0 0-17Z', 'M12 7.500V12l3 2.200'],
  parado: ['M9 6v12', 'M15 6v12'],
  ruim: ['M9.500 5.500L4.500 10.500l5 5', 'M5 10.500h9a5 5 0 0 1 0 9h-3'],
};
/** Em que pé está: sempre com desenho e palavra, nunca só a cor. */
export const selo = ({ texto, cor }: { texto: string; cor: Cor }) => el('span', { classe: `selo selo-${cor}` }, desenho('0 0 24 24', SINAL[cor], 'selo-sinal'), texto);
