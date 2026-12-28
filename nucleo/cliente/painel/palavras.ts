// Como o painel diz cada coisa: datas, valores, em que pé está e o que mandar no WhatsApp.
import { CASAMENTO, FUSO, hoje, igualar, juntarNomes, nomeDoMes, quantasPessoas } from '../../compartilhado/casamento.js';
import { acertoEmPalavras, veioDe } from '../../compartilhado/planilha.js';
import { deCentavos } from '../../compartilhado/dinheiro.js';
import { comoChamar } from '../comum/nome.ts';
import { site, type Convidado, type Pagamento, type Painel } from './dados.ts';

const hora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: FUSO });
const dia = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', timeZone: FUSO });
const diaComAno = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: FUSO });
const meioDia = (d: string) => new Date(`${d}T12:00:00-03:00`);

export function quando(texto: string, comHora = true) {
  const d = new Date(texto), aqui = hoje(), la = hoje(d), dias = Math.round((meioDia(aqui).getTime() - meioDia(la).getTime()) / 86_400_000);
  const base = dias === 0 ? 'hoje' : dias === 1 ? 'ontem' : dias === -1 ? 'amanhã' : (la.slice(0, 4) === aqui.slice(0, 4) ? dia : diaComAno).format(d);
  return comHora ? `${base} às\u00a0${hora.format(d)}` : base;
}
/** "2027-08-31" vira "31 de agosto de 2027". */
export const diaInteiro = (d: string) => diaComAno.format(meioDia(d));
export const esteMes = () => hoje().slice(0, 7);
/** O ano só aparece quando não é o de agora. */
export const mesCurto = (mes: string) => (mes.slice(0, 4) === hoje().slice(0, 4) ? nomeDoMes(mes).split(' ')[0] : nomeDoMes(mes));
export const maiuscula = (t: string) => t.charAt(0).toLocaleUpperCase('pt-BR') + t.slice(1);

export const emGrupos = (codigo: string) => codigo.replace(/(.{4})(?=.)/g, '$1 ');
export const porCento = (taxa: number) => `${(taxa / 100).toFixed(2).replace('.', ',')}%`;
export const quantos = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
/** "2 adultos e 1 criança", ou só "3 pessoas" quando ninguém é criança. */
export function quais({ adultos, criancas }: { adultos: number; criancas: number }) {
  if (!criancas) return quantasPessoas(adultos);
  return adultos ? `${quantos(adultos, 'adulto', 'adultos')} e ${quantos(criancas, 'criança', 'crianças')}` : quantos(criancas, 'criança', 'crianças');
}

/** De onde veio, no meio de uma frase. */
export const deOnde = (g: Convidado) => {
  const v = veioDe(g);
  return v === 'Anotado por nós' ? 'anotado por nós' : g.noSaveTheDate ? `pelo ${v.replace(' e convite', ' e pelo convite')}` : 'pelo convite';
};
export const quantosVao = (g: Convidado) => (g.resposta === 'vou' ? quantasPessoas(g.pessoas.length) : 'Não vai');

/** Passou do mês combinado e o valor não veio. */
export const venceu = (g: Convidado) => g.situacao === 'depois' && !!g.mes && g.mes < esteMes();
export type Cor = 'bom' | 'espera' | 'parado';
export type Sinal = 'certo' | 'relogio' | 'mes' | 'mesa' | 'pergunta' | 'nao';
/** Em que pé está o acerto, sempre em palavras. */
export function situacao(g: Convidado): { texto: string; cor: Cor; sinal: Sinal } {
  switch (g.situacao) {
    case 'pago': return { texto: 'Pago', cor: 'bom', sinal: 'certo' };
    case 'conferir': case 'analise': return { texto: acertoEmPalavras(g), cor: 'espera', sinal: 'relogio' };
    case 'parte': return { texto: acertoEmPalavras(g), cor: 'espera', sinal: 'relogio' };
    case 'depois':
      if (venceu(g)) return { texto: `Era para ${mesCurto(g.mes!)}`, cor: 'espera', sinal: 'mes' };
      return { texto: g.mes ? `Vai passar em ${mesCurto(g.mes)}` : 'Vai passar depois', cor: 'parado', sinal: 'mes' };
    case 'dia': return { texto: 'Paga no dia', cor: 'parado', sinal: 'mesa' };
    case 'agora': return { texto: 'Não terminou de pagar', cor: 'espera', sinal: 'relogio' };
    case 'semEscolha': return { texto: 'Ainda não escolheu', cor: 'espera', sinal: 'pergunta' };
    default: return { texto: 'Não vai', cor: 'parado', sinal: 'nao' };
  }
}

