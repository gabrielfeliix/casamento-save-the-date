// O lado do casal: entrar, ver tudo, anotar, corrigir e mudar as regras.
import assert from 'node:assert/strict';
import { after, beforeEach, describe, test } from 'node:test';
import { caber } from '../../servidor/painel.js';
import { SITE } from '../../servidor/resposta.js';
import { agir, chamar, CHAVE_PIX, confirmar, consultar, ENDERECO, fechar, fez, gente, limpar, noPainel, pagar, painel, planilhaDoPainel, quantos, SENHA, sorteio, vai, ver } from './apoio.ts';

after(fechar);
const entrar = (senha: unknown, mais: Record<string, string> = {}) => chamar('POST', '/api/painel', { acao: 'entrar', senha }, mais);
const ACOES = ['recebi', 'naoChegou', 'desfazer', 'devolvi', 'pagou', 'conferir', 'anotar', 'mudar', 'tirar', 'devolver', 'teste', 'nota', 'pedi', 'pix', 'cartao', 'geral', 'provarPix'];

describe('entrada', () => {
  beforeEach(() => limpar());
  test('sem senha não sai nenhum dado nem se faz nada', async () => {
    const { codigo } = await vai();
    for (const cookie of ['', 'painel=', 'painel=x', 'painel=9999999999999.AAAA', 'painel=9999999999999.', 'painel=abc.def.ghi', 'painel=; painel=9999999999999']) for (const rota of ['/api/painel', '/api/painel?planilha']) {
      const r = await chamar('GET', rota, undefined, { cookie });
      assert.equal(r.status, 401);
      assert.doesNotMatch(JSON.stringify(r.dados), /Maria|99999|123e4567/);
    }
    for (const acao of ACOES) assert.equal((await chamar('POST', '/api/painel', { acao, codigo })).status, 401, acao);
    assert.equal((await ver(codigo)).status, 200);
  });
  test('senha certa entra, com o biscoito fechado, e sair fecha', async () => {
    const r = await entrar(SENHA), b = r.cabecalhos.get('set-cookie')!;
    assert.equal(r.status, 200);
    for (const p of ['HttpOnly', 'SameSite=Strict', 'Path=/api/painel', 'Secure']) assert.ok(b.includes(p), p);
    assert.equal(b.includes(SENHA), false);
    const [nome, valor] = [b.slice(0, b.indexOf('=')), b.split(';')[0].slice(b.indexOf('=') + 1)];
    assert.equal((await chamar('GET', '/api/painel', undefined, { cookie: `${nome}=${valor}` })).status, 200);
    for (const v of [valor.slice(0, -2) + 'AA', valor.replace(/^\d/, (d) => String((+d + 1) % 10)), valor + 'x']) assert.equal((await chamar('GET', '/api/painel', undefined, { cookie: `${nome}=${v}` })).status, 401, v);
    assert.match((await chamar('POST', '/api/painel', { acao: 'sair' })).cabecalhos.get('set-cookie')!, /^painel=;.*Max-Age=0/);
  });
  test('senha errada não entra e, depois de dez tentativas, trava aquele lugar', async () => {
    for (const senha of ['', 'errada', SENHA + ' x', null, 12345678, { a: 1 }, SENHA.toUpperCase()]) assert.equal((await entrar(senha)).status, 401, JSON.stringify(senha));
    for (let i = 0; i < 3; i++) await entrar('errada');
    assert.equal((await entrar(SENHA)).status, 429);
    assert.equal((await entrar(SENHA, { 'x-forwarded-for': '200.7.7.7' })).status, 200);
  });
  test('sem PAINEL_SENHA, ou com uma curta demais, ninguém entra', async () => {
    for (const curta of ['', '1234567']) { process.env.PAINEL_SENHA = curta; assert.deepEqual([(await entrar(curta)).status, (await entrar(curta)).dados], [503, { falta: ['senha'] }]); }
    process.env.PAINEL_SENHA = SENHA;
  });
  test('ação que não existe ou nome de método do objeto não faz nada', async () => {
    for (const acao of [' ', 'nada', 'constructor', '__proto__', 'toString']) assert.equal((await painel(acao)).status, 404, acao);
  });
});

