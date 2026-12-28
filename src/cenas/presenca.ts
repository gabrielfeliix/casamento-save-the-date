// O lugar, a adesão, o convite para confirmar e o fim.
import { boneco, quieto, trazer } from '../boneco.ts';
import { buscarCasamento, comoAcertar, minhaPresenca, reais } from '../casamento.ts';
import { emCena } from '../comum/rolagem.ts';
import { confirmar } from '../confirmacao.ts';

export function adesao() {
  const dois = boneco(document.querySelector('.adesao .cena-boneco')!, 'rodizio');
  // a piada tem tempo: ele se exibe com o espeto, os dois comem, ela rouba do prato dele, ele descobre
  emCena(dois.el, () => void dois.roteiro([[0, 1600], [1, 1500], [2, 1900], [3, 2100]]), () => { dois.parar(); dois.quadro(0); }, 0.4);
  void buscarCasamento().then((c) => {
    for (const e of document.querySelectorAll('[data-valor]')) e.textContent = reais(c.valor);
    document.querySelector('.como-acertar')!.textContent = comoAcertar(c.formas);
  });
}

export function presenca() {
  const secao = document.querySelector<HTMLElement>('.cena-presenca')!, chegada = secao.querySelector<HTMLElement>('.chegada')!, barra = document.querySelector<HTMLElement>('.barra')!, botoes = [...document.querySelectorAll<HTMLButtonElement>('[data-confirmar]')];
  const correm = boneco(chegada.querySelector('.corre')!, 'cavalinho'), dois = boneco(chegada.querySelector('.torce')!, 'torcer');
  let vez = 0;
  const torcem = () => void dois.roteiro([[0, 1000], [1, 600], [0, 700], [1, 0], [2, 700], [1, 300], [0, 1100], [1, 900]]);
  // chegam correndo, param na frente do botão e ficam na torcida
  async function chegar() {
    const minha = ++vez;
    if (quieto()) return;
    chegada.classList.add('correndo'); await trazer('cavalinho'); if (minha !== vez) return;
    correm.girar(1.9);
    const de = -(chegada.getBoundingClientRect().left + correm.el.offsetWidth * 1.1), a = correm.el.animate([{ transform: `translateX(${de}px)` }, { transform: 'none' }], { duration: Math.min(1700, 700 + -de * 1.1), easing: 'cubic-bezier(.25,.5,.6,1)' });
    await a.finished.catch(() => {}); if (minha !== vez) return;
    correm.parar(); chegada.classList.remove('correndo');
    torcem();
  }
  emCena(chegada, () => void chegar(), () => { vez++; correm.parar(); dois.parar(); dois.quadro(0); }, 0.35);
  for (const b of botoes) {
    b.addEventListener('pointerenter', () => { if (!chegada.classList.contains('correndo')) void dois.roteiro([[3, 1600]], 1).then(torcem); });
    b.addEventListener('click', () => { const m = minhaPresenca(); if (m) location.href = `/meu?c=${encodeURIComponent(m.codigo)}`; else confirmar(b); });
  }
  /** Quem já confirmou neste aparelho vai direto para o lugar dele. */
  const renomear = () => { const m = minhaPresenca(); for (const b of botoes) b.textContent = m ? 'Ver a minha confirmação' : 'Confirmar presença'; };
  renomear(); addEventListener('focus', renomear); addEventListener('presenca-mudou', renomear); addEventListener('storage', renomear);
  void buscarCasamento().then((c) => { if (c.aberta || minhaPresenca()) return; for (const b of botoes) b.hidden = true; secao.querySelector<HTMLElement>('.fechada')!.hidden = false; secao.querySelector<HTMLElement>('.certeza')!.hidden = true; barra.remove(); });

  // a barra fina: aparece depois da notícia e some onde ela atrapalha
  const some = new Set<Element>();
  let passou = false;
  const decidir = () => barra.classList.toggle('visto', passou && !some.size);
  new IntersectionObserver(([e]) => { passou = e.isIntersecting; decidir(); }, { rootMargin: '100000px 0px -55% 0px' }).observe(document.querySelector('.pedido')!);
  const olho = new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) some.add(e.target); else some.delete(e.target); decidir(); }, { rootMargin: '-12% 0px -12% 0px' });
  olho.observe(document.querySelector('.sessao')!); olho.observe(secao); olho.observe(document.querySelector('.despedida')!);
}

export function fim() {
  const dois = boneco(document.querySelector('.despedida .cena-boneco')!, 'acenar');
  emCena(dois.el, () => void dois.roteiro([[0, 0], [1, 0], [2, 0], [1, 0], [0, 0], [1, 0], [2, 60], [3, 120], [4, 900], [5, 1100]]), () => dois.parar(), 0.5);
}
