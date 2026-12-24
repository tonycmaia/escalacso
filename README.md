# Escala Segurança

Aplicativo web instalável (PWA) de escala e saldo de folgas dos agentes de segurança.
Funciona em Android e iOS pelo navegador, sem conta e sem servidor: os dados ficam
salvos somente no aparelho de cada pessoa.

Tipologias 1–5, ciclo de 5 dias (3 de trabalho / 2 de folga), base 03/12/2023.

## Regras do saldo

- Folga, feriado, ponto facultativo e abono entram inteiros e podem ser
  utilizados de forma integral (1) ou pela metade (0,5). Nunca 0,75.
- TRE é cadastrado e utilizado somente em quantidade inteira.
- Abonos não são concedidos automaticamente: cadastre a quantidade real do ano.
  Saldo de ano anterior não é apagado automaticamente; em dezembro o app avisa
  se houver abono perto de vencer.
- Cada lançamento do extrato pode ser apagado individualmente (não há
  "apagar tudo"). Apagar uma utilização devolve o saldo.

## Dados e backup

Os dados ficam em `localStorage` com chave própria desta área
(`escala:seguranca:v2`), separados do outro
sistema mesmo no mesmo domínio. Em **Configurações** dá para exportar/importar
backup em arquivo, compartilhar o link/QR Code, instalar o aplicativo, escolher
a tipologia padrão e o tamanho da fonte.

Este sistema nunca lê os dados antigos do sistema de estação.

## Desenvolvimento

Site estático (HTML/CSS/JS), publicado via GitHub Pages. A base é comum aos dois
sistemas; o que muda por área fica em `config.js` (tipologias, padrões, base,
link) e nas cores de `style.css`.

Testes da lógica: `node tests/logic.test.js`
