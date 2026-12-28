// As perguntas de quem vai: o nome, o WhatsApp e quem vem junto. Uma por tela.
import { lerWhatsapp, mostrarWhatsapp, quantasPessoas } from '../compartilhado/casamento.js';
import type { Casamento, Pessoa } from './api.ts';
import { el, ICONE } from './comum/dom.ts';
import { deCentavos } from './comum/dinheiro.ts';
import { arrumarNome } from './comum/nome.ts';
import { criarRoda } from './roda.ts';

export const FALTA_NOME = 'Escreva o seu nome';
export const nomeVale = (n: string) => [...arrumarNome(n)].length >= 2;

/** Vai separando o número enquanto a pessoa digita. Só mexe com o cursor no fim, para não atrapalhar quem está corrigindo o meio. */
function mascarar(v: string) {
  let n = v.replace(/\D/g, '');
  if (n.length > 11 && n.startsWith('55')) n = n.slice(2);
  n = n.replace(/^0+/, '').slice(0, 11);
  const ddd = n.slice(0, 2), resto = n.slice(2), corte = resto.length > 8 || resto.startsWith('9') ? 5 : 4;
  return [ddd, resto.slice(0, corte), resto.slice(corte)].filter(Boolean).join(' ');
}

/** Uma linha grande para escrever, com o erro logo embaixo. Avançar no teclado faz o mesmo que o botão. */
export function linhaGrande(rotulo: string, props: Record<string, string | number | boolean>, valor: string, mudou: (v: string) => void, seguir: () => void) {
  const id = `campo-${props.name}`, erro = el('p', { classe: 'erro', id: `${id}-erro`, role: 'alert' });
  const entrada = el('input', { classe: 'linha-grande', id, 'aria-label': rotulo, 'aria-describedby': `${id}-erro`, enterkeyhint: 'next', ...props,
    input: () => { reclamar(''); mudou(entrada.value); },
    keydown: (e: KeyboardEvent) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); seguir(); } } });
  entrada.value = valor;
  function reclamar(texto: string) { erro.textContent = texto; if (texto) { entrada.setAttribute('aria-invalid', 'true'); entrada.focus(); erro.scrollIntoView({ block: 'nearest' }); } else entrada.removeAttribute('aria-invalid'); }
  return { raiz: el('div', { classe: 'linha' }, entrada, erro), entrada, reclamar };
}
export const linhaDoNome = (valor: string, mudou: (v: string) => void, seguir: () => void) =>
  linhaGrande('Seu nome', { name: 'nome', type: 'text', autocomplete: 'name', autocapitalize: 'words', spellcheck: 'false', maxlength: 60, placeholder: 'Nome e sobrenome' }, valor, mudou, seguir);
export function linhaDoWhatsapp(valor: string, mudou: (v: string) => void, seguir: () => void) {
  const l = linhaGrande('Seu WhatsApp, com DDD', { name: 'whatsapp', type: 'tel', autocomplete: 'tel-national', inputmode: 'tel', maxlength: 24, placeholder: '84 99999 0000' }, valor ? mostrarWhatsapp(lerWhatsapp(valor) || valor) : '', (v) => mudou(v), seguir);
  const arrumar = () => { const m = mascarar(l.entrada.value); if (m !== l.entrada.value) l.entrada.value = m; };
  l.entrada.addEventListener('input', (e) => { if (l.entrada.selectionStart === l.entrada.value.length && !(e as InputEvent).inputType?.startsWith('delete')) arrumar(); });
  l.entrada.addEventListener('blur', arrumar);
  return l;
}
export const reclamarWhatsapp = (v: string) => (v.replace(/\D/g, '') ? 'Confira o número. É o DDD e mais 9 algarismos, como 84 99999 0000' : 'Escreva o seu WhatsApp com DDD, como 84 99999 0000');

