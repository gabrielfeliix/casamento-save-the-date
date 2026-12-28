// Quem já acertou, quanto falta e quanto o reajuste custaria. O site e o painel mostram, e o servidor cobra, pela mesma conta.

/**
 * @typedef {import('./casamento.js').Pessoa} Pessoa
 * @typedef {{ valor: number, crianca: { ate: number, valor: number } }} Precos valores de hoje, em centavos. `ate` zero: não existe preço de criança
 * @typedef {{ estado: string, adultos: number, criancas: number, valor_adulto: number, valor_crianca: number, valor: number, espera?: boolean, teste?: boolean, diferenca?: number }} Pago
 * `espera`: a pessoa já pagou e quem recebe ainda não liberou. `diferenca`: negativa é o que já voltou para a pessoa, positiva é o que chegou a mais
 * @typedef {{ adultos: number, criancas: number }} Quantos
 * @typedef {{ total: number, pago: number, falta: number, adultos: number, criancas: number, faltam: Quantos, cobrar: number, cobrarDe: Quantos, sobra: number, reajuste: { pessoas: number, valor: number } }} Conta
 */

const soma = (/** @type {number[]} */ l) => l.reduce((s, n) => s + n, 0);

/**
 * Quem já pagou está quitado, mesmo que o valor suba: o valor de hoje só vale para quem falta.
 * `cobrar` é o que uma cobrança nova pediria agora: tira também o Pix que a pessoa avisou e ainda não foi conferido, para ninguém pagar duas vezes.
 * O que voltou para a pessoa sai primeiro da sobra; passando dela, quem recebeu de volta o valor inteiro deixa de estar quitado.
 * @param {{ resposta: string, pessoas: readonly Pessoa[], teste?: boolean }} quem @param {readonly Pago[]} todos do mais antigo para o mais novo @param {Precos} precos @returns {Conta}
 */
export function contar({ resposta, pessoas, teste }, todos, precos) {
  // pagamento de mentira só vale na confirmação de teste: sem a marca, ele não pode quitar ninguém
  const pagamentos = teste ? todos : todos.filter((p) => !p.teste);
  const vao = resposta === 'vou' ? pessoas : [], comCrianca = precos.crianca.ate > 0;
  const criancas = comCrianca ? vao.filter((p) => p.crianca).length : 0, adultos = vao.length - criancas;
  const quanto = (/** @type {Quantos} */ q) => q.adultos * precos.valor + q.criancas * precos.crianca.valor;
  /** O preço que cada pessoa já quitada pagou. @param {readonly Pago[]} lista */
  const quitar = (lista) => {
    const inteiras = lista.flatMap((p) => Array(p.adultos).fill(p.valor_adulto)), meias = lista.flatMap((p) => Array(p.criancas).fill(p.valor_crianca));
    /** @type {number[]} */ const deAdultos = inteiras.splice(0, adultos);
    /** @type {number[]} */ const deCriancas = meias.splice(0, criancas);
    // quem foi pago como adulto e depois virou criança não paga de novo
    deCriancas.push(...inteiras.splice(0, criancas - deCriancas.length));
    // o casal desligou o preço de criança: quem pagou por ele continua quitado
    if (!comCrianca) deAdultos.push(...meias.splice(0, adultos - deAdultos.length));
    const saldo = soma(inteiras) + soma(meias) + soma(lista.map((p) => p.diferenca ?? 0));
    let devolvido = Math.max(0, -saldo);
    for (const l of [deAdultos, deCriancas]) for (let i = l.length - 1; i >= 0; i--) if (l[i] && l[i] <= devolvido) devolvido -= l.splice(i, 1)[0];
    return { deAdultos, deCriancas, sobra: Math.max(0, saldo), faltam: { adultos: adultos - deAdultos.length, criancas: criancas - deCriancas.length } };
  };
  const pagos = pagamentos.filter((p) => p.estado === 'pago'), { deAdultos, deCriancas, sobra, faltam } = quitar(pagos);
  const cobrarDe = quitar(pagamentos.filter((p) => p.estado === 'pago' || p.estado === 'avisado' || p.espera)).faltam, falta = quanto(faltam);
  const subiu = [...deAdultos.map((v) => precos.valor - v), ...deCriancas.map((v) => precos.crianca.valor - v)].filter((d) => d > 0);
  return {
    total: soma(deAdultos) + soma(deCriancas) + falta, pago: soma(pagos.map((p) => p.valor + (p.diferenca ?? 0))), falta, adultos, criancas, faltam,
    cobrar: quanto(cobrarDe), cobrarDe, sobra, reajuste: { pessoas: subiu.length, valor: soma(subiu) },
  };
}

/** @typedef {'nao' | 'pago' | 'conferir' | 'analise' | 'parte' | 'depois' | 'dia' | 'agora' | 'semEscolha'} Situacao */
/** Em que pé está o acerto de uma confirmação. @param {{ resposta: string, acerto: import('./casamento.js').Acerto | null }} g @param {Conta} conta @param {readonly Pago[]} pagamentos @returns {Situacao} */
export function situacaoDe(g, conta, pagamentos) {
  if (g.resposta !== 'vou') return 'nao';
  if (!conta.falta) return 'pago';
  if (pagamentos.some((p) => p.estado === 'avisado')) return 'conferir';
  if (pagamentos.some((p) => p.espera)) return 'analise';
  if (conta.pago) return 'parte';
  return g.acerto ?? 'semEscolha';
}
/** @type {Record<Situacao, string>} */
export const EM_PALAVRAS = {
  nao: 'Não vai', pago: 'Pago', conferir: 'Pix para conferir', analise: 'Pagamento em análise', parte: 'Pagou uma parte', depois: 'Vai passar depois',
  dia: 'Paga no dia, no restaurante', agora: 'Começou a pagar pelo site', semEscolha: 'Ainda não escolheu',
};
