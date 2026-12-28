// O convite com o nome de quem recebe: monta o link e a mensagem para o WhatsApp.
import { lerWhatsapp, mostrarWhatsapp } from '../../compartilhado/casamento.js';
import { el } from '../comum/dom.ts';
import { comoChamar } from '../comum/nome.ts';
import type { Vista } from './casa.ts';
import type { Painel } from './dados.ts';
import { botaoDeCopiar } from './mandar.ts';
import { conversa, linkDoConvite, mensagemDoConvite } from './palavras.ts';
import { campo, ligacao } from './pecas.ts';

/** Fica guardado enquanto o painel está aberto: dá para ir a outra aba e voltar. */
const escrevendo = { nome: '', numero: '' };
const TODOS = 12;

export function convite(): Vista {
  const nome = el('input', { name: 'para', type: 'text', autocomplete: 'off', maxlength: 60, placeholder: 'Tia Neuza e tio Expedito', input: () => { escrevendo.nome = nome.value; mostrar(); } });
  const numero = el('input', { name: 'numero', type: 'tel', inputmode: 'tel', autocomplete: 'off', maxlength: 24, placeholder: '84 99999 0000', input: () => { escrevendo.numero = numero.value; mostrar(); } });
  const texto = el('p', { classe: 'carta-texto' }), zap = el('a', { classe: 'botao', target: '_blank', rel: 'noopener' }, 'Mandar no WhatsApp'), errado = el('p', { classe: 'erro', role: 'status' });
  const monta = el('div', { classe: 'convite-monta' }), faltam = el('section', { classe: 'bloco' });
  const raiz = el('div', { classe: 'convite' }, monta, faltam);
  let endereco = '', vendo = TODOS, ultimo: Painel | null = null;

  const chama = () => escrevendo.nome.replace(/\s+/g, ' ').trim(), link = () => (chama() ? linkDoConvite(endereco, chama()) : `${endereco}/`);
  const mensagem = () => (chama() ? mensagemDoConvite(chama(), link()) : mensagemDoConvite('', link()).replace('Oi, !', 'Oi!'));
  function mostrar() {
    const n = lerWhatsapp(escrevendo.numero);
    errado.textContent = n === null && escrevendo.numero.replace(/\D/g, '').length >= 10 ? 'Confiram o número, com DDD' : '';
    texto.textContent = mensagem();
    zap.href = conversa(n ?? '', mensagem());
  }
  function preencher(quem: string, whatsapp: string) {
    escrevendo.nome = nome.value = quem; escrevendo.numero = numero.value = whatsapp ? mostrarWhatsapp(whatsapp) : '';
    mostrar(); monta.scrollIntoView({ block: 'start' }); nome.focus({ preventScroll: true });
  }
  const montagem = [
    el('p', { classe: 'bloco-nota' }, 'O convite abre já com o nome de quem recebe. Escrevam do jeito que vocês chamam a pessoa ou a família.'),
    el('div', { classe: 'convite-campos' }, campo('Para quem é', nome), campo('WhatsApp', numero, 'Se deixarem em branco, vocês escolhem o contato no WhatsApp')), errado,
    el('div', { classe: 'carta' }, texto),
    el('div', { classe: 'acoes' }, zap, botaoDeCopiar('Copiar a mensagem', mensagem, 'botao botao-claro')), el('div', { classe: 'ligacoes' }, botaoDeCopiar('Copiar só o link', link)),
  ];
  return {
    raiz,
    mudar(p) {
      ultimo = p;
      const antes = endereco; endereco = p.sites.convite ?? '';
      if (!endereco) monta.replaceChildren(el('p', { classe: 'alerta' }, 'O link ainda não sai daqui porque o convite não foi aberto nenhuma vez. Abram este painel pelo endereço do convite e voltem.'));
      else if (antes !== endereco || !nome.isConnected) { monta.replaceChildren(...montagem); nome.value = escrevendo.nome; numero.value = escrevendo.numero; }
      mostrar();
      // quem já disse sim no Save the Date é o primeiro a receber o convite
      const l = endereco ? p.convidados.filter((g) => !g.teste && g.resposta === 'vou' && g.noSaveTheDate && !g.noConvite) : [];
      faltam.hidden = !l.length;
      faltam.replaceChildren(el('h2', {}, 'Ainda não confirmaram pelo convite'), el('p', { classe: 'bloco-nota' }, 'Estas pessoas disseram sim no Save the Date. Toquem no nome para preencher.'),
        el('ul', { classe: 'nomes-prontos' }, ...(l.length > vendo + 1 ? l.slice(0, vendo) : l).map((g) => el('li', {}, el('button', { type: 'button', click: () => preencher(comoChamar(g.nome), g.whatsapp) }, g.nome)))),
        ...(l.length > vendo + 1 ? [ligacao(`Ver mais ${l.length - vendo}`, () => { vendo = Infinity; this.mudar(ultimo!); })] : []));
    },
  };
}