/** Quem vem junto: uma linha por pessoa, com somar e tirar. `primeiro` é quem confirma, que abre a roda dos nomes. `cheia`: o que dizer quando não cabe mais ninguém. */
export function listaDeQuem({ primeiro, pessoas, casamento, mudou, seguir, cheia }: { primeiro: () => string; pessoas: Pessoa[]; casamento: Pick<Casamento, 'maximo' | 'crianca'>; mudou: (p: Pessoa[]) => void; seguir: () => void; cheia?: string }) {
  const { maximo, crianca } = casamento, lista = el('ul', { classe: 'quem' }), fala = el('p', { classe: 'so-leitor', role: 'status' });
  const limite = el('p', { classe: 'tela-miudo', hidden: true }, cheia ?? `Cada confirmação leva até ${quantasPessoas(maximo)}. Se faltou alguém, fale com a gente.`);
  const roda = criarRoda(), dono = {}, girar = () => roda.por([{ chave: dono, nome: primeiro() }, ...atuais.map((p) => ({ chave: p, nome: p.nome }))]);
  let atuais: Pessoa[] = pessoas.map((p) => ({ ...p })), numero = 0;
  const linhas: { li: HTMLElement; pessoa: Pessoa; entrada: HTMLInputElement; erro: HTMLElement }[] = [];
  const somar = el('button', { classe: 'somar', type: 'button', click: () => { if (atuais.length + 1 >= maximo) return; const p = { nome: '', crianca: false }; atuais.push(p); const l = por(p, true); contar(`Agora são ${quantasPessoas(atuais.length + 1)}`); l.entrada.focus(); const ver = () => l.li.scrollIntoView({ block: 'nearest' }); ver(); setTimeout(ver, 420); } }, el('span', { classe: 'somar-sinal' }, ICONE.mais()), el('span', {}));

  function contar(dizer = '') {
    girar();
    const cheio = atuais.length + 1 >= maximo;
    somar.hidden = cheio; limite.hidden = !cheio || (maximo < 2 && !cheia);
    somar.lastElementChild!.textContent = atuais.length ? 'Somar mais uma pessoa' : 'Vem mais alguém comigo';
    if (dizer) fala.textContent = dizer;
    mudou(atuais);
  }
  function por(pessoa: Pessoa, nova = false) {
    const n = ++numero, erro = el('p', { classe: 'erro', id: `quem-${n}-erro`, role: 'alert' });
    const entrada = el('input', { type: 'text', autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false', maxlength: 60, enterkeyhint: 'next', placeholder: 'Nome de quem vem', 'aria-label': 'Nome de quem vem com você', 'aria-describedby': `quem-${n}-erro`,
      input: () => { pessoa.nome = entrada.value; erro.textContent = ''; entrada.removeAttribute('aria-invalid'); contar(); },
      keydown: (e: KeyboardEvent) => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); const i = linhas.findIndex((l) => l.li === li), prox = linhas[i + 1]?.entrada; if (prox) prox.focus(); else seguir(); } });
    entrada.value = pessoa.nome;
    const li = el('li', { classe: nova ? 'chegou' : '' },
      el('div', { classe: 'quem-linha' }, entrada, el('button', { type: 'button', classe: 'quem-tirar', 'aria-label': 'Tirar esta pessoa', click: () => {
        const i = atuais.indexOf(pessoa); atuais.splice(i, 1); linhas.splice(i, 1); li.remove(); contar(`Agora ${atuais.length ? `são ${quantasPessoas(atuais.length + 1)}` : 'vai só você'}`);
        // o foco vai para quem ficou no lugar, sem abrir o teclado
        (linhas[i]?.li ?? linhas[i - 1]?.li)?.querySelector<HTMLElement>('.quem-tirar')?.focus({ preventScroll: true }); if (!linhas.length) somar.focus({ preventScroll: true });
      } }, ICONE.fechar())),
      crianca.ate > 0 && el('label', { classe: 'quem-crianca' }, el('input', { type: 'checkbox', checked: pessoa.crianca, change: (e: Event) => { pessoa.crianca = (e.currentTarget as HTMLInputElement).checked; contar(); } }), el('span', {}, `Criança até ${crianca.ate} anos`, el('small', {}, crianca.valor ? `, ${deCentavos(crianca.valor)}` : ', não paga'))),
      erro);
    const l = { li, pessoa, entrada, erro };
    lista.append(li); linhas.push(l);
    return l;
  }
  for (const p of atuais) por(p);
  contar();
  /** Os nomes prontos, ou nada quando falta algum: aí o campo já está com o foco e a explicação. */
  function conferir(): Pessoa[] | null {
    const falta = linhas.find((l) => !nomeVale(l.pessoa.nome));
    if (falta) { falta.erro.textContent = 'Escreva o nome ou tire esta pessoa'; falta.entrada.setAttribute('aria-invalid', 'true'); falta.entrada.focus(); return null; }
    return atuais.map((p) => ({ nome: arrumarNome(p.nome), crianca: crianca.ate > 0 && p.crianca }));
  }
  // `girar`: o nome de quem confirma mudou em outro campo
  return { raiz: el('div', { classe: 'quem-caixa' }, roda.raiz, lista, somar, limite, fala), conferir, girar };
}
