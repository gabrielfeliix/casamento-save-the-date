import './estilo.css';
import './cenas.css';
import { abertura } from './abertura.ts';
import { quieto } from './boneco.ts';
import { data } from './cenas/data.ts';
import { noticia } from './cenas/noticia.ts';
import { pedido } from './cenas/pedido.ts';
import { pequenos } from './cenas/pequenos.ts';
import { adesao, fim, presenca } from './cenas/presenca.ts';
import { sessao } from './cenas/sessao.ts';
import { escrevivel, levantar } from './comum/rolagem.ts';
import { confirmar, deveRetomar } from './confirmacao.ts';

const raiz = document.documentElement;
raiz.classList.add(quieto() ? 'quieto' : 'vivo');
addEventListener('scroll', () => raiz.classList.toggle('rolou', scrollY > 8), { passive: true });
for (const h of document.querySelectorAll<HTMLElement>('.escreve')) escrevivel(h);
levantar(document.querySelectorAll('.escreve, .surge'));

// as cenas de baixo só disputam a internet depois que a primeira tela está pronta
let montou = false;
const montar = () => { if (montou) return; montou = true; raiz.classList.add('montou'); for (const cena of [noticia, pedido, data, pequenos, sessao, adesao, presenca, fim]) try { cena(); } catch (e) { console.error(cena.name, e); } };
void abertura(montar).catch((e) => { console.error(e); montar(); });
addEventListener('scroll', montar, { once: true, passive: true });
if (deveRetomar()) void confirmar();
