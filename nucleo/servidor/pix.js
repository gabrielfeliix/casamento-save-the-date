// O código do Pix para a chave do casal: o copia e cola do padrão do Banco Central, montado aqui mesmo, sem operadora no meio.
import { Recusa } from './resposta.js';

/** @typedef {'aleatoria' | 'cpf' | 'celular' | 'email' | 'cnpj'} TipoDeChave */
/** @type {readonly TipoDeChave[]} */
export const TIPOS = ['aleatoria', 'cpf', 'celular', 'email', 'cnpj'];

/** @param {string} base @param {number[]} pesos */
const digito = (base, pesos) => { const r = pesos.reduce((s, p, i) => s + (base.charCodeAt(i) - 48) * p, 0) % 11; return r < 2 ? 0 : 11 - r; };
/** @param {string} c */
const cpfValido = (c) => /^\d{11}$/.test(c) && !/^(\d)\1+$/.test(c)
  && digito(c, [10, 9, 8, 7, 6, 5, 4, 3, 2]) === Number(c[9]) && digito(c, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]) === Number(c[10]);
/** O CNPJ novo também tem letras. @param {string} c */
const cnpjValido = (c) => /^[A-Z0-9]{12}\d{2}$/.test(c) && !/^(.)\1+$/.test(c)
  && digito(c, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]) === Number(c[12]) && digito(c, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]) === Number(c[13]);

/** Deixa a chave do jeito que o Banco Central guarda, ou diz o que está errado. @param {TipoDeChave} tipo @param {string} digitada */
export function arrumarChave(tipo, digitada) {
  const t = digitada.trim(), numeros = t.replace(/\D/g, '');
  switch (tipo) {
    case 'aleatoria': {
      const c = t.toLowerCase();
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(c)) throw new Recusa('A chave aleatória tem 36 caracteres, com letras, números e hífens. Copie do aplicativo do banco.');
      return c;
    }
    case 'cpf': if (!cpfValido(numeros)) throw new Recusa('Esse CPF não confere'); return numeros;
    case 'cnpj': {
      const c = t.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (!cnpjValido(c)) throw new Recusa('Esse CNPJ não confere');
      return c;
    }
    case 'celular': {
      const n = /^\+?55\d{10,11}$/.test(t.replace(/[\s().-]/g, '')) ? numeros.slice(2) : numeros;
      if (!/^[1-9][1-9]9\d{8}$/.test(n)) throw new Recusa('Escreva o celular com DDD, como 84 99999 0000');
      return `+55${n}`;
    }
    case 'email': {
      const c = t.toLowerCase();
      if (c.length > 77 || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(c)) throw new Recusa('Esse e-mail não parece certo');
      return c;
    }
    default: throw new Recusa('Escolha o tipo da chave Pix');
  }
}

/** Nome e cidade vão sem acento e no tamanho do padrão. @param {string} t @param {number} maximo */
export const semAcento = (t, maximo) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 .-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maximo).trim();

/** CRC-16/CCITT-FALSE, o verificador do padrão. @param {string} t */
export function crc16(t) {
  let c = 0xffff;
  for (const b of Buffer.from(t, 'utf8')) {
    c ^= b << 8;
    for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff;
  }
  return c.toString(16).toUpperCase().padStart(4, '0');
}

/** Um campo de dentro do código. @param {string} t @param {string} id */
const achar = (t, id) => { for (let i = 0; i + 4 <= t.length;) { const n = Number(t.slice(i + 2, i + 4)); if (t.slice(i, i + 2) === id) return t.slice(i + 4, i + 4 + n); i += 4 + n; } return ''; };
/** Lê de volta em que chave um código paga. Vazio quando não dá para saber. @param {string | null} codigo */
export const chaveDoCodigo = (codigo) => achar(achar(codigo ?? '', '26'), '01');
/** O nome que o banco mostra a quem paga. No código ele vem em maiúsculas e cortado em 25 letras: a palavra que ficou pela metade sai. @param {string | null} codigo */
export function nomeDoCodigo(codigo) {
  const n = achar(codigo ?? '', '59').trim();
  return (n.length < 25 ? n : n.replace(/\s+\S*$/, '')).toLowerCase().replace(/(^|\s)(?!d[aeo]s?\s)\S/g, (l) => l.toUpperCase());
}

/** @param {string} id @param {string} v */
const campo = (id, v) => {
  if (v.length < 1 || v.length > 99) throw new Error(`campo ${id} do Pix fora do tamanho`);
  return id + String(v.length).padStart(2, '0') + v;
};

/**
 * @param {{ chave: string, nome: string, cidade: string, centavos?: number, identificador?: string, descricao?: string }} d
 */
export function copiaECola({ chave, nome, cidade, centavos = 0, identificador = '***', descricao = '' }) {
  if (!/^(\*{3}|[A-Za-z0-9]{1,25})$/.test(identificador)) throw new Error('identificador do Pix fora do padrão');
  // a descrição aparece para quem paga; cabe o que sobrar dos 99 caracteres do bloco da chave
  const nota = semAcento(descricao, Math.max(0, 73 - chave.length));
  const conta = campo('00', 'br.gov.bcb.pix') + campo('01', chave) + (nota ? campo('02', nota) : '');
  const t = campo('00', '01') + campo('26', conta) + campo('52', '0000') + campo('53', '986')
    + (centavos > 0 ? campo('54', (centavos / 100).toFixed(2)) : '') + campo('58', 'BR')
    + campo('59', semAcento(nome, 25)) + campo('60', semAcento(cidade, 15)) + campo('62', campo('05', identificador)) + '6304';
  return t + crc16(t);
}