describe('o que o painel mostra', () => {
  beforeEach(() => limpar());
  test('cada confirmação com tudo o que a tela usa', async () => {
    const { codigo } = await vai('Maria', 'João'); await pagar(codigo, 23800);
    const { dados: d } = await painel(), [g] = d.convidados;
    assert.deepEqual(Object.keys(d).sort(), ['ajustes', 'asaas', 'convidados', 'daLista', 'deFora', 'mercadoPago', 'recebedor', 'site', 'sites', 'valendo']);
    assert.deepEqual([d.site, d.sites, d.deFora, d.recebedor.chave, d.valendo.aberta], [ENDERECO, { [SITE]: ENDERECO }, 0, CHAVE_PIX, true]);
    assert.deepEqual(Object.keys(g).sort(), ['acerto', 'antes', 'assinatura', 'codigo', 'conta', 'criadoEm', 'historico', 'mes', 'mudouEm', 'noConvite', 'noSaveTheDate', 'nome', 'nota', 'pagamentos', 'pediramEm', 'pessoas', 'recado', 'reconfirmouEm', 'resposta', 'situacao', 'teste', 'whatsapp']);
    assert.deepEqual([g.pagamentos[0].estado, g.pagamentos[0].chave, g.situacao], ['aberto', CHAVE_PIX, 'agora']);
    assert.doesNotMatch(JSON.stringify(d), /segredo|tentativa/);
  });
  test('o painel de um site sabe o endereço do outro', async () => {
    const outro = SITE === 'convite' ? 'save-the-date' : 'convite';
    await painel(); await consultar(`insert into presenca_ajustes (chave, valor) values ('sites', $1::jsonb) on conflict (chave) do update set valor = presenca_ajustes.valor || excluded.valor`, [JSON.stringify({ [outro]: 'https://outro.teste' })]);
    assert.deepEqual((await painel()).dados.sites, { [SITE]: ENDERECO, [outro]: 'https://outro.teste' });
  });
  test('muita assinatura não derruba o painel: primeiro o que importa de todo mundo', async () => {
    const traco = `M${'1,2 L'.repeat(4000)}3,4`;
    for (const nome of ['Ana', 'Bia', 'Caio']) assert.equal((await confirmar({ nome, pessoas: gente(nome), assinatura: traco })).status, 200);
    const todos = (await painel()).dados.convidados.map((g: any) => ({ ...g, criadoEm: new Date(g.criadoEm) })), um = traco.length;
    assert.equal(todos.filter((g: any) => g.assinatura).length, 3);
    const l = caber(todos, 2 * um + 4000);
    assert.deepEqual([l.length, l.filter((g) => g.assinatura).length], [3, 2]);
    assert.ok(caber(todos, 1500).length < 3);
  });
  test('a planilha baixa com todo mundo que vai', async () => {
    await vai('Maria', 'João'); await agir('recusar', { tentativa: sorteio(), origem: 'convite', nome: 'Sandra' });
    const r = await planilhaDoPainel();
    assert.match(r.cabecalhos.get('content-type')!, /text\/csv/);
    assert.equal(r.dados.trim().split('\r\n').length, 3);
    assert.doesNotMatch(r.dados, /Sandra/);
  });
});

