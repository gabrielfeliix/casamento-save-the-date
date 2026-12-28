// Quem vai: a folha para o casal mudar uma confirmação ou anotar quem avisou por telefone ou pessoalmente.
import { hoje, lerWhatsapp, mesesParaAcertar, mostrarWhatsapp, nomeDoMes, type Pessoa } from '../../compartilhado/casamento.js';
import { el, ICONE } from '../comum/dom.ts';
import { comoChamar } from '../comum/nome.ts';
import { sortear } from '../comum/sortear.ts';
import { abrirFolha, agir, agora, avisar, fecharFolha, lembrarFolha } from './casa.ts';
import type { Convidado } from './dados.ts';
import { abrirConvidado } from './detalhes.ts';
import { maiuscula, mesmoNome, mesmoNumero } from './palavras.ts';
import { campo, escolha, escrito, formulario, ligacao, opcoes } from './pecas.ts';
import type { Rascunho } from './rascunho.ts';

/** O casal pode passar do limite do site, mas não deste, que é o do servidor. */
const MAXIMO = 20;

export function mudarQuemVai(g: Convidado | null, antes: Rascunho | null = null) {
  const { ajustes } = agora(), comCrianca = ajustes.crianca.ate > 0, tentativa = antes?.tentativa ?? sortear();
  const pessoas: Pessoa[] = (antes?.pessoas ?? (g?.pessoas.length ? g.pessoas : [{ nome: g?.nome ?? '', crianca: false }])).map((p) => ({ ...p }));
  let guardar = () => {};

  const lista = el('ul', { classe: 'acompanhantes' }), ja = el('p', { classe: 'nota', role: 'status' });
  const somarUm = el('button', { classe: 'ligacao', type: 'button', click: () => { pessoas.push({ nome: '', crianca: false }); desenhar(); lista.querySelector<HTMLInputElement>('li:last-child input')?.focus(); } }, 'Somar uma pessoa');
  function repetida() {
    const outra = g ? undefined : mesmoNome(pessoas[0].nome, agora()), numero = lerWhatsapp(zap.value), doNumero = numero ? mesmoNumero({ codigo: g?.codigo ?? '', whatsapp: numero } as Convidado, agora())[0] : undefined;
    ja.textContent = pessoas[0].nome.trim() && outra ? `${outra.nome} já está na lista. Vejam se não é a mesma pessoa.` : doNumero ? `Este número já está com ${doNumero.nome}.` : '';
    ja.hidden = !ja.textContent;
  }
  /** Os campos dos nomes não têm `name`: quem guarda o rascunho deles é a lista de pessoas. */
  function desenhar() {
    lista.replaceChildren(...pessoas.map((p, i) => {
      const nome = el('input', { type: 'text', autocomplete: 'off', maxlength: 60, 'aria-label': i ? `Nome de quem vai junto, ${i}` : 'Nome de quem confirmou', placeholder: i ? 'Nome de quem vai junto' : 'Nome e sobrenome', input: () => { p.nome = nome.value; if (!i) repetida(); guardar(); } });
      nome.value = p.nome;
      return el('li', {}, nome, i > 0 && el('button', { classe: 'tirar', type: 'button', 'aria-label': `Tirar ${p.nome || 'esta pessoa'}`, click: () => { pessoas.splice(i, 1); desenhar(); } }, ICONE.fechar()),
        comCrianca && el('label', { classe: 'marca' }, el('input', { type: 'checkbox', checked: p.crianca, change: (e: Event) => { p.crianca = (e.currentTarget as HTMLInputElement).checked; guardar(); } }), `Criança até ${ajustes.crianca.ate} anos`));
    }));
    somarUm.hidden = pessoas.length >= MAXIMO;
    guardar();
  }

  const zap = el('input', { name: 'whatsapp', type: 'tel', inputmode: 'tel', autocomplete: 'off', maxlength: 24, placeholder: '84 99999 0000', input: repetida });
  zap.value = g?.whatsapp ? mostrarWhatsapp(g.whatsapp) : '';
  const meses = mesesParaAcertar(hoje(), ajustes.prazo);
  if (g?.mes && !meses.includes(g.mes)) meses.unshift(g.mes);
  const mes = campo('Em que mês', escolha('mes', [['', 'Sem mês combinado'], ...meses.map((m) => [m, maiuscula(nomeDoMes(m))] as const)], g?.mes ?? ''));
  const acertos: [string, string][] = [['', 'Ainda não escolheu'], ['depois', 'Vai passar depois'], ['dia', 'Paga no dia, no restaurante']];
  if (g?.acerto === 'agora') acertos.push(['agora', 'Escolheu pagar pelo site']);
  const acerto = campo('Como vai acertar o valor', escolha('acerto', acertos, g?.acerto ?? '', (v) => { mes.hidden = v !== 'depois'; }));
  mes.hidden = g?.acerto !== 'depois';
  const doVai = el('div', { classe: 'formulario' }, acerto, mes), rotulo = el('p', { classe: 'legenda' });
  const mostrar = (vai: boolean) => { doVai.hidden = !vai; rotulo.textContent = vai ? 'Quem vai' : 'Quem respondeu'; for (const [i, li] of [...lista.children].entries()) (li as HTMLElement).hidden = !vai && i > 0; somarUm.hidden = !vai || pessoas.length >= MAXIMO; };
  const vai = g ? g.resposta === 'vou' : true;

  desenhar(); mostrar(vai); repetida();
  abrirFolha(g ? 'Mudar a confirmação' : 'Adicionar alguém', !g && el('p', { classe: 'folha-texto' }, 'Para quem confirmou por telefone, por mensagem ou pessoalmente. Entra nas somas como quem confirmou pelo site.'),
    formulario(g ? 'Salvar' : 'Adicionar', async (d) => {
      const vem = escrito(d, 'resposta') !== 'nao', nome = pessoas[0].nome.trim(), whatsapp = lerWhatsapp(zap.value);
      if ([...nome].length < 2) return 'Escrevam o nome';
      if (whatsapp === null) return 'Confiram o WhatsApp, com DDD, como 84 99999 0000';
      const dados = {
        resposta: vem ? 'vou' : 'nao', nome, whatsapp, acerto: vem ? escrito(d, 'acerto') || null : null, mes: vem && escrito(d, 'acerto') === 'depois' ? escrito(d, 'mes') || null : null,
        // quem avisou por telefone nem sempre diz o nome de todo mundo
        pessoas: vem ? pessoas.map((p) => ({ nome: p.nome.trim() || `Acompanhante de ${comoChamar(nome)}`, crianca: comCrianca && p.crianca })) : [],
      };
      const { erro, aqui, extra } = g ? await agir('mudar', { codigo: g.codigo, ...dados, era: g.resposta, eram: g.pessoas }, 'Salvo') : await agir('anotar', { ...dados, recado: escrito(d, 'recado'), nota: escrito(d, 'nota'), tentativa });
      if (erro) return erro;
      if (g) { if (aqui()) abrirConvidado(g.codigo); return; }
      if (aqui()) fecharFolha();
      const novo = String(extra?.codigo ?? '');
      avisar(`${comoChamar(nome)} está na lista`, novo ? { link: ligacao('Ver', () => abrirConvidado(novo)) } : {});
    },
      opcoes('resposta', 'A resposta', [{ valor: 'vou', texto: 'Vai' }, { valor: 'nao', texto: 'Não vai' }], vai ? 'vou' : 'nao', (v) => mostrar(v === 'vou')),
      el('div', { classe: 'grupo' }, rotulo, lista, el('p', { classe: 'nota' }, 'Se não souberem o nome de quem vai junto, deixem em branco.'), somarUm),
      campo('WhatsApp', zap, g ? '' : 'Se não tiver, deixem em branco'), ja, doVai,
      !g && campo('Recado', el('textarea', { name: 'recado', rows: 2, maxlength: 500 })),
      !g && campo('Nossa nota', el('textarea', { name: 'nota', rows: 2, maxlength: 1000, placeholder: 'Só vocês dois veem' }))),
    !!g && el('div', { classe: 'ligacoes' }, ligacao('Voltar', () => abrirConvidado(g.codigo))));
  const caderno = lembrarFolha({ tipo: 'quem-vai', id: g?.codigo ?? null, tentativa }, antes);
  guardar = () => caderno.comPessoas(pessoas);
}