export const comoPagou = (p: Pagamento) => (p.meio === 'cartao' ? `Cartão${(p.parcelas ?? 1) > 1 ? ` em ${p.parcelas}x` : ''}` : p.meio === 'pix_asaas' ? 'Pix pelo Asaas' : p.meio === 'pix' ? 'Pix na nossa chave'
  : p.como === 'dinheiro' ? 'Dinheiro' : p.como === 'restaurante' ? 'Direto no restaurante' : 'Pix');
/** Quem confirma o pagamento no lugar do casal. Vazio quando são eles. */
export const operadora = (p: Pagamento) => (p.meio === 'cartao' ? 'Mercado Pago' : p.meio === 'pix_asaas' ? 'Asaas' : '');
export function estadoDe(p: Pagamento): { texto: string; cor: Cor; sinal: Sinal } {
  if (p.estado === 'pago') return { texto: 'Chegou', cor: 'bom', sinal: 'certo' };
  if (p.estado === 'avisado') return { texto: 'Para conferir', cor: 'espera', sinal: 'relogio' };
  if (p.espera) return { texto: 'Em análise', cor: 'espera', sinal: 'relogio' };
  return { texto: p.estado === 'devolvido' ? 'Devolvido' : p.estado === 'cancelado' ? 'Não chegou' : 'Não terminou', cor: 'parado', sinal: 'nao' };
}

/** Quem mais confirmou com o mesmo número: pode ser a mesma pessoa que escreveu o nome de outro jeito. */
export const mesmoNumero = (g: Convidado, { convidados }: Pick<Painel, 'convidados'>) => (g.whatsapp ? convidados.filter((x) => x.codigo !== g.codigo && x.whatsapp === g.whatsapp) : []);
/** A pessoa foi escrita com o mesmo nome em mais de uma confirmação? */
export const mesmoNome = (nome: string, { convidados }: Pick<Painel, 'convidados'>, menos = '') => convidados.find((x) => x.codigo !== menos && x.resposta === 'vou' && x.pessoas.some((p) => igualar(p.nome) === igualar(nome)));
/** Alguém desta confirmação está também em outra? É quem confirmou e foi somado pela família, ou quem recusou no outro site só com o nome e continua contando neste. */
export function repetidoEm(g: Convidado, { convidados }: Pick<Painel, 'convidados'>) {
  // só o primeiro nome não diz quem é: Ana e Ana costumam ser duas pessoas
  const daqui = [{ nome: g.nome }, ...(g.resposta === 'vou' ? g.pessoas : [])].map((p) => p.nome).filter((nome) => nome.trim().includes(' '));
  for (const x of convidados) {
    if (x.codigo === g.codigo || x.teste || (x.resposta !== 'vou' && g.resposta !== 'vou')) continue;
    const dela = [{ nome: x.nome }, ...(x.resposta === 'vou' ? x.pessoas : [])], nome = daqui.find((n) => dela.some((p) => igualar(p.nome) === igualar(n)));
    if (nome) return { nome, g: x };
  }
  return undefined;
}

/* ---------- WhatsApp ---------- */
export const linkDela = (g: Convidado) => `${site()}/meu?c=${g.codigo}`;
export type Mensagem = 'valor' | 'obrigado' | 'confirmar' | 'falta';
const ASSUNTO: Record<Mensagem, string> = { valor: 'Lembrar do valor', obrigado: 'Agradecer', confirmar: 'Pedir para confirmar de novo', falta: 'Responder com carinho' };
/** O que faz sentido mandar para esta pessoa agora. O primeiro é o mais provável. */
export const mensagensPara = (g: Convidado): { valor: Mensagem; texto: string }[] =>
  (g.situacao === 'nao' ? ['falta' as const] : g.situacao === 'pago' ? ['obrigado' as const, 'confirmar' as const] : ['valor' as const, 'confirmar' as const])
    .map((valor) => ({ valor, texto: valor === 'valor' && g.situacao === 'conferir' ? 'Pedir o comprovante do Pix' : ASSUNTO[valor] }));

