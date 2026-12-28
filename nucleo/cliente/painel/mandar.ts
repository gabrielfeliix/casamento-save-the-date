// A conversa no WhatsApp: a mensagem pronta, que muda com a situação da pessoa e ainda dá para ajeitar antes de mandar.
import { copiar, responder } from '../comum/copiar.ts';
import { el } from '../comum/dom.ts';
import { comoChamar } from '../comum/nome.ts';
import { abrirFolha, agir, lembrarFolha } from './casa.ts';
import type { Convidado } from './dados.ts';
import { abrirConvidado } from './detalhes.ts';
import { conversa, mensagem, mensagensPara, quando, type Mensagem } from './palavras.ts';
import { campo, ligacao, opcoes } from './pecas.ts';
import type { Rascunho } from './rascunho.ts';

export const botaoDeCopiar = (texto: string, oQueCopia: () => string, classe = 'ligacao') => el('button', { classe, type: 'button', click: async (e: MouseEvent) => {
  const b = e.currentTarget as HTMLButtonElement;
  responder(b, await copiar(oQueCopia()) ? 'Copiado' : 'Não deu para copiar');
} }, texto);

export function mandar(g: Convidado, antes: Rascunho | null = null, qual: Mensagem = mensagensPara(g)[0].valor) {
  const assuntos = mensagensPara(g), texto = el('textarea', { name: 'mensagem', rows: 9, input: () => ligar() });
  texto.value = mensagem(g, qual);
  const zap = el('a', { classe: 'botao', target: '_blank', rel: 'noopener', click: () => {
    // agradecer não é cobrança: a data guardada é a do último pedido
    if (qual === 'valor' || qual === 'confirmar') void agir('pedi', { codigo: g.codigo }).then(({ erro, aqui }) => { if (!erro && aqui()) abrirConvidado(g.codigo); });
  } }, 'Abrir o WhatsApp');
  const ligar = () => { zap.href = conversa(g.whatsapp, texto.value.trim()); };
  ligar();
  abrirFolha(`Mandar para ${comoChamar(g.nome)}`,
    assuntos.length > 1 && opcoes('assunto', 'O que vocês querem dizer', assuntos, qual, (v) => { qual = v as Mensagem; texto.value = mensagem(g, qual); ligar(); }),
    campo('Mensagem', texto, 'Podem mudar o que quiserem antes de mandar'),
    !!g.pediramEm && el('p', { classe: 'nota' }, `Vocês chamaram ${comoChamar(g.nome)} ${quando(g.pediramEm)}.`),
    el('div', { classe: 'acoes' }, zap, !g.whatsapp && el('p', { classe: 'nota' }, 'Não temos o número desta pessoa. O WhatsApp abre para vocês escolherem o contato.')),
    el('div', { classe: 'ligacoes' }, botaoDeCopiar('Copiar a mensagem', () => texto.value.trim()), ligacao('Voltar', () => abrirConvidado(g.codigo))));
  lembrarFolha({ tipo: 'mandar', id: g.codigo }, antes);
}