describe('o que o casal faz', () => {
  beforeEach(() => limpar());
  test('anotar quem confirmou por telefone: mandar a mesma folha de novo corrige, sem anotar dois', async () => {
    const folha = { resposta: 'vou', nome: 'Vó Lourdes', whatsapp: '', acerto: 'dia', pessoas: gente('Vó Lourdes'), recado: '', nota: 'Perto da porta', tentativa: sorteio() };
    const { extra } = await fez('anotar', folha);
    assert.equal((await fez('anotar', { ...folha, pessoas: gente('Vó Lourdes', 'Tia Neuza') })).extra.codigo, extra.codigo);
    const g = await noPainel(extra.codigo);
    assert.deepEqual([await quantos('convidados'), g.pessoas.length, g.acerto, g.nota, g.noSaveTheDate, g.noConvite], [1, 2, 'dia', 'Perto da porta', null, null]);
    assert.equal((await ver(extra.codigo)).dados.nome, 'Vó Lourdes', 'e o link dela funciona');
    for (const [errado, campo] of [[{ nome: '' }, 'nome'], [{ whatsapp: '12' }, 'whatsapp'], [{ acerto: 'depois', mes: '2027-13' }, 'mes'], [{ pessoas: gente('Vó Lourdes', '') }, 'pessoas']] as const) {
      const r = await painel('anotar', { ...folha, tentativa: sorteio(), ...errado });
      assert.deepEqual([r.status, r.dados.campo], [400, campo]);
    }
  });
  test('a tentativa de um convidado não deixa o casal mudar a confirmação dele por engano', async () => {
    const tentativa = sorteio(); await confirmar({ tentativa });
    assert.equal((await painel('anotar', { resposta: 'vou', nome: 'Outra', whatsapp: '', pessoas: gente('Outra'), tentativa })).status, 409);
  });
  test('marcar como pago uma parte, sem anotar dois nem passar do que falta, e desfazer', async () => {
    const { codigo } = await vai('Maria', 'João', 'Bia'), folha = { codigo, adultos: 2, criancas: 0, como: 'dinheiro', tentativa: sorteio() };
    await fez('pagou', folha); await fez('pagou', folha);
    let g = await noPainel(codigo);
    assert.deepEqual([g.conta.pago, g.conta.falta, g.situacao, g.pagamentos.length], [23800, 11900, 'parte', 1]);
    assert.equal((await painel('pagou', { ...folha, tentativa: sorteio() })).status, 409, 'só falta uma pessoa');
    for (const errado of [{ adultos: 0 }, { como: 'cheque' }, { adultos: -1 }, { adultos: '2' }]) assert.equal((await painel('pagou', { ...folha, tentativa: sorteio(), ...errado })).status, 400);
    await fez('desfazer', { codigo, pagamento: g.pagamentos[0].codigo });
    g = await noPainel(codigo);
    assert.deepEqual([g.conta.pago, g.pagamentos.length, g.historico.length], [0, 0, 3], 'a história guarda os dois momentos');
  });
  test('desfazer um Pix confirmado por engano volta para conferir', async () => {
    const { codigo } = await vai(), p = (await pagar(codigo, 11900)).dados.pagamento.codigo;
    await fez('recebi', { codigo, pagamento: p }); await fez('desfazer', { codigo, pagamento: p });
    assert.deepEqual([(await noPainel(codigo)).situacao, (await ver(codigo)).dados.conta.pago], ['conferir', 0]);
  });
  test('tirar da lista some das somas e do link; devolver traz tudo de volta', async () => {
    const { codigo } = await vai(); await fez('pagou', { codigo, adultos: 1, criancas: 0, como: 'pix', tentativa: sorteio() });
    assert.equal((await fez('tirar', { codigo })).convidados.length, 0);
    assert.equal((await ver(codigo)).status, 404);
    assert.equal((await fez('devolver', { codigo })).convidados[0].conta.pago, 11900);
  });
  test('mudar, marcar teste, escrever nota e chamar no WhatsApp', async () => {
    const { codigo } = await vai();
    await fez('mudar', { codigo, resposta: 'vou', nome: 'Maria Souza', whatsapp: '84 98888 0000', acerto: 'depois', mes: '2027-05', pessoas: gente('Maria Souza', 'João') });
    await fez('teste', { codigo, sim: true }); await fez('nota', { codigo, nota: 'Vegetariana' }); await fez('pedi', { codigo }); await fez('pedi', { codigo });
    let g = await noPainel(codigo);
    assert.deepEqual([g.nome, g.whatsapp, g.mes, g.pessoas.length, g.teste, g.nota, !!g.pediramEm], ['Maria Souza', '5584988880000', '2027-05', 2, true, 'Vegetariana', true]);
    assert.deepEqual(g.historico.map((h: any) => h.texto), ['Confirmou pelo Save the Date com 1 pessoa', 'Vocês mudaram de 1 para 2 pessoas', 'Vocês chamaram no WhatsApp']);
    await fez('mudar', { codigo, resposta: 'nao', nome: 'Maria Souza', whatsapp: '84 98888 0000' }); await fez('teste', { codigo, sim: false });
    g = await noPainel(codigo);
    assert.deepEqual([g.situacao, g.pessoas.length, g.teste], ['nao', 2, false], 'quem ia continua anotado, para o caso de voltar');
  });
  test('confirmação que não existe não dá erro estranho', async () => {
    for (const acao of ['recebi', 'pagou', 'mudar', 'tirar', 'devolver', 'nota', 'teste', 'pedi']) assert.equal((await painel(acao, { codigo: 'ZZZZZZZZZZZZ', nome: 'Fulano', whatsapp: '', pessoas: gente('Fulano'), adultos: 1, como: 'pix' })).status, 404, acao);
  });
});

