// A mesa: uma toalha vinho com um marcador de lugar para cada pessoa. O nome aparece escrito nela enquanto a pessoa digita.
import { arrumarNome, comoChamar } from './comum/nome.ts';
import { el } from './comum/dom.ts';

/** Cabem estes na toalha; os outros viram um "+3". */
const CABEM = 8;

export interface Mesa {
  raiz: HTMLElement;
  /** Onde o site põe os personagens, atrás dos marcadores. */
  cena: HTMLElement;
  /** Onde o site desenha a lembrança, no lugar dos marcadores. */
  lembranca: HTMLElement;
  por(nomes: string[]): void;
  /** A presença foi guardada: cada lugar ganha o seu laço. */
  guardar(sim: boolean): void;
  /** Encaixa os nomes de novo, quando o tamanho dos marcadores muda. */
  encaixar(): void;
}

export function criarMesa(data: string): Mesa {
  const cena = el('div', { classe: 'mesa-cena' }), lugares = el('ul', { classe: 'mesa-lugares' }), lembranca = el('div', { classe: 'mesa-lembranca' });
  // quem usa leitor de tela já ouve os nomes nos campos e no resumo
  const raiz = el('div', { classe: 'mesa', 'data-pessoas': 1 }, cena, el('div', { classe: 'mesa-posta', 'aria-hidden': 'true' }, lugares, el('p', { classe: 'mesa-data' }, data)), lembranca);
  let atuais: string[] = [];

  /** A letra diminui até o nome caber: ninguém fica com o nome cortado no próprio lugar. */
  function encaixar() {
    for (const nome of lugares.querySelectorAll<HTMLElement>('.lugar-nome')) {
      const caixa = nome.parentElement!, folga = parseFloat(getComputedStyle(caixa).paddingLeft) * 2, cabe = caixa.clientWidth - folga;
      nome.style.fontSize = '';
      let tamanho = parseFloat(getComputedStyle(nome).fontSize);
      while (tamanho > 11 && (nome.scrollWidth > cabe || nome.scrollHeight > caixa.clientHeight - 10)) nome.style.fontSize = `${tamanho = Math.floor(tamanho * 0.93 * 10) / 10}px`;
    }
  }
  function por(nomes: string[]) {
    const sobram = nomes.length > CABEM ? nomes.length - CABEM + 1 : 0, vistos = sobram ? nomes.slice(0, CABEM - 1) : nomes;
    // na mesa cheia cabe só o primeiro nome
    const textos = vistos.map((n) => { const a = arrumarNome(n); return nomes.length > 2 ? comoChamar(a) : a; });
    if (sobram) textos.push(`+${sobram}`);
    if (textos.join('\n') === atuais.join('\n') && lugares.children.length === textos.length) return;
    atuais = textos;
    while (lugares.children.length > textos.length) lugares.lastElementChild!.remove();
    while (lugares.children.length < textos.length) lugares.append(el('li', { classe: 'lugar' }, el('span', { classe: 'lugar-papel' }, el('span', { classe: 'lugar-nome' })), el('img', { classe: 'lugar-laco', src: '/arte/laco-vinho.webp', alt: '', width: 560, height: 458 })));
    raiz.dataset.pessoas = String(textos.length);
    textos.forEach((t, i) => {
      const li = lugares.children[i], nome = li.querySelector<HTMLElement>('.lugar-nome')!;
      li.classList.toggle('lugar-vazio', !t);
      nome.textContent = t || (i || textos.length > 1 ? 'Nome' : 'Seu nome');
    });
    encaixar();
  }
  // a letra de mão pode chegar depois da primeira medida
  void document.fonts?.load('40px "Great Vibes"').then(encaixar, () => { /* fica com a letra que veio */ });
  new ResizeObserver(() => encaixar()).observe(lugares);
  return { raiz, cena, lembranca, por, encaixar, guardar: (sim) => raiz.classList.toggle('mesa-guardada', sim) };
}
