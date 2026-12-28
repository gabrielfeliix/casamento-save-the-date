import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrumarChave, chaveDoCodigo, copiaECola, crc16, nomeDoCodigo, semAcento } from '../../servidor/pix.js';

const CHAVE = '123e4567-e12b-12d1-a456-426655440000';
/** Lê os blocos do código: número, tamanho e valor. */
const blocos = (t: string) => { const m: Record<string, string> = {}; for (let i = 0; i < t.length;) { const n = Number(t.slice(i + 2, i + 4)); m[t.slice(i, i + 2)] = t.slice(i + 4, i + 4 + n); i += 4 + n; } return m; };

test('igual ao exemplo oficial do Banco Central', () => {
  assert.equal(copiaECola({ chave: CHAVE, nome: 'Fulano de Tal', cidade: 'BRASILIA' }), '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D');
  assert.equal(crc16('123456789'), '29B1');
});
test('com valor e identificador confere com o exemplo do Mercado Pago', () => {
  assert.equal(crc16('00020126580014br.gov.bcb.pix0136b76aa9c2-2ec4-4110-954e-ebfe34f05b61520400005303986540510.005802BR5912TESTPVBWOSBE6009Sao Paulo62240520mpqrinter715936942186304'), 'C3C0');
});
test('todo código fecha: blocos no tamanho, valor com ponto e verificador certo', () => {
  const chaves = [CHAVE, '12345678909', '+5584999990000', `${'a'.repeat(60)}@exemplo.com.br`];
  for (const chave of chaves) for (const centavos of [1, 1050, 500000]) {
    const t = copiaECola({ chave, nome: 'João José da Conceição de Albuquerque', cidade: 'São José dos Campos', centavos, identificador: 'ABCD23456789', descricao: 'Rodizio João José da Conceição de Albuquerque' }), b = blocos(t);
    assert.equal(b['63'], crc16(t.slice(0, -4)));
    assert.equal(b['54'], (centavos / 100).toFixed(2));
    assert.deepEqual([b['59'], b['60']], ['Joao Jose da Conceicao de', 'Sao Jose dos Ca']);
    const conta = blocos(b['26']);
    assert.equal(conta['01'], chave);
    assert.ok(b['26'].length <= 99 && t.length <= 512);
    assert.equal(blocos(b['62'])['05'], 'ABCD23456789');
  }
});
test('identificador fora do padrão não passa', () => {
  for (const identificador of ['AB-12', 'com espaço', 'x'.repeat(26), '']) assert.throws(() => copiaECola({ chave: CHAVE, nome: 'A', cidade: 'B', identificador }));
});
test('chaves: deixa do jeito que o banco guarda e recusa a errada', () => {
  const certas: [Parameters<typeof arrumarChave>[0], string, string][] = [
    ['cpf', '123.456.789-09', '12345678909'], ['celular', '(84) 9 9999-0000', '+5584999990000'], ['celular', '+55 84 99999-0000', '+5584999990000'], ['celular', '55999990000', '+5555999990000'],
    ['email', ' Nome.Sobrenome@Exemplo.COM ', 'nome.sobrenome@exemplo.com'], ['aleatoria', CHAVE.toUpperCase(), CHAVE], ['cnpj', '12.ABC.345/01DE-35', '12ABC34501DE35'],
  ];
  for (const [tipo, digitada, fica] of certas) assert.equal(arrumarChave(tipo, digitada), fica);
  for (const [tipo, digitada] of [['cpf', '123.456.789-00'], ['cpf', '111.111.111-11'], ['celular', '8499990000'], ['email', 'a@b'], ['aleatoria', '123'], ['cnpj', '00.000.000/0000-00']] as const) assert.throws(() => arrumarChave(tipo, digitada));
});
test('acento e emoji não entram no código', () => assert.equal(semAcento('Ação & reação ❤️ já', 25), 'Acao reacao ja'));
test('do código dá para ler de volta a chave e o nome', () => {
  const t = copiaECola({ chave: CHAVE, nome: 'João José da Conceição de Albuquerque', cidade: 'Natal', centavos: 100 });
  assert.equal(chaveDoCodigo(t), CHAVE);
  assert.equal(nomeDoCodigo(t), 'Joao Jose da Conceicao');
  assert.deepEqual([chaveDoCodigo(null), chaveDoCodigo('qualquer coisa')], ['', '']);
});
