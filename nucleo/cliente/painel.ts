// O painel do casal: quantas pessoas vão, quem falta passar o valor, os convites com nome e os ajustes. Só abre com a senha.
import './base.css';
import './painel.css';
import { quantasPessoas } from '../compartilhado/casamento.js';
import { el } from './comum/dom.ts';
import { ajustes, passos } from './painel/ajustes.ts';
import { acoes, agora, aoResponder, avisar, guardar, largarFolha, retomarFolha, temDados, type Vista } from './painel/casa.ts';
import { convidados, mostrarSo } from './painel/convidados.ts';
import { convite } from './painel/convite.ts';
import { pedir, type Convidado, type Painel, type Resposta } from './painel/dados.ts';
import { abrirConvidado, marcarPago } from './painel/detalhes.ts';
import { mandar } from './painel/mandar.ts';
import { operadora } from './painel/palavras.ts';
import { botaoQueEspera, formulario, ligacao } from './painel/pecas.ts';
import { mudarQuemVai } from './painel/quem-vai.ts';
import { lerRascunho } from './painel/rascunho.ts';
import { resumo } from './painel/resumo.ts';
import { deCentavos } from '../compartilhado/dinheiro.js';

document.documentElement.classList.add('js');
const topo = document.querySelector<HTMLElement>('.painel-topo')!, abas = document.querySelector<HTMLElement>('.abas')!, casa = document.querySelector<HTMLElement>('.painel')!;

/** O endereço guarda a aba (#convidados, #ajustes), para o botão voltar funcionar. */
const ABAS: [id: string, nome: string, titulo: string, criar: () => Vista][] = [
  ['resumo', 'Resumo', 'Resumo', resumo], ['convidados', 'Convidados', 'Convidados', convidados], ['convite', 'Convite', 'Convite com nome', convite], ['ajustes', 'Ajustes', 'Ajustes', ajustes],
];
const ligacoes = new Map(ABAS.map(([id, nome]) => [id, el('a', { href: `#${id}` }, nome)]));
abas.append(...ligacoes.values());
let aba = '', vista: Vista | null = null, osAjustes: Vista | null = null;

function abrirAba() {
  if (!temDados()) return;
  const pedida = location.hash.slice(1), [id, , titulo, criar] = ABAS.find(([x]) => x === pedida) ?? ABAS[0];
  if (id === aba) return;
  const primeira = !aba;
  aba = id;
  // quem sai dos ajustes no meio e volta encontra o que estava escrevendo
  vista = id === 'ajustes' ? osAjustes ??= criar() : criar();
  topo.hidden = abas.hidden = false;
  casa.className = `painel painel-${id}`;
  casa.replaceChildren(el('h1', { classe: id === 'resumo' ? 'so-leitor' : 'painel-titulo', tabindex: -1 }, titulo), vista.raiz);
  vista.mudar(agora());
  for (const [x, a] of ligacoes) if (x === id) { a.setAttribute('aria-current', 'page'); a.scrollIntoView({ block: 'nearest', inline: 'center' }); } else a.removeAttribute('aria-current');
  document.title = `${titulo} | Painel do casamento`;
  scrollTo({ top: 0, behavior: 'instant' });
  if (!primeira) casa.querySelector('h1')!.focus({ preventScroll: true });
}
addEventListener('hashchange', abrirAba);