const DIA = `${diaInteiro(CASAMENTO.dia)}, às ${CASAMENTO.hora.replace(':', 'h')}, no ${CASAMENTO.lugar}`;
function doValor(g: Convidado, link: string) {
  const { faltam, falta } = g.conta, quanto = `${deCentavos(falta)} para ${quais(faltam)}`, fim = `O valor vai inteiro para o restaurante. Está tudo neste link: ${link}`;
  switch (g.situacao) {
    case 'conferir': {
      const p = g.pagamentos.findLast((x) => x.estado === 'avisado')!;
      return `Vimos o seu aviso do Pix do rodízio, de ${deCentavos(p.total)}, e ainda não achamos ele na nossa conta. Você consegue mandar o comprovante por aqui?`;
    }
    case 'analise': return `O seu pagamento do rodízio está em análise, e isso às vezes demora um pouco. O resultado aparece neste link: ${link}`;
    case 'parte': return `Já recebemos o valor do rodízio de ${quantasPessoas(g.pessoas.length - faltam.adultos - faltam.criancas)}, muito obrigado! Falta o de ${quais(faltam)}: ${deCentavos(falta)}. ${fim}`;
    case 'agora': return `Que bom que você vem! Vimos que o pagamento do rodízio não terminou: ${quanto}. Se algo deu errado, fale com a gente. ${fim}`;
    case 'depois': {
      const mes = g.mes ?? '', agora = esteMes(), com = !mes ? `Falta só o valor do rodízio: ${quanto}.` : mes < agora ? `A gente tinha combinado o valor do rodízio para ${mesCurto(mes)}: ${quanto}. Se precisar de outro mês, é só mudar pelo link.`
        : mes === agora ? `Chegou o mês que você escolheu para passar o valor do rodízio: ${quanto}.` : `Você escolheu ${mesCurto(mes)} para passar o valor do rodízio: ${quanto}. Se quiser adiantar, já dá.`;
      return `${com} ${fim}`;
    }
    case 'dia': return `Está combinado: você paga o rodízio no dia, direto no restaurante. Pelo valor de hoje, são ${quanto}. Se preferir acertar antes, é por este link: ${link}`;
    default: return `Ficamos muito felizes que você vem! Falta só combinar o valor do rodízio: ${quanto}. Dá para acertar agora ou escolher o mês que ficar melhor para você. ${fim}`;
  }
}
/** Pagou e não vem mais, ou veio menos gente: o casal combina a devolução na mesma conversa. */
const devolver = ({ conta }: Convidado) => (conta.sobra ? ` Você passou ${deCentavos(conta.sobra)} a mais do rodízio. Como prefere receber de volta?` : '');
/** O texto pronto para mandar, conforme o assunto e em que pé a pessoa está. */
export function mensagem(g: Convidado, qual: Mensagem = mensagensPara(g)[0].valor) {
  const oi = `Oi, ${comoChamar(g.nome)}! Aqui é ${CASAMENTO.noivos}.`, link = linkDela(g), n = g.pessoas.length;
  if (qual === 'falta') return `${oi} Recebemos o seu aviso e vamos sentir a sua falta.${g.conta.sobra ? ` Você já tinha passado ${deCentavos(g.conta.sobra)} do rodízio. Como prefere receber de volta?` : ''} Se der certo de vir, é só mudar a resposta por este link: ${link}`;
  if (qual === 'obrigado') return `${oi} Recebemos o valor do rodízio${n > 1 ? ` de ${quantasPessoas(n)}` : ''}. Muito obrigado!${devolver(g)} Está tudo certo, e a gente se vê no dia ${DIA}. O seu lugar fica guardado aqui: ${link}`;
  if (qual === 'confirmar') return `${oi} O nosso casamento está chegando: dia ${DIA}, na Via Costeira. Você confirmou ${n > 1 ? `${quantasPessoas(n)}: ${juntarNomes(g.pessoas.map((p) => p.nome))}` : 'a sua presença'}. Continua de pé? É só abrir este link e confirmar de novo: ${link}`;
  return `${oi} ${doValor(g, link)}`;
}
/** Sem o número, o WhatsApp abre para escolher o contato. */
export const conversa = (whatsapp: string, texto: string) => `https://wa.me/${whatsapp}?text=${encodeURIComponent(texto)}`;

/* ---------- convite com nome ---------- */
export const linkDoConvite = (endereco: string, nome: string) => `${endereco}/?para=${encodeURIComponent(nome)}`;
export const mensagemDoConvite = (nome: string, link: string) => `Oi, ${nome}! Aqui é ${CASAMENTO.noivos}. Fizemos este convite com muito carinho para você: ${link}`;
