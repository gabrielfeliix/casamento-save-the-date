// A lista de quem vai em planilha, uma pessoa por linha. Serve para levar ao restaurante e é também a cópia de segurança do casal.
import { FUSO, mostrarWhatsapp, nomeDoMes } from './casamento.js';
import { EM_PALAVRAS } from './contas.js';

/**
 * @typedef {import('./contas.js').Situacao} Situacao
 * @typedef {{ nome: string, whatsapp: string, resposta: string, pessoas: readonly import('./casamento.js').Pessoa[], situacao: Situacao, conta: import('./contas.js').Conta, acerto: string | null, mes: string | null,
 *   noSaveTheDate: string | Date | null, noConvite: string | Date | null, criadoEm: string | Date, recado: string, nota: string, teste: boolean }} Linha
 */

/** De onde veio a confirmação, sem jargão. @param {Pick<Linha, 'noSaveTheDate' | 'noConvite'>} g */
export const veioDe = (g) => (g.noSaveTheDate && g.noConvite ? 'Save the Date e convite' : g.noSaveTheDate ? 'Save the Date' : g.noConvite ? 'Convite' : 'Anotado por nós');
/** @param {Pick<Linha, 'situacao' | 'conta'>} g */
export const acertoEmPalavras = ({ situacao, conta }) => {
  const todos = conta.adultos + conta.criancas;
  return situacao === 'parte' ? `Pagou ${todos - conta.faltam.adultos - conta.faltam.criancas} de ${todos}` : EM_PALAVRAS[situacao];
};

/** Texto que começa com sinal de conta viraria fórmula na planilha: a aspa na frente impede. @param {string} v */
const celula = (v) => { const t = /^\s*[=+\-@]/.test(v) ? `'${v}` : v; return /[";\n\r]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t; };
const quando = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: FUSO });

const TITULOS = ['Número', 'Nome', 'Adulto ou criança', 'Confirmação de', 'Pessoas juntas', 'Acerto', 'Mês combinado', 'WhatsApp', 'Confirmou por', 'Confirmou em', 'Recado', 'Nossa nota'];
/** Separada por ponto e vírgula e com a marca de acentuação, como o Excel em português espera. @param {readonly Linha[]} convidados */
export function planilha(convidados) {
  let n = 0;
  const vao = convidados.filter((g) => g.resposta === 'vou' && !g.teste).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const linhas = vao.flatMap((g) => g.pessoas.map((p, i) => [
    String(++n), p.nome, p.crianca && g.conta.criancas ? 'Criança' : 'Adulto', g.nome, String(g.pessoas.length), acertoEmPalavras(g), g.situacao === 'depois' && g.mes ? nomeDoMes(g.mes) : '',
    // o que é da confirmação inteira aparece uma vez só, na linha de quem confirmou
    ...(i ? ['', '', '', '', ''] : [mostrarWhatsapp(g.whatsapp), veioDe(g), quando.format(new Date(g.criadoEm)).replace(',', ''), g.recado, g.nota]),
  ]));
  return `\ufeff${[TITULOS, ...linhas].map((l) => l.map(celula).join(';')).join('\r\n')}\r\n`;
}
