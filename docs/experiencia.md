# Save the Date: a tinta revela os dois

Ideia única do site: **a tela começa em branco e quem abre pinta o casal**. É o mais minimalista dos três: pouco texto, muito respiro, e o foco são as imagens dos dois (o vídeo, os quadros do vídeo, a foto do beijo, as fotos de criança).
Os personagens (roupa do dia a dia) acompanham a rolagem do começo ao fim, brincando como casal.

## Material pronto (olhe cada arquivo antes de usar)
- `public/arte/casal/*.webp`: `andar` (de mãos dadas, vão para a direita), `pintar` (com pincel e balde de tinta), `rodar`, `cavalinho` (ele a leva nas costas, vão para a direita), `pular`, `filme` (de costas, sentados, vendo a tela), `rodizio` (comendo), `torcer` (torcendo, do quietinho ao eufórico), `acenar`, `parados`, `retratoele` e `retratoela` (corpo desenhado segurando a moldura com o rosto de criança; 4 quadros).
- `public/arte/enfeites/*.webp` (coracao, coracoes, sol, nuvem, coqueiro, onda, duna, rosa, ramo-esquerda, ramo-direita, anemona, barco, aliancas, laco, aviao, estrela), `public/arte/restaurante.webp` (ilustração do lugar).
- `public/video/beijo.mp4` (1600x900, 5,3 s, repete sem corte; o casal fica à direita, o céu claro à esquerda e em cima), `public/arte/beijo-largo.webp` (1600x900) e `public/arte/beijo-alto.webp` (retrato, céu claro nos 35% de cima, para o celular), `praia.mp4` (1600x900) e `praia-r.mp4` (810x1080, retrato), `praia-largo.webp`, `praia-alto.webp`, `filme.mp4` (1280x720, 28 s, com som) e `filme-m.mp4` (854x480), `public/arte/filme-capa.webp`, `public/arte/pedido/01..24.webp` (720x720: ele se ajoelha, mostra a aliança, ela diz sim, o abraço).
- `src/letreiro.ts`: a palavra "Date" em traços, igual à da referência do noivo (`arte/refs/pedido-letras.jpg`: ele gostou MUITO dessas letras). SAVE, THE e os nomes vão em **Bodoni Moda** (`@fontsource-variable/bodoni-moda`), "Date" se escreve por cima com traço de largura 17 e `skewX(-9deg)`.
- Da lista: texturas (`tinta.webp`, `linho.webp`, `linho-vinho.webp`), `monograma*.webp`, `icone.png`, `apple-touch-icon.png`, motor WebGL (`src/cena/gl.ts`), `src/comum/*`. Copie o que usar.

## As cenas

**1. A tela em branco.** WebGL2 em tela cheia: tinta marfim em pasta, com relevo e luz rasante. Embaixo, os dois pequenos (`pintar`), com o pincel. Ele dá a primeira pincelada sozinho (aparece um pedaço do beijo) e surge a dica "Passe o dedo e pinte com a gente" ("Passe o mouse e pinte com a gente" no computador).
Onde o dedo passa, uma pincelada larga de verdade (cerdas, borda irregular, tinta molhada que brilha e assenta) revela o filme do beijo em tela cheia (no celular, a foto `beijo-alto` com um respiro lento da luz). Com uns 40% pintados, ou 6 s parado, eles terminam a pintura sozinhos em pinceladas largas e bonitas. No fim, a superfície guarda uma trama leve de tinta por cima da imagem.
Só então o letreiro se escreve no céu claro: SAVE THE grande em Bodoni, "Date" escrita à mão por cima, traço a traço, um coração pequeno, "Gabriel e Dayseanne", linha, coração, linha, "09 de outubro de 2027", "Natal, RN". Composição da referência, com respiro, sem encostar nos rostos. Vinho escuro sobre o claro.
Enquanto a tela não foi pintada, tocar nela pinta (`touch-action: none`), mas sempre existe saída: roda do mouse, teclado ou um "Pular a pintura" discreto e legível. Terminou, a rolagem é livre e uma dica "Role para baixo" igual à da lista aparece. Na volta ao topo está tudo pronto, sem repetir. Recarregou depois de pintar nesta visita: já abre pintado.
A borda de baixo da cena se desmancha em pinceladas sobre o marfim da página.

**2. A notícia.** Página quase vazia. Título "A gente vai casar". Texto: "O pedido foi na areia, com rosas, uma lanterna e o mar do lado. Agora falta o dia, e a gente quer você nele." Os dois (`andar`) atravessam a tela da esquerda para a direita conforme a rolagem, deixando para trás um pesponto vinho que segue até a cena seguinte.

