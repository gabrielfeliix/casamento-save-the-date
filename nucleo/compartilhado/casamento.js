// O que o site e o servidor precisam saber do casamento, e as regras de escrita que valem dos dois lados.

export const CASAMENTO = {
  noivos: 'Gabriel e Dayseanne',
  dia: '2027-10-09',
  hora: '15:20',
  comeca: '2027-10-09T15:20:00-03:00',
  lugar: 'Restaurante Tábua de Carne',
  endereco: 'Via Costeira, Natal/RN',
};
export const FUSO = 'America/Fortaleza';
/** Último mês para passar o valor quando o casal não marcou um prazo. */
const ULTIMO_MES = '2027-09';
export const SITES = /** @type {const} */ (['save-the-date', 'convite']);
/** @typedef {typeof SITES[number]} Site */
/** @typedef {'agora' | 'depois' | 'dia'} Acerto */
/** @typedef {{ nome: string, crianca: boolean }} Pessoa */

const data = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' });
/** O dia de hoje em Natal, como AAAA-MM-DD. */
export const hoje = (agora = new Date()) => data.format(agora);

/** Os meses que a pessoa pode escolher para passar o valor, como AAAA-MM. @param {string} dia AAAA-MM-DD @param {string} [prazo] AAAA-MM-DD ou vazio */
export function mesesParaAcertar(dia, prazo = '') {
  const fim = (prazo || ULTIMO_MES).slice(0, 7), meses = [dia.slice(0, 7)];
  for (let m = meses[0]; m < fim;) {
    const [ano, mes] = m.split('-').map(Number);
    meses.push(m = mes === 12 ? `${ano + 1}-01` : `${ano}-${String(mes + 1).padStart(2, '0')}`);
  }
  return meses;
}
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
/** "2027-03" vira "março de 2027". @param {string} mes */
export const nomeDoMes = (mes) => `${MESES[Number(mes.slice(5, 7)) - 1]} de ${mes.slice(0, 4)}`;

export const quantasPessoas = (/** @type {number} */ n) => `${n} ${n === 1 ? 'pessoa' : 'pessoas'}`;
const lista = new Intl.ListFormat('pt-BR');
/** "Ana, João e Bia". @param {string[]} nomes */
export const juntarNomes = (nomes) => lista.format(nomes);

/** Sem acento, sem maiúscula e sem espaço sobrando: para comparar nomes. @param {string} t */
export const igualar = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** @param {string} nome */
export const primeiroNome = (nome) => igualar(nome).split(' ')[0];

/** WhatsApp do Brasil só com números, com o 55 na frente. Vazio quando não veio nada e nulo quando o número não existe. @param {string} v */
export function lerWhatsapp(v) {
  const n = v.replace(/\D/g, '');
  if (!n) return '';
  const sem55 = n.length >= 12 && n.startsWith('55') ? n.slice(2) : n.replace(/^0+/, '');
  return /^[1-9][1-9](9\d{8}|[2-5]\d{7})$/.test(sem55) ? `55${sem55}` : null;
}
/** 5584999990000 vira "84 99999 0000". @param {string} whatsapp */
export const mostrarWhatsapp = (whatsapp) => whatsapp.replace(/^55(\d{2})(\d{4,5})(\d{4})$/, '$1 $2 $3');

/** O traço feito com o dedo, escrito como caminho de SVG só com M e L. */
export const ASSINATURA_MAXIMA = 24 * 1024;
/** @param {string} t */
export const assinaturaVale = (t) => t.length <= ASSINATURA_MAXIMA && /^M[ML\d., -]+$/.test(t);