/** Telas de fora: ainda não dá para mostrar os números. */
function foraDaCasa(titulo: string, ...corpo: (Node | false)[]) {
  largarFolha();
  guardar(null); vista = osAjustes = null; aba = '';
  topo.hidden = abas.hidden = true;
  casa.className = 'painel porta';
  casa.replaceChildren(el('img', { classe: 'porta-marca', src: '/arte/monograma-m.webp', alt: 'Gabriel e Dayseanne', width: 360, height: 494 }), el('h1', { classe: 'painel-titulo', tabindex: -1 }, titulo), ...corpo.filter((n): n is Node => !!n));
}
function telaEntrar(erro: string) {
  const senha = el('input', { name: 'senha', type: 'password', autocomplete: 'current-password', maxlength: 200, enterkeyhint: 'go' });
  foraDaCasa('Só para nós dois', formulario('Entrar', async () => {
    if (!senha.value) return 'Escreva a senha';
    const r = await pedir('entrar', { senha: senha.value });
    if (r.tipo === 'erro') { senha.select(); return r.erro; }
    receber(r);
  },
    // para o celular guardar a senha com um nome
    el('input', { classe: 'so-leitor', type: 'text', name: 'usuario', autocomplete: 'username', value: 'painel do casamento', readonly: true, tabindex: -1, 'aria-hidden': 'true' }),
    el('label', { classe: 'campo' }, el('span', {}, 'Senha'), senha, el('small', {}, 'É a mesma da lista de presentes'))), !!erro && el('p', { classe: 'nota' }, erro));
}
const b = (t: string) => el('b', {}, t);
function telaFalta(falta: string[]) {
  foraDaCasa('Falta ligar o painel', el('p', { classe: 'porta-texto' }, 'O site já está no ar. Para guardar as confirmações, faltam estes passos na Vercel, neste projeto:'),
    passos(...[
      falta.includes('banco') && ['Em ', b('Storage'), ', conectem o mesmo banco ', b('Neon'), ' da lista de presentes. Em ', b('Environments'), ', deixem só ', b('Production'), '.'],
      falta.includes('senha') && ['Em ', b('Settings'), ' e ', b('Environment Variables'), ', criem ', b('PAINEL_SENHA'), ' com a mesma senha do painel da lista.'],
      ['Em ', b('Deployments'), ', no mais novo, toquem em ', b('Redeploy'), '. Depois abram o painel pelo endereço que está em ', b('Settings'), ' e ', b('Domains'), '.'],
    ].filter((x): x is (string | HTMLElement)[] => !!x)),
    botaoQueEspera('Já fiz, conferir de novo', async () => { const r = await pedir(); if (r.tipo === 'erro') return r.erro; if (r.tipo === 'falta' && r.falta.length === falta.length) return 'Ainda não apareceu. O Redeploy leva um ou dois minutos.'; receber(r); }));
}
const telaErro = (erro: string) => foraDaCasa('Não consegui abrir', el('p', { classe: 'porta-texto' }, erro), botaoQueEspera('Tentar de novo', async () => { const r = await pedir(); if (r.tipo === 'erro') return r.erro; receber(r); }));