**3. O pedido, quadro a quadro.** Um quadro grande pintado, com borda de pincel irregular, em que os 24 quadros do pedido avançam com a rolagem, como um livrinho de folhear: ele se ajoelha, ela diz sim, o abraço (o abraço cai quando o quadro está no meio da tela). Por cima, trama leve de tinta. Legenda que muda em três momentos: "Ele se ajoelhou", "Ela disse sim", "E foi assim". Coração desenhado surge no abraço. No computador, os quadros vizinhos aparecem como tira de filme esmaecida dos lados.

**4. Guarde esta data.** O filme dos dois andando na beira do mar em tela cheia (retrato no celular), com bordas de pincelada. Por cima, na parte clara da duna: "Guarde esta data", "09 . 10 . 2027" em Bodoni grande, "sábado, às 15h20", "Faltam N dias" (fuso America/Fortaleza; some no dia). Logo abaixo, no marfim, a folha de outubro de 2027 em linhas finas, com o dia 9 contornado por um coração que se desenha à mão quando entra na tela; ao lado, `rodar`.
Botão "Colocar na agenda" com duas opções simples: Google Agenda e arquivo `.ics` para iPhone e outros (evento das 15h20 às 21h, título "Casamento de Gabriel e Dayseanne", endereço; gerado no próprio navegador ou arquivo em `public/`).

**5. Desde pequenos.** O pedido mais carinhoso do noivo: os dois corpos desenhados segurando a moldura com o rosto de criança, lado a lado, **trocando de pose em corte seco como um slide de PowerPoint** (uns 1,1 s cada, os dois em tempos diferentes; é para ser engraçado). Em volta, enfeites pequenos (sol, nuvem, onda, barco, aviao, estrela, coqueiro) que também trocam de lugar em corte seco. Tocar num deles troca o slide na hora.
Título "Desde pequenos". Texto: "O tamanho mudou, o charme não". Os nomes embaixo de cada um. Cena clara, simples, com muito espaço.

**6. Sente aqui com a gente.** Sala escura em tom vinho (linho-vinho), a tela grande com `filme.mp4` acesa, e os dois de costas, sentados, assistindo (`filme`, referência `arte/refs/pedido-cinema.jpg`), com a luz da tela batendo neles e mudando com o vídeo (média de cor do quadro num canvas de 8x8 serve). O filme começa mudo quando entra na tela e para quando sai. Botão "Ligar o som". Título "Sente aqui com a gente", texto "O pedido, em meio minuto". Tocar na tela abre em tela cheia ou aumenta.

**7. O lugar e a adesão.** Ilustração do restaurante pousada no marfim. "Restaurante Tábua de Carne", "Via Costeira, Natal, RN", "Cerimônia às 15h20 e festa no mesmo lugar", ligação "Abrir no mapa" (busca do Google Maps com o nome e o endereço).
Em seguida, a parte que precisa ficar claríssima, com `rodizio` ao lado, animado e engraçado. Título "Um casamento por adesão". Texto: "Cada convidado paga o próprio rodízio. Hoje ele custa **R$ 119 por pessoa**, e todo esse valor é repassado ao restaurante: a gente não fica com nada." O valor grande, em Bodoni. Embaixo, menor: "O restaurante pode reajustar o valor até a data." e "Você confirma agora e escolhe: paga já ou passa o valor depois" (muda conforme as formas ligadas na API).

**8. A presença.** Chamada para confirmar, com `torcer` parado olhando para o botão. Título "Você vem?". Texto: "A gente vai reservar o seu lugar de verdade, então confirme só quando tiver certeza." Botão grande "Confirmar presença". Se `aberta` for falso, a frase certa no lugar.
**O gesto deste site:** a folha de outubro enche a tela, "Segure o dia 9 até o coração fechar". Ao segurar o dia 9 (dedo, mouse, Espaço ou Enter), um coração em pesponto vinho se costura em volta dele em uns 2,6 s, ponto a ponto, com a agulha na frente; os dois (`torcer`) vão se animando conforme o progresso; soltou antes, a linha desfaz devagar e eles murcham ("Quase! Segure mais um pouquinho"). Fechou: o coração se enche de tinta com relevo, vibração curta onde existe, pétalas, e os dois pulam (`pular`). É o momento do site: capriche no peso e no tempo.
**A lembrança:** um postal (canvas 1080x1350) com o beijo pintado, a folha com o coração costurado no dia 9, "Fulano vai" (ou "Fulano e mais 2"), a data e o lugar, com "Guardar a lembrança" (compartilhar no celular, baixar no computador) e colocar na agenda.

**9. O fim.** `acenar` pequeno no meio do marfim, "O convite oficial chega mais perto da data", "Nosso sim, para sempre", "09 . 10 . 2027", monograma.

Barra fina de confirmar: depois que a pessoa passa da cena 2, um botão discreto "Confirmar presença" fica disponível no canto de baixo (respeitando a área segura do celular), some nas cenas 6 e 8 e quando há janela aberta.
