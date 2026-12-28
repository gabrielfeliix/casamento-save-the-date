# Regras que valem para os dois sites

Três sites do mesmo casamento, uma família só: a lista de presentes (`C:\dev\casamento-presentes`, já no ar, SÓ LEITURA), o Save the Date e o convite. O noivo ama a lista de presentes
("está fenomenal") e quer o mesmo nível de impacto, o mesmo acabamento e a mesma estética, mas **uma experiência diferente em cada um**. Abra a lista (http://127.0.0.1:5200, já ligada) antes de começar
e repare no acabamento: tecido, tinta a óleo com relevo, bordado, luz quente, letras que se escrevem, nada piscando nem pulando.

## Fatos (não inventar nenhum outro)
Gabriel e Dayseanne. 09 de outubro de 2027 (sábado), 15h20. Restaurante Tábua de Carne, Via Costeira Senador Dinarte Medeiros Mariz, 229, Parque das Dunas, Natal, RN. Depois da cerimônia, recepção no mesmo lugar.
Pais dele: Roberval Felix da Silva e Mônica Valéria do N. Felix. Pais dela: Petrônio Fernandes da Silva e Diana Ramos de Araújo. Versículo: “Acima de tudo, porém, revistam-se do amor, que é o elo perfeito” Colossenses 3:14.
Casamento por adesão: cada convidado paga o próprio rodízio, hoje R$ 119 por pessoa (o número vem sempre de `GET /api/casamento`, nunca escrito fixo; o padrão enquanto a API não responde é 119), e **todo o valor é repassado ao restaurante**.

## Aparência
- Cores, tecidos e letras da lista (`src/estilo.css` dela): vinho #5C2020, rosa #966459, taupe #A98B72, areia #BAA48C, bege #D9C7B1, creme #EADBCB, marfim #F1E7DD, algodão #FBF5EE, texto #4A1C1B. Corpo em Quicksand. `nucleo/cliente/base.css` traz os tokens, `.botao` e as peças comuns: use, não duplique.
- Logo: só o monograma do convite impresso, que já está pronto em `casamento-presentes/public/arte/monograma*.webp`. Nunca redesenhar nem gerar outro.
- Personagens em 2D (tiras em `public/arte`, medidas em `src/quadros.json`: `l` e `a` do quadro, `n` quadros lado a lado, `x` âncora e `y` chão dentro do quadro). `src/boneco.ts` toca as tiras. Eles são o fio da história: aparecem, atravessam a tela, reagem à rolagem e ao toque.
  Animação de desenho feito à mão: 7 a 10 quadros por segundo, com pausa nas poses boas. Ao andar, o quadro muda pela distância percorrida, para o pé não escorregar; parou de rolar, eles param numa pose boa.
  O que está perto do chão tem sombra de contato macia; ninguém flutua sem querer. Nunca espelhar o desenho se isso trocar o lado do relógio ou da flor de forma visível em sequência.
- Foto e vídeo do casal entram como pintura, filme ou bordado, com borda de pincel ou de tecido, nunca em quadrado solto. Rostos nunca deformados, nunca cobertos por texto.
- Nada de "cara de IA": sem emoji, sem ícone genérico em bolinha, sem cartão branco com sombra repetido, sem gradiente roxo, sem três colunas iguais. Texto pouco e certeiro.
- Títulos e botões sem ponto final. Nenhum travessão em lugar nenhum. Nada de palavra de sistema.

## Comportamento
- Celular primeiro (é por onde quase todos abrem, vindo do WhatsApp): 360x640, 390x844, 430x932; depois 768x1024, 1440x900 e 1920x1080. Nada cortado, nada saindo da tela, sem rolagem lateral, `100svh` e não `100vh`.
- **Nada prende a rolagem.** Sem seção fixada, sem roubar o gesto. O que anda com a rolagem usa a posição da seção na tela.
- Tudo o que sumiu volta se a pessoa rolar de volta ao topo; a abertura nunca fica vazia na volta.
- Sem peça cortada na abertura, sem botão de "ver" coisa na abertura além do gesto dela.
- `prefers-reduced-motion`: tudo aparece pronto, parado, bonito, sem perder conteúdo. Sem WebGL2: uma imagem pronta no lugar. Sem JavaScript: `<noscript>` com data, hora e lugar.
- Desempenho: 60 quadros por segundo num celular médio. Só anima o que está na tela (IntersectionObserver, pausa com a aba escondida), DPR limitado a 2 (1,5 no WebGL), só `transform` e `opacity`, tiras e vídeos carregados perto da hora, vídeo com `muted playsinline` e `preload="none"`. A primeira tela aparece com menos de 900 KB.
- CSP da lista: `default-src 'self'`; nada de estilo ou script embutido no HTML (`el.style.x` pelo código pode).
- Acessível: teclado faz tudo o que o dedo faz, foco visível, `alt` que conta a cena, contraste de leitura, alvos de 44 px.
- Código como o da lista: TypeScript sem framework, arquivos pequenos, nomes em português, comentário só do porquê.

## Confirmação, painel e página do convidado
Vêm de `nucleo/` (ver `docs/nucleo.md` do convite). O site só entrega dois pedaços: o **gesto** e a **lembrança** (`abrirConfirmacao({ origem, gesto, lembranca, aoPasso, textos })`). O gesto resolve quando termina, respeita o `AbortSignal` e tem saída por teclado.
Quem já confirmou neste aparelho vê isso ao voltar (o botão muda para "Ver a minha confirmação" e leva ao lugar da pessoa).
