// Contas em centavos inteiros. O site mostra e o servidor cobra com as mesmas funções, para os dois chegarem ao mesmo valor.
// As taxas são em centésimos de por cento: 498 é 4,98%.

/** O que a operadora tira de um valor, sempre arredondado a favor dela. @param {number} centavos @param {number} taxa */
export const desconto = (centavos, taxa) => Math.ceil((centavos * taxa) / 10000);

/**
 * O menor valor a cobrar para que, descontada a taxa, chegue o valor inteiro do rodízio.
 * @param {number} centavos @param {number} taxa
 */
export function comTaxa(centavos, taxa) {
  let cobrado = Math.ceil((centavos * 10000) / (10000 - taxa));
  while (cobrado - desconto(cobrado, taxa) < centavos) cobrado++;
  return cobrado;
}

const inteiro = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 0, maximumFractionDigits: 0 });
const quebrado = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
/** 23800 vira "R$ 238" e 10525 vira "R$ 105,25". @param {number} centavos */
export const deCentavos = (centavos) => (centavos % 100 ? quebrado : inteiro).format(centavos / 100);
