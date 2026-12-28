const TRATO = /^(ti[oa]s?|v[oóô]|vov[oóô]|av[oóô]s?|prim[oa]s?|padrinhos?|madrinhas?|compadres?|comadres?|dona|seus?|suas?|sra?|dra?|pastora?|padre|bispo|mission[áa]ri[oa]|professora?|fam[ií]lia|casal|pessoal|galera|turma|equipe|time|grupo|coleg[ao]s?|vizinh[oa]s?|amig[oa]s?|irm[ãa]o?s?|cunhad[oa]s?|sogr[oa]s?|uma?|tod[oa]s)\.?\s/i;
/** Como chamar quem deu: o primeiro nome, a não ser que a pessoa tenha assinado por mais gente, com o jeito da família ou com um começo que não é nome ("Pr. Marcos", "Os Oliveira"). */
export const comoChamar = (nome: string) => (/\s(e|&)\s|,/i.test(nome) || TRATO.test(nome) || /^(\S{1,2}|\S+\.)\s/.test(nome) ? nome : nome.split(/\s+/)[0]);

const MIUDAS = /^(d[aeo]s?|e)$/;
/** Tira os espaços sobrando. Quem escreveu tudo minúsculo ou tudo maiúsculo ganha as iniciais no lugar, porque o nome vai para a mesa. */
export function arrumarNome(nome: string) {
  const n = nome.trim().replace(/\s+/g, ' ');
  if (n !== n.toLocaleLowerCase('pt-BR') && n !== n.toLocaleUpperCase('pt-BR')) return n;
  return n.toLocaleLowerCase('pt-BR').split(' ').map((p, i) => (i && MIUDAS.test(p) ? p : p.charAt(0).toLocaleUpperCase('pt-BR') + p.slice(1))).join(' ');
}
/** A primeira letra do nome, para o selo de cada um. Vazia enquanto não há nome. */
export const inicialDe = (nome: string) => (nome.match(/\p{L}/u)?.[0] ?? '').toLocaleUpperCase('pt-BR');
