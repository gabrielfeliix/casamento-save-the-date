// Quem vai junto, em pequenos selos de cera com a inicial. Só existe quando são dois ou mais: sozinho, nada aparece.
import { el } from './comum/dom.ts';
import { arrumarNome, comoChamar, inicialDe } from './comum/nome.ts';

const SAI_EM = 320;
/** `chave` diz de quem é o selo: o mesmo selo acompanha a pessoa enquanto o nome dela é escrito. */
export interface NaRoda { chave: object; nome: string }

export function criarRoda() {
  // quem usa leitor de tela já ouve os nomes nos campos e a contagem no aviso
  const lista = el('ul', { classe: 'roda-lista' }), raiz = el('div', { classe: 'roda', 'aria-hidden': 'true' }, lista), selos = new Map<object, HTMLElement>();
  let montada = false;
  const tirar = (chave: object) => {
    const li = selos.get(chave)!;
    selos.delete(chave); li.classList.add('roda-sai');
    setTimeout(() => li.remove(), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : SAI_EM);
  };
  function por(gente: NaRoda[]) {
    const vao = gente.length > 1 ? gente : [];
    for (const chave of [...selos.keys()]) if (!vao.some((p) => p.chave === chave)) tirar(chave);
    vao.forEach(({ chave, nome }, i) => {
      let li = selos.get(chave);
      if (!li) {
        li = el('li', { classe: montada ? 'roda-um roda-chega' : 'roda-um' }, el('span', { classe: 'roda-cera' }, el('span', {})), el('span', { classe: 'roda-nome' }));
        // os dois primeiros chegam juntos, um logo depois do outro
        li.style.animationDelay = `${selos.size === i && i === 1 && vao.length === 2 ? 120 : 0}ms`;
        selos.set(chave, li); lista.append(li);
      }
      const n = arrumarNome(nome);
      li.classList.toggle('roda-vazio', !n);
      li.querySelector('.roda-cera')!.firstElementChild!.textContent = inicialDe(n);
      li.querySelector('.roda-nome')!.textContent = n ? comoChamar(n) : '\u00a0';
    });
    raiz.classList.toggle('roda-aberta', vao.length > 0);
    montada = true;
  }
  return { raiz, por };
}