describe('ajustes', () => {
  beforeEach(() => limpar());
  test('mudar uma coisa não apaga a outra, e o site mostra na hora', async () => {
    await fez('geral', { valor: 12500, prazo: '2027-08-31' }); await Promise.all([fez('geral', { maximo: 5 }), fez('geral', { ate: '2027-07-01' })]);
    const c = (await chamar('GET', '/api/casamento')).dados;
    assert.deepEqual([c.valor, c.prazo, c.maximo, c.ate], [12500, '2027-08-31', 5, '2027-07-01']);
  });
  test('o que não faz sentido é recusado e nada muda', async () => {
    for (const d of [{ valor: 0 }, { valor: '119' }, { valor: 11900.5 }, { crianca: { ate: 18, valor: 0 } }, { crianca: { ate: 7, valor: 20000 } }, { formas: { agora: false, depois: false, dia: false } }, { prazo: '2027-02-30' }, { ate: '2028-01-01' }, { maximo: 0 }, { maximo: 21 }]) assert.equal((await painel('geral', d)).status, 400, JSON.stringify(d));
    assert.equal((await chamar('GET', '/api/casamento')).dados.valor, 11900);
    assert.equal((await painel('cartao', { ligado: true, taxa: 498, parcelas: 3 })).status, 400, 'sem o Mercado Pago não liga');
  });
  test('desligar o Pix nunca deixa a pessoa sem escolha', async () => {
    await fez('geral', { formas: { agora: true, depois: false, dia: false } });
    assert.deepEqual((await chamar('GET', '/api/casamento')).dados.formas, { agora: true, depois: false, dia: false });
    await fez('pix', { ligado: false, modo: 'chave', mesma: false, tipo: 'aleatoria', chave: CHAVE_PIX, nome: 'Fulano de Tal', cidade: 'Natal' });
    assert.deepEqual((await chamar('GET', '/api/casamento')).dados.formas, { agora: false, depois: true, dia: false });
  });
  test('chave errada não salva, e a de prova é de um centavo', async () => {
    for (const d of [{ tipo: 'cpf', chave: '111' }, { tipo: 'aleatoria', chave: '' }, { tipo: 'aleatoria', chave: CHAVE_PIX, nome: '' }]) assert.equal((await painel('pix', { ligado: true, modo: 'chave', mesma: false, nome: 'Fulano de Tal', cidade: 'Natal', ...d })).status, 400);
    const { extra } = await fez('provarPix');
    assert.ok(extra.codigo.includes(CHAVE_PIX) && extra.codigo.includes('54040.01'));
  });
});