function receber(r: Resposta) {
  if (r.tipo === 'falta') return telaFalta(r.falta);
  if (r.tipo === 'entrar') return telaEntrar(r.erro);
  if (r.tipo === 'erro') { if (temDados()) avisar(r.erro, { erro: true }); else telaErro(r.erro); return; }
  const antes = temDados() ? agora() : null;
  guardar(r.painel);
  ultima = Date.now();
  const n = r.painel.convidados.filter((g) => !g.teste && g.situacao === 'conferir').length, sinal = ligacoes.get('convidados')!;
  sinal.replaceChildren('Convidados', ...(n ? [el('span', { classe: 'bolinha' }, el('span', { classe: 'so-leitor' }, `, ${n} Pix para conferir`))] : []));
  if (!vista) { abrirAba(); continuar(); conferirQuieto(r.painel); return; }
  if (!antes || JSON.stringify(antes) === JSON.stringify(r.painel)) return;
  const focava = casa.contains(document.activeElement);
  vista.mudar(r.painel);
  // o botão tocado sumiu da tela: o foco não pode se perder
  if (focava && !casa.contains(document.activeElement) && !document.querySelector('dialog[open]')) casa.querySelector('h1')!.focus({ preventScroll: true });
  contarNovidades(antes, r.painel);
}
/** Quem respondeu ou pagou enquanto o painel estava aberto. */
function contarNovidades(antes: Painel, p: Painel) {
  const era = new Map(antes.convidados.map((g) => [g.codigo, g])), pagos = (g?: Convidado) => g?.pagamentos.filter((x) => x.estado === 'pago' && operadora(x)).length ?? 0;
  const novos = p.convidados.filter((g) => !g.teste && !era.has(g.codigo) && (g.noSaveTheDate || g.noConvite)), pagou = p.convidados.filter((g) => !g.teste && era.has(g.codigo) && pagos(g) > pagos(era.get(g.codigo)));
  const [g] = [...novos, ...pagou];
  if (!g) return;
  const varios = novos.length + pagou.length > 1, texto = varios ? `${novos.length + pagou.length} novidades na lista` : novos.length ? (g.resposta === 'vou' ? `${g.nome} confirmou: ${quantasPessoas(g.pessoas.length)}` : `${g.nome} avisou que não vai`) : `Chegou o valor de ${g.nome}: ${deCentavos(g.conta.pago)}`;
  avisar(texto, { link: ligacao('Ver', () => { if (!varios) return abrirConvidado(g.codigo); mostrarSo('todos'); if (aba === 'convidados') { aba = ''; abrirAba(); } else location.hash = 'convidados'; }) });
}
/** O celular descarta a página de quem sai para ver outro aplicativo: a folha que estava aberta volta com o que já tinha sido preenchido. */
function continuar() {
  const r = lerRascunho('folha');
  if (!r) return;
  const g = agora().convidados.find((x) => x.codigo === r.id);
  retomarFolha(() => {
    if (r.tipo === 'quem-vai' && (g || !r.id)) mudarQuemVai(g ?? null, r);
    else if (r.tipo === 'pago' && g) marcarPago(g, r);
    else if (r.tipo === 'mandar' && g) mandar(g, r);
    else if (r.tipo === 'convidado' && g) abrirConvidado(g.codigo);
  });
  if (r.campos.length || r.pessoas) avisar('Está tudo como vocês deixaram');
}
aoResponder(receber);

/* ---------- manter em dia ---------- */
let ultima = 0, mexeu = Date.now(), perguntando = false;
async function atualizar() {
  if (perguntando || document.hidden || !temDados()) return;
  perguntando = true;
  const antes = acoes, r = await pedir();
  perguntando = false;
  // falha de passagem não vira aviso: na próxima volta tenta de novo
  // resposta que saiu antes de uma ação traz a tela de antes dela: fica com a da ação
  if (r.tipo !== 'erro' && antes === acoes) receber(r);
}
for (const e of ['pointerdown', 'keydown'] as const) addEventListener(e, () => { mexeu = Date.now(); }, { passive: true });
// aberto e esquecido em alguma aba, o painel para de perguntar depois de quinze minutos
setInterval(() => { if (Date.now() - mexeu < 15 * 60_000 && Date.now() - ultima > 55_000) void atualizar(); }, 15_000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { mexeu = Date.now(); if (Date.now() - ultima > 15_000) void atualizar(); } });

/** Um aviso da operadora pode se perder, e Pix e cartão podem ser devolvidos depois: de vez em quando o painel pergunta de novo, sem atrapalhar. */
function conferirQuieto(p: Painel) {
  let antes = 0; try { antes = Number(localStorage.getItem('presenca-conferido-em')) || 0; } catch { /* sem armazenamento */ }
  if (!(p.mercadoPago.ligado || p.asaas.ligado) || Date.now() - antes < 10 * 60_000 || !p.convidados.some((g) => g.pagamentos.some((x) => operadora(x)))) return;
  try { localStorage.setItem('presenca-conferido-em', String(Date.now())); } catch { /* sem armazenamento */ }
  void pedir('conferir').then((r) => { if (r.tipo === 'dentro') receber(r); });
}

casa.append(el('p', { classe: 'abrindo', role: 'status' }, el('span', { classe: 'agulha', 'aria-hidden': 'true' }), 'Abrindo o painel'));
void pedir().then(receber);
