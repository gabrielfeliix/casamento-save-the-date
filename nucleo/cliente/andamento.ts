// Em que pé está o rodízio de quem vai, em palavras. Só contas e texto, sem tela.
import { nomeDoMes } from '../compartilhado/casamento.js';
import { deCentavos } from '../compartilhado/dinheiro.js';
import type { Conta, Presenca } from './api.ts';
import type { Cor } from './comum/selo.ts';

/** O que uma cobrança pediria agora: não conta o Pix que a pessoa já avisou e a gente ainda vai conferir. */
export const aCobrar = (c: Conta) => c.cobrar ?? c.falta;
export const faltaAcertar = (p: Presenca) => p.resposta === 'vou' && aCobrar(p.conta) > 0;

export function andamento(p: Presenca): { texto: string; nota: string; cor: Cor } | null {
  const { conta, pagamento, acerto, mes } = p;
  if (p.resposta !== 'vou' || !conta.total) return null;
  // saiu gente depois de pagar: a diferença volta para a pessoa
  const aMais = conta.pago - conta.total;
  if (!conta.falta) return { texto: 'Rodízio acertado', cor: 'bom', nota: aMais > 0 ? `Recebemos ${deCentavos(conta.pago)} e agora são ${deCentavos(conta.total)}. A gente combina com você a devolução de ${deCentavos(aMais)}.`
    : pagamento?.direto ? 'Você já pagou ao restaurante. Obrigado de coração.' : `Recebemos ${deCentavos(conta.pago || conta.total)}. Obrigado de coração.` };
  if (pagamento?.estado === 'avisado') return { texto: `Pix de ${deCentavos(pagamento.total)} a caminho`, nota: 'A gente confere na conta e marca aqui. Você não precisa fazer mais nada.', cor: 'espera' };
  if (pagamento?.espera) return { texto: 'Pagamento em análise', nota: 'A operadora está conferindo e a gente marca aqui quando entrar. Não pague de novo.', cor: 'espera' };
  const quanto = deCentavos(conta.falta);
  if (acerto === 'depois') return { texto: mes ? `${quanto} em ${nomeDoMes(mes)}` : `${quanto} para pagar depois`, nota: 'A gente chama você no WhatsApp quando chegar a hora.', cor: 'espera' };
  if (acerto === 'dia') return { texto: `${quanto} no dia, no restaurante`, nota: 'Você paga direto ao restaurante, no dia do casamento.', cor: 'espera' };
  return { texto: `${acerto ? 'Falta pagar' : 'Falta combinar'} ${quanto}`, nota: conta.pago ? `Já recebemos ${deCentavos(conta.pago)}. O que falta é de quem entrou depois.` : 'Você pode pagar agora ou escolher um mês para pagar depois.', cor: 'parado' };
}
