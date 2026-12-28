# Save the Date de Gabriel e Dayseanne

A foto dos dois se pinta na tela, e a página conta o pedido, a data e o lugar.

O casamento é por adesão: cada convidado paga o próprio rodízio, e o valor é repassado ao restaurante. O site mostra o valor do dia, guarda a presença e pergunta como a pessoa quer acertar.

Este site e o convite digital dividem o mesmo banco e o mesmo painel. O painel abre em `/painel` nos dois endereços, com a mesma senha, e diz por qual deles cada pessoa confirmou.

## Pôr no ar

1. Na Vercel, em **Add New** e **Project**, importe `casamento-save-the-date`. Não precisa mudar nada na tela de importação.
2. Em **Storage**, conecte o banco **Neon que já existe**, o da lista de presentes. Marque só **Production** e não marque nada em **Create database branch for deployment**.
3. Em **Settings** e **Environment Variables**, crie `PAINEL_SENHA`, só em Production. Use a mesma nos dois sites.
4. Para o Pix confirmar sozinho e para o cartão, crie também `ASAAS_API_KEY` e `MP_ACCESS_TOKEN`, com os mesmos valores da lista de presentes. Sem elas, o Pix sai direto na chave escolhida em **Ajustes**.
5. Em **Deployments**, no mais novo, toque em **Redeploy**.
6. Abra `/painel`, vá em **Ajustes** e confira o valor por pessoa e as formas de acerto.

As tabelas se criam sozinhas na primeira visita e não mexem nas da lista de presentes. Sem o banco, o site funciona em demonstração: mostra o caminho inteiro e não guarda nada. **Não mande o link antes de ligar o banco.**

Antes de mandar, faça uma confirmação de teste e marque como teste no painel. Ela não entra nas somas.

## Trabalhar no código

```
npm install
npm run final    monta e abre o site com a API daqui mesmo, num banco de mentira
npm run tipos
npm run teste
```

A senha do painel no computador é `casamento-teste`.

A confirmação, o pagamento e o painel (`nucleo/`, `api/`, `meu.html` e `painel.html`) são cópia do `casamento-convite`. **Não mexa neles aqui:** mude lá e rode `npm run nucleo`.

- `docs/experiencia.md`: a história e as cenas deste site
- `docs/regras-dos-sites.md`: o que vale para os dois sites
