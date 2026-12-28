// @ts-nocheck
// Confirmações de mentira, para ver o painel cheio. Todos os nomes, números e recados são inventados.
// Uso: import { semear } from './semear.mjs'; await semear(consultar). Escreve direto nas tabelas presenca_, então nunca no banco de verdade.
import { hoje } from '../../compartilhado/casamento.js';

/** AAAA-MM contado a partir deste mês. @param {number} n */
export const mesDaqui = (n) => { const [a, m] = hoje().split('-').map(Number), t = a * 12 + m - 1 + n; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`; };
const CEDO = 9900, HOJE = 11900, DA_CRIANCA = 5900;

/** Um rabisco que parece assinatura: laços que andam para a direita. @param {number} jeito */
export function rabisco(jeito) {
  const p = [];
  for (let i = 0; i <= 150; i++) {
    const t = i / 150 * Math.PI * (5 + jeito % 3), alto = 34 * (1 - i / 260) * (i < 26 ? 1.7 : 1);
    p.push([20 + i * 2.1 + Math.sin(t * 1.9 + jeito) * 13, 90 - Math.sin(t * 2 + jeito) * alto - Math.cos(t * .7 + jeito) * 11]);
  }
  const escrever = (l) => l.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  return `${escrever(p)} ${escrever([[30, 128], [120, 121], [240, 124], [346, 116]])}`;
}

const adulto = (nome) => ({ nome, crianca: false }), crianca = (nome) => ({ nome, crianca: true });
/**
 * `em`: há quantos dias confirmou. `por`: s (Save the Date), c (convite), os dois ou vazio (anotado pelo casal). `mes`: contado a partir deste.
 * `pago`: [adultos, crianças, como ou meio, valor por adulto]; `pix`: só avisou; `parou`: abriu e não terminou.
 */
export const GENTE = [
  { nome: 'Marina Duarte Vasconcelos', em: 46, por: 's', zap: 1, pessoas: [adulto('Marina Duarte Vasconcelos'), adulto('Paulo Vasconcelos')], pago: [2, 0, 'pix'], assina: 1, recado: 'Vocês dois são a melhor notícia do ano. Já separei o vestido!' },
  { nome: 'Tio Expedito e tia Neuza', em: 45, por: 'sc', zap: 2, pessoas: [adulto('Expedito Lacerda'), adulto('Neuza Lacerda')], pago: [2, 0, 'dinheiro'], recado: 'Deus abençoe essa união.' },
  { nome: 'Rafael Bittencourt', em: 44, por: 's', zap: 3, pessoas: [adulto('Rafael Bittencourt')], acerto: 'depois', mes: 3 },
  { nome: 'Helena Albuquerque', em: 41, por: 's', zap: 4, pessoas: [adulto('Helena Albuquerque'), adulto('Marcelo Albuquerque'), adulto('Dona Iracema'), crianca('Théo'), crianca('Lia')], acerto: 'depois', mes: 5, assina: 2, recado: 'As crianças já estão ensaiando a dancinha.\nThéo quer saber se vai ter bolo de chocolate.' },
  { nome: 'Joana Prado', em: 2, por: 'c', zap: 5, pessoas: [adulto('Joana Prado')] },
  { nome: 'Caio Prado', em: 39, por: 's', zap: 6, pessoas: [adulto('Caio Prado'), adulto('Fernanda Reis')], acerto: 'depois', mes: -1, pediram: 9 },
  { nome: 'Lívia Montenegro', em: 30, por: 's', zap: 7, pessoas: [adulto('Lívia Montenegro'), adulto('Sérgio Montenegro')], acerto: 'agora', pix: 1 },
  { nome: 'Bruna Sales', em: 6, por: 'c', zap: 8, pessoas: [adulto('Bruna Sales')], acerto: 'agora', pix: 0, assina: 0, recado: 'Um beijo enorme' },
  { nome: 'Primo Heitor', em: 28, por: 's', zap: 9, pessoas: [adulto('Heitor Lacerda'), adulto('Júlia Matos'), adulto('Davi Lacerda'), adulto('Seu Geraldo')], acerto: 'depois', mes: 0 },
  { nome: 'Vó Lourdes', em: 27, por: '', pessoas: [adulto('Lourdes Lacerda')], pago: [1, 0, 'dinheiro'], nota: 'Precisa de cadeira perto da porta.' },
  { nome: 'Maria Aparecida Conceição dos Santos Figueiredo Cavalcanti', em: 26, por: 'sc', zap: 11, pessoas: [adulto('Maria Aparecida Conceição dos Santos Figueiredo Cavalcanti'), adulto('José Bartolomeu Figueiredo Cavalcanti Sobrinho'), adulto('Ana Beatriz Figueiredo')], acerto: 'dia' },
  { nome: 'Otávio Ramalho', em: 24, por: 's', zap: 12, pessoas: [adulto('Otávio Ramalho'), adulto('Lúcia Ramalho'), adulto('Pedro Ramalho')], pago: [1, 0, 'pix'], acerto: 'depois', mes: 2 },
  { nome: 'Sandra Nóbrega', em: 22, por: 's', zap: 13, nao: true, recado: 'Vou estar viajando a trabalho nessa semana. Quero ver todas as fotos!' },
  { nome: 'Wellington Tavares', em: 5, por: 'c', nao: true },
  { nome: 'Igor Medeiros', em: 43, por: 's', zap: 15, pessoas: [adulto('Igor Medeiros'), adulto('Talita Medeiros')], pago: [2, 0, 'pix', CEDO] },
  { nome: 'Ana Clara Moura', em: 20, por: 's', zap: 16, pessoas: [adulto('Ana Clara Moura'), adulto('Vinícius Moura')], acerto: 'depois', mes: 4 },
  { nome: 'Clara Moura', em: 3, por: 'c', zap: 16, pessoas: [adulto('Clara Moura')] },
  { nome: 'Pastor Josué e família', em: 19, por: 's', zap: 17, pessoas: [adulto('Josué Bezerra'), adulto('Raquel Bezerra'), adulto('Ester Bezerra'), crianca('Samuel Bezerra'), crianca('Débora Bezerra'), adulto('Dona Zefinha')], acerto: 'depois', mes: 7, recado: 'Com alegria no coração, estaremos lá.' },
  { nome: 'Confirmação de teste', em: 18, por: 'c', zap: 18, pessoas: [adulto('Confirmação de teste')], teste: true },
  { nome: 'Camila Rocha', em: 16, por: 'sc', zap: 19, pessoas: [adulto('Camila Rocha'), crianca('Nina Rocha')], pago: [1, 1, 'pix_asaas'], assina: 3 },
  { nome: 'Diego Farias', em: 1, por: 'c', zap: 20, pessoas: [adulto('Diego Farias'), adulto('Mônica Farias')], acerto: 'agora', parou: true },
  { nome: 'Letícia Barros', em: 14, por: 's', zap: 21, pessoas: [adulto('Letícia Barros'), adulto('Hugo Barros')], acerto: 'dia' },
  { nome: 'Prof. Antônio Queiroz', em: 12, por: 's', zap: 22, pessoas: [adulto('Antônio Queiroz'), adulto('Célia Queiroz')] },
  { nome: 'Renata Lins', em: 33, por: 's', zap: 23, nao: true, pago: [1, 0, 'pix'], recado: 'Meu bebê nasce nessa semana! Torçam por nós.' },
  { nome: 'Eduardo Pinheiro', em: 31, por: 's', zap: 24, pessoas: [adulto('Eduardo Pinheiro'), adulto('Sílvia Pinheiro')], pago: [3, 0, 'pix'], mudou: 'Mudou de 3 para 2 pessoas' },
  { nome: 'Beatriz Cordeiro', em: 10, por: 'c', zap: 25, pessoas: [adulto('Beatriz Cordeiro'), adulto('Lucas Cordeiro')], pago: [2, 0, 'cartao'], reconfirmou: 1 },
  { nome: 'Gustavo Amorim', em: 0, por: 'c', zap: 26, pessoas: [adulto('Gustavo Amorim')], acerto: 'depois' },
];

const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
/** O mesmo código em toda rodada, para as fotos saírem iguais. */
const codigoDe = (n) => Array.from({ length: 12 }, (_, i) => LETRAS[(n * 7 + i * i * 5 + i * n * 3 + 11) % 32]).join('');
const LUGAR = { s: 'pelo Save the Date', c: 'pelo convite', '': '' };

/** Apaga as confirmações e põe as de mentira. Devolve o código de cada nome. @param {(sql: string, v?: unknown[]) => Promise<unknown[]>} consultar */
export async function semear(consultar, gente = GENTE) {
  for (const t of ['presenca_historico', 'presenca_pagamentos', 'presenca_convidados']) await consultar(`delete from ${t}`);
  const codigos = {}, ha = (dias, horas = 0) => new Date(Date.now() - dias * 86_400_000 - horas * 3_600_000 - 7 * 60_000);
  for (const [n, g] of gente.entries()) {
    const codigo = codigos[g.nome] = codigoDe(n), quando = ha(g.em, n % 9), pessoas = g.pessoas ?? [adulto(g.nome)], chave = `P${codigo.slice(1)}`;
    await consultar(`insert into presenca_convidados (codigo, segredo, tentativa, criado_em, mudou_em, resposta, nome, whatsapp, recado, pessoas, assinatura, origem, no_save_the_date, no_convite, acerto, acerto_mes, reconfirmou_em, pediram_em, nota, teste)
      values ($1, $2, $3, $4, $4, $5, $6, $7, $8, $9::jsonb, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)`,
    [codigo, `segredo-${n}`, `tentativa-de-mentira-${n}`, quando, g.nao ? 'nao' : 'vou', g.nome, g.zap ? `5584999990${String(g.zap).padStart(3, '0')}` : '', g.recado ?? '', JSON.stringify(pessoas), g.assina === undefined ? '' : rabisco(g.assina),
      g.por.startsWith('s') ? 'save-the-date' : g.por ? 'convite' : '', g.por.includes('s') ? quando : null, g.por === 'sc' ? ha(g.em / 4) : g.por === 'c' ? quando : null,
      g.acerto ?? (g.pago && ['pix', 'pix_asaas', 'cartao'].includes(g.pago[2]) ? 'agora' : null), g.mes === undefined ? null : mesDaqui(g.mes), g.reconfirmou === undefined ? null : ha(g.reconfirmou), g.pediram ? ha(g.pediram) : null, g.nota ?? '', !!g.teste]);
    const contar = (texto, em) => consultar('insert into presenca_historico (convidado, quando, texto) values ($1, $2, $3)', [codigo, em, texto]);
    await contar(g.nao ? `Avisou que não vai ${LUGAR[g.por[0] ?? '']}` : g.por ? `Confirmou ${LUGAR[g.por[0]]} com ${pessoas.length === 1 ? '1 pessoa' : `${pessoas.length} pessoas`}` : 'Vocês anotaram a confirmação', quando);
    if (g.por === 'sc') await contar('Confirmou de novo pelo convite', ha(g.em / 4));
    if (g.mudou) await contar(g.mudou, ha(g.em / 2));
    const pagar = async (adultos, criancas, meio, como, estado, porAdulto = HOJE) => {
      const valor = adultos * porAdulto + criancas * DA_CRIANCA, total = meio === 'cartao' ? Math.ceil(valor * 10000 / 9502) : valor, em = ha(Math.max(.05, g.em - 1)), pago = estado === 'pago';
      await consultar(`insert into presenca_pagamentos (codigo, segredo, tentativa, convidado, criado_em, adultos, criancas, valor_adulto, valor_crianca, valor, total, meio, como, estado, avisou_em, pago_em, recebido, pagou, parcelas)
        values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)`,
      [chave, `segredo-p-${n}`, `pagamento-de-mentira-${n}`, codigo, em, adultos, criancas, porAdulto, DA_CRIANCA, valor, total, meio, como, estado, estado === 'avisado' || (pago && meio === 'pix') ? em : null, pago ? em : null, pago && meio === 'pix_asaas' ? valor - 199 : null, pago && meio === 'cartao' ? total : null, meio === 'cartao' ? 2 : null]);
      if (pago) await contar(`Pagou R$ ${valor / 100} ${{ pix: 'no Pix', pix_asaas: 'no Pix', cartao: 'no cartão', fora: 'em dinheiro' }[meio]}`, em);
      if (estado === 'avisado') await contar(`Avisou que fez o Pix de R$ ${valor / 100}`, em);
    };
    if (g.pago) await pagar(g.pago[0], g.pago[1], g.pago[2] === 'dinheiro' ? 'fora' : g.pago[2], g.pago[2] === 'dinheiro' ? 'dinheiro' : '', 'pago', g.pago[3]);
    if (g.pix !== undefined) await pagar(pessoas.length, 0, 'pix', '', 'avisado');
    if (g.parou) await pagar(pessoas.length, 0, 'pix', '', 'aberto');
  }
  return codigos;
}
