/** Um número que não se repete. Vai junto com cada envio: se a resposta se perder e a pessoa tentar de novo, o servidor sabe que é o mesmo. */
export const sortear = () => (crypto.randomUUID?.() ?? [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join(''));
