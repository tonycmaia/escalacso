<!--
  Documentação técnica do Sistema de Escala (segurança e estação).
  Estrutura e apresentação baseadas na ABNT NBR 14724 (trabalhos
  acadêmicos e técnicos), com sumário conforme a NBR 6027, citações
  conforme a NBR 10520 e referências conforme a NBR 6023, adaptadas
  ao formato Markdown editável e versionável junto ao código-fonte.
  Este documento não contém senhas, códigos de ativação, tokens nem
  qualquer outro segredo.
-->

<div align="center">

**SISTEMA DE ESCALA**

**Documentação técnica dos aplicativos de escala de segurança e de
estação e do módulo de distribuição do CLI Manhã**

</div>

<br>

<div align="center">

Tony Carlos Maia

</div>

<br><br>

<div align="center">

Brasília — DF
2027

</div>

---

<div align="center">

**TONY CARLOS MAIA**

**SISTEMA DE ESCALA: DOCUMENTAÇÃO TÉCNICA**

</div>

<br>

> Documentação técnica dos aplicativos web instaláveis (PWA) de escala
> e saldo de folgas dos agentes de segurança e dos agentes de estação,
> incluindo o módulo de distribuição diária por estações do CLI Manhã,
> sua arquitetura, regras de negócio, segurança, operação e manutenção.
>
> Versões documentadas: aplicativo de segurança 2.4.3 e aplicativo de
> estação 2.2.6 (produção, janeiro de 2027).

<br>

<div align="center">

Brasília — DF
2027

</div>

---

## RESUMO

Este documento descreve tecnicamente o Sistema de Escala, composto por
dois aplicativos web instaláveis (PWA): o aplicativo de segurança e o
aplicativo de estação. Ambos apresentam o calendário de trabalho por
tipologia, o saldo de folgas, feriados, abonos e TRE, o registro de
férias e de observações por dia e o cadastro de postos de trabalho com
seus agentes, com os dados pessoais de cada usuário guardados somente
no próprio aparelho. O aplicativo de segurança traz ainda o efetivo
padrão semeado de fábrica e o módulo de distribuição diária por
estações do CLI Manhã, que lê o documento mensal de equipes de
trabalho, distribui automaticamente os agentes presentes entre as seis
estações da Ceilândia segundo regras de prioridade definidas pelo
responsável, e permite ajustes manuais no dia. O documento mensal é
carregado uma única vez por pessoa autorizada, por meio de área
restrita protegida por senha, e passa a valer para todos os usuários a
partir de uma base central. São descritos a arquitetura, as regras de
negócio, os mecanismos de segurança, o procedimento mensal de operação,
os testes automatizados, o fluxo de manutenção e as limitações
conhecidas do sistema.

**Palavras-chave:** escala de trabalho; saldo de folgas; aplicativo web
progressivo; distribuição de efetivo; documentação técnica.

---

## SUMÁRIO

- [1 Introdução](#1-introdução)
- [2 Visão geral e histórico](#2-visão-geral-e-histórico)
- [3 Arquitetura do sistema](#3-arquitetura-do-sistema)
- [4 Funcionalidades comuns aos dois aplicativos](#4-funcionalidades-comuns-aos-dois-aplicativos)
- [5 Aplicativo de segurança](#5-aplicativo-de-segurança)
- [6 Aplicativo de estação](#6-aplicativo-de-estação)
- [7 Efetivo padrão semeado de fábrica](#7-efetivo-padrão-semeado-de-fábrica)
- [8 Módulo de distribuição do CLI Manhã](#8-módulo-de-distribuição-do-cli-manhã)
- [9 Área do responsável e segurança](#9-área-do-responsável-e-segurança)
- [10 Operação mensal](#10-operação-mensal)
- [11 Testes](#11-testes)
- [12 Manutenção e publicação](#12-manutenção-e-publicação)
- [13 Limitações conhecidas](#13-limitações-conhecidas)
- [14 Conclusão](#14-conclusão)
- [Referências](#referências)
- [Apêndice A — Histórico de versões](#apêndice-a--histórico-de-versões)
- [Apêndice B — Tabela de quantidades da distribuição](#apêndice-b--tabela-de-quantidades-da-distribuição)
- [Glossário](#glossário)

## LISTA DE SIGLAS

| Sigla | Significado |
|---|---|
| ABNT | Associação Brasileira de Normas Técnicas |
| Adv | Tipologia administrativa (aplicativo de estação) |
| CEC | Ceilândia Centro |
| CEI | Terminal Ceilândia |
| CEN | Ceilândia Norte |
| CES | Ceilândia Sul |
| CLI | Inspetoria da Ceilândia |
| CSO | Corpo de Segurança Operacional |
| GBA | Guariroba |
| KV | Armazenamento chave–valor (*key–value*) |
| MET | Metropolitano |
| PWA | Aplicativo web progressivo (*Progressive Web App*) |
| TRE | Folga compensatória por trabalho eleitoral |

---

## 1 INTRODUÇÃO

O Sistema de Escala nasceu da necessidade prática de agentes de
segurança e de estação consultarem, no próprio celular, a escala de
trabalho, o saldo de folgas e a equipe de cada dia, sem depender de
conta em serviço externo, de instalação por loja de aplicativos ou de
conexão permanente com a internet.

O sistema é composto por dois aplicativos que compartilham a mesma
base de interface e de funcionalidades, mas mantêm regras de escala
próprias de cada área:

a) **aplicativo de segurança** — destinado aos agentes de segurança,
organizados por inspetorias e postos, com tipologias de 1 a 5 em ciclo
de cinco dias;

b) **aplicativo de estação** — destinado aos agentes de estação, com
tipologias de 1 a 5 e a tipologia administrativa (Adv), em padrões de
vinte e oito dias.

Desde janeiro de 2027, o aplicativo de segurança incorpora o módulo de
**distribuição do CLI Manhã**, que automatiza a lotação diária dos
agentes da inspetoria da Ceilândia (turno da manhã) nas seis estações
sob sua responsabilidade, a partir do documento mensal de equipes de
trabalho.

Este documento tem por finalidade registrar, de forma completa e
versionável junto ao código-fonte, o funcionamento do sistema, suas
regras de negócio, sua arquitetura, seus mecanismos de segurança e os
procedimentos de operação e manutenção, de modo que o conhecimento não
dependa apenas da memória de quem o desenvolveu.

## 2 VISÃO GERAL E HISTÓRICO

O sistema foi iniciado manualmente por seu autor enquanto estudava
programação e publicado inicialmente como páginas estáticas. Com o
tempo, recebeu melhorias sucessivas de interface, de regras de saldo e
de cadastro de equipes, até a consolidação, em dezembro de 2026, de
uma base comum aos dois aplicativos, com calendário, saldo de folgas,
férias, observações por dia, postos de trabalho e tela sempre acesa
durante o uso.

Na mesma época, os aplicativos passaram a ser publicados em endereço
próprio, com migração automática e assistida dos usuários do endereço
antigo, preservando os dados guardados em cada aparelho. Em 31 de
dezembro de 2026, o aplicativo de segurança passou a trazer, semeado de
fábrica, o efetivo padrão dos postos da manhã e da tarde. Em 2 de
janeiro de 2027, o saldo de folgas ganhou lista redesenhada e extrato
cronológico completo nos dois aplicativos, e o módulo de distribuição
do CLI Manhã entrou em produção no aplicativo de segurança, com base
central alimentada por pessoa autorizada.

O histórico resumido de versões consta do Apêndice A.

### 2.1 Endereços de acesso

| Aplicativo | Produção | Teste (desenvolvimento) |
|---|---|---|
| Segurança | `https://escalacso.pages.dev/` | `https://desenvolvimento.escalacso.pages.dev/` |
| Estação | `https://escalaestacao.pages.dev/` | `https://desenvolvimento.escalaestacao.pages.dev/` |

Os endereços antigos, em domínio de hospedagem de páginas do
repositório de código, permanecem no ar durante o período de transição,
exibindo aviso de atualização e migrando os dados do usuário para o
endereço novo. O encerramento dos endereços antigos e a eventual
privatização dos repositórios dependem de decisão do responsável,
após a migração dos usuários.

## 3 ARQUITETURA DO SISTEMA

### 3.1 Visão arquitetural

Cada aplicativo é um **aplicativo web progressivo (PWA)** estático,
composto por arquivos HTML, CSS e JavaScript, instalável na tela
inicial de aparelhos Android e iOS a partir do navegador, sem loja de
aplicativos. Um *service worker* guarda os arquivos do aplicativo em
cache, permitindo abertura e uso sem conexão após o primeiro acesso.

A base de código é comum aos dois aplicativos. O que muda por área —
tipologias, padrões de escala, data-base, símbolo, cores, endereço
público e, no caso da segurança, o efetivo de fábrica — fica
concentrado no arquivo de configuração de cada aplicativo
(`config.js`). A lógica de interface e de regras compartilhadas fica
em `app.js`; no aplicativo de segurança, a lógica pura da distribuição
do CLI Manhã fica isolada em `cli.js`, sem dependência da tela, o que
permite testá-la automaticamente fora do navegador.

### 3.2 Dados locais do usuário

Os dados pessoais de cada usuário — saldo de folgas, férias,
observações, postos e agentes cadastrados, preferências e ajustes
diários da distribuição — são guardados **somente no aparelho**, em
armazenamento local do navegador, com chave própria por área, de modo
que os dois aplicativos não se misturam mesmo quando abertos no mesmo
aparelho. Não há conta de usuário para o uso comum, nem envio desses
dados a servidor.

Consequências dessa decisão:

a) privacidade: os dados pessoais não saem do aparelho;

b) funcionamento sem internet, após o primeiro carregamento;

c) responsabilidade do usuário pelo *backup*: em Configurações é
possível exportar e importar arquivo de *backup* com todos os dados,
inclusive observações, férias, postos, agentes e ajustes da
distribuição; *backups* de versões antigas continuam importáveis;

d) desinstalar o aplicativo ou limpar os dados do navegador apaga os
dados locais, salvo se houver *backup* exportado.

### 3.3 Hospedagem e publicação

Os aplicativos são hospedados em serviço de páginas estáticas ligado
aos repositórios de código (Cloudflare Pages), sem inserção de
propaganda. A publicação segue dois ambientes:

a) **produção**, a partir da linha principal do repositório
(*branch* `main`), no endereço público;

b) **teste**, a partir da linha de desenvolvimento (*branch*
`desenvolvimento`), em endereço próprio de pré-visualização, onde as
alterações são verificadas pelo responsável antes de irem a produção.

### 3.4 Componente central da distribuição

O módulo de distribuição é o único componente com parte central. Ele
utiliza funções de servidor sem estado (*serverless*) do próprio
serviço de hospedagem (Cloudflare Pages Functions) e um armazenamento
chave–valor (KV) para guardar:

a) a **base mensal vigente** da distribuição (documento de equipes já
interpretado), com registro de quem a carregou e quando;

b) os **usuários da área do responsável** (administrador e autorizados),
com senhas guardadas apenas como resumo criptográfico (*hash*) com
sal;

c) as **sessões** de acesso à área do responsável, com expiração.

Ao abrir, o aplicativo de segurança consulta a base central e a guarda
no aparelho como cache; sem internet, usa a última base conhecida. Se
o componente central estiver indisponível, o restante do aplicativo
continua funcionando normalmente, e a distribuição pode operar com a
base guardada localmente.

## 4 FUNCIONALIDADES COMUNS AOS DOIS APLICATIVOS

### 4.1 Escala e calendário

A tela principal exibe o calendário do mês, com cores distintas para
dias de trabalho e de folga da tipologia selecionada, destaque para o
dia atual, feriados nacionais e dias de virada de mês em cor
atenuada, seguindo a mesma lógica de trabalho e folga. Números
pequenos em cada dia indicam quais tipologias trabalham naquela data,
considerado o posto selecionado.

O seletor rápido de posto e de tipologia, na própria tela da escala,
permite alternar temporariamente a visualização; ao reabrir o
aplicativo, retorna sempre o posto e a tipologia padrão salvos em
Configurações. O cabeçalho exibe o posto e a tipologia em uso.

Ao tocar em um dia, abre-se a tela do dia em tela cheia, com símbolo
da área, posto, data, equipe trabalhando naquele dia (somente nomes),
situação de folga ou férias e observações do dia. A partir dela é
possível adquirir ou utilizar folga e, no caso específico do CLI
Manhã, abrir a distribuição do dia (seção 8).

### 4.2 Saldo de folgas, abonos e TRE

O saldo reúne créditos de folga, feriado, ponto facultativo, abono e
TRE, com as seguintes regras:

a) folga, feriado, ponto facultativo e abono podem ser utilizados de
forma integral (1) ou pela metade (0,5); os saldos somam sempre em
incrementos de 0,5, nunca em outras frações;

b) TRE é cadastrado e utilizado somente em quantidade inteira;

c) abonos não são concedidos automaticamente: o usuário cadastra a
quantidade real recebida no ano, pois nem todos recebem a mesma
quantidade;

d) saldo de abono de ano anterior não é apagado automaticamente pelo
sistema; em dezembro, o aplicativo exibe aviso de proximidade do
vencimento do abono do ano corrente;

e) ao utilizar um saldo, o usuário escolhe de qual crédito específico
sairá a utilização; o sistema não seleciona automaticamente o mais
antigo;

f) cada lançamento pode ser apagado individualmente, devolvendo o
saldo correspondente; não existe função de apagar tudo. Crédito que
já possui utilização só pode ser apagado depois de apagada a
utilização.

A lista principal do saldo apresenta, na parte superior, os créditos
ainda disponíveis, em ordem cronológica, com destaque para o crédito
parcialmente utilizado e seu saldo restante; na parte inferior, as
utilizações, também em ordem cronológica, com a data de uso e a
referência ao crédito de origem. O botão **Extrato** abre a lista
completa, somente para leitura, com aquisições e utilizações
intercaladas em ordem cronológica, à maneira de um extrato bancário.

### 4.3 Férias

As férias são registradas por período aquisitivo, com até dois
períodos de gozo por aquisição, em divisões livres (por exemplo,
20 + 10 ou 18 + 12 dias), podendo coexistir registros de vários anos.
A divisão em dois períodos de dez dias (10 + 10) corresponde à venda
de dez dias por abono pecuniário: ao salvar, o sistema pede
confirmação da aquisição do abono pecuniário e não apresenta saldo
restante. No calendário, cada período de férias é envolvido por caixa
amarela contínua; tocar em um registro na tela de Férias leva à escala
no mês do período.

### 4.4 Observações por dia

Cada dia pode receber uma observação em texto livre, inserida,
editada ou apagada a partir da tela do dia. Dias com observação são
sinalizados por ponto colorido no calendário, distinto do sinal de
feriado. A tela **Observações** reúne todas as anotações em lista
cronológica em tela cheia, com busca por texto; tocar em uma
observação abre diretamente o dia correspondente, e o retorno preserva
a posição de leitura e a busca.

### 4.5 Postos de trabalho e agentes

O usuário cadastra postos de trabalho — inspetorias, setores ou, no
aplicativo de estação, o nome da sua estação — subdivididos pelas
tipologias da área. Cada agente é registrado com nome e matrícula
(formato alfanumérico com traço e letra final, convertida
automaticamente para maiúscula). A matrícula é controle interno:
aparece no cadastro do posto e no *backup*, mas não na tela do dia,
que exibe somente nomes.

Na tela do posto, aparecem apenas as tipologias que possuem agentes,
com os nomes em ordem alfabética. É possível incluir, editar (inclusive
mover de tipologia) e excluir agentes, e excluir o posto inteiro com
confirmação, o que remove também seus agentes. Não há campo de
antiguidade. Em Configurações, o usuário define seu posto e sua
tipologia padrão.

### 4.6 Tela acesa, compartilhamento e instalação

Durante o uso, o aplicativo mantém a tela do aparelho acesa, a partir
do primeiro toque, reativando o recurso ao retornar ao aplicativo, sem
pedir permissão e sem botão dedicado; onde o recurso não é suportado,
a falha é silenciosa.

Em Configurações constam ainda: exportação e importação de *backup*,
compartilhamento do aplicativo com colegas por link e código QR
apontando para o endereço de produção, instalação como aplicativo,
escolha de tipologia padrão e tamanho da fonte.

### 4.7 Migração de endereço

Quem acessa pelo endereço antigo vê o aplicativo funcionando, com
aviso único de que o aplicativo foi atualizado, sem menção à troca de
endereço. Ao confirmar, é levado ao endereço novo com seus dados
transportados automaticamente no próprio endereço de destino, sem
passar por servidor. O aparelho registra a migração realizada, de modo
que o atalho antigo, se acionado de novo, redireciona diretamente sem
repetir o aviso; na primeira chegada ao endereço novo, uma instrução
única orienta a troca do atalho da tela inicial. Dados vindos do
endereço antigo só substituem os do endereço novo se forem mais
recentes, evitando perda de registros feitos após a migração.

## 5 APLICATIVO DE SEGURANÇA

O aplicativo de segurança atende aos agentes de segurança, com
tipologias de 1 a 5 em ciclo de cinco dias — três dias de trabalho e
dois de folga — ancorado em 3 de dezembro de 2023. Seu símbolo é o
escudo do Corpo de Segurança Operacional (CSO), presente no cabeçalho,
nas telas de detalhe e no ícone de instalação.

Além das funcionalidades comuns (seção 4), o aplicativo de segurança
possui:

a) o efetivo padrão semeado de fábrica (seção 7);

b) o módulo de distribuição diária por estações, exclusivo do posto
CLI Manhã (seção 8);

c) a área do responsável, para carregamento do documento mensal e
administração de usuários autorizados (seção 9).

## 6 APLICATIVO DE ESTAÇÃO

O aplicativo de estação atende aos agentes de estação, com tipologias
de 1 a 5 e a tipologia administrativa (Adv), em padrões de vinte e
oito dias ancorados em 27 de janeiro de 2024. Seu símbolo é o do
metrô. Os postos de trabalho correspondem às estações cadastradas
pelo próprio usuário, sem efetivo de fábrica. Na primeira abertura,
dados de versão antiga do aplicativo são migrados para o formato
atual sem apagar a origem.

O aplicativo de estação **não** possui o módulo de distribuição nem a
área do responsável, que são exclusivos do aplicativo de segurança.

## 7 EFETIVO PADRÃO SEMEADO DE FÁBRICA

### 7.1 Conteúdo e origem

O aplicativo de segurança traz, como cadastro inicial, doze postos de
trabalho — CTI, CDI, SPI, REI, CLI e SAI, cada um nos turnos da manhã
e da tarde como postos separados — com um total de cento e cinquenta
e um agentes de tipologias de 1 a 5, registrados com nome e matrícula,
extraídos da distribuição oficial do efetivo vigente à época da
implementação. Agentes fora das tipologias de 1 a 5 não foram
incluídos. Postos de outros turnos ou setores não fazem parte da
semeadura inicial.

### 7.2 Regras da semeadura

a) a semeadura acontece **uma única vez** por aparelho, na primeira
abertura ou na importação de *backup* antigo que ainda não a contenha;

b) depois de semeados, os postos são **postos comuns**: podem ser
editados, ter agentes incluídos, editados ou excluídos, e podem ser
excluídos por inteiro, exatamente como postos cadastrados manualmente;

c) posto de fábrica excluído **não ressuscita** ao reabrir o aplicativo
nem ao importar *backup* posterior; a exclusão fica registrada e viaja
no *backup*;

d) se já existir posto com o mesmo nome, ele não é duplicado nem
sobrescrito pelos agentes de fábrica, preservando o cadastro do
usuário;

e) nenhum posto é escolhido automaticamente como padrão: a escolha do
posto de trabalho continua sendo do usuário.

### 7.3 Reparo de semeadura interrompida

Foi identificado estado em que a marca de semeadura realizada existia
sem nenhum posto presente — por exemplo, por abertura do aplicativo em
transição de versão com arquivo de configuração antigo em cache —,
impedindo para sempre o aparecimento do efetivo padrão naquele
aparelho. O sistema passou a reparar esse estado uma única vez:
existindo a marca, nenhum posto, nenhum agente e nenhum registro de
exclusão, o efetivo padrão é semeado. Quem possui qualquer posto
próprio não é afetado. A marca de semeadura também deixou de ser
gravada quando os dados de fábrica não estão carregados, impedindo a
formação de novo estado interrompido.

## 8 MÓDULO DE DISTRIBUIÇÃO DO CLI MANHÃ

### 8.1 Finalidade e escopo

O módulo de distribuição automatiza a lotação diária dos agentes do
CLI Manhã nas seis estações sob responsabilidade da inspetoria:
Terminal Ceilândia, Ceilândia Norte, Ceilândia Centro, Guariroba,
Ceilândia Sul e Metropolitano. A inspetoria em si não participa da
distribuição.

O módulo é **exclusivo do posto CLI Manhã**. Nos demais postos —
incluindo o CLI Tarde — não há botão de distribuição, tela de
distribuição nem aplicação de base de outro turno, em nenhuma camada
do sistema: documento de outro turno é recusado na leitura, no envio à
base central e na consulta, e ajustes guardados de outros postos não
são aplicados.

O acesso se dá pela tela do dia: com o posto CLI Manhã selecionado, ao
abrir um dia, abaixo da equipe de trabalho consta o botão
**Distribuição**, que abre a distribuição daquele dia. Cada dia possui
sua própria distribuição e seus próprios ajustes manuais.

### 8.2 Documento mensal de equipes de trabalho

A base da distribuição é o documento mensal de equipes de trabalho, em
formato de documento de texto estruturado (.docx), contendo três
tabelas:

a) **calendário por tipologia** — dias do mês e, para cada tipologia
de 1 a 5, a indicação de trabalho ou folga em cada dia;

b) **rotação das estações** — para cada estação e cada dia da semana, o
número da equipe lotada naquela estação;

c) **equipes de 1 a 6** — equipes mensais de trabalho, com os agentes
listados por tipologia e nome, cuja ordem de listagem define a posição
de cada agente dentro da equipe.

A leitura do documento é feita no próprio navegador, sem biblioteca
externa e sem envio do arquivo a terceiros: o aplicativo abre o
arquivo, interpreta as três tabelas e monta a base do mês, exibindo
prévia de conferência antes do envio. Documento sem as tabelas
esperadas, com rotação inválida, sem alguma equipe ou que não seja do
CLI Manhã é recusado com mensagem explicativa.

O efetivo padrão de cada dia é formado pelos agentes cuja tipologia
trabalha naquela data, segundo o calendário do documento. Se a base
vigente for de outro mês, o sistema avisa na tela e utiliza as equipes
e a rotação da base com o efetivo por tipologia.

### 8.3 Base central para todos os usuários

O documento mensal não é carregado por cada agente. Ele é enviado uma
única vez, por pessoa autorizada, à base central (seção 9), e passa a
valer para **todos** os usuários do aplicativo de segurança: quem abre
o aplicativo após o carregamento recebe a base nova automaticamente;
quem já está com o aplicativo aberto a recebe na próxima abertura;
quem está sem internet utiliza a última base guardada no aparelho.

Os ajustes feitos no dia — excluir quem não veio, incluir quem veio
por troca de folga, trocar agentes de estação por preferência — são
**locais de cada aparelho** e não alteram a distribuição nos aparelhos
dos colegas. O que é comum a todos é somente o documento mensal
carregado.

### 8.4 Estações, prioridade e ordem visual

A ordem de **prioridade de preenchimento** das estações, da maior para
a menor, é:

1. CEC — Ceilândia Centro;
2. CEN — Ceilândia Norte;
3. MET — Metropolitano;
4. CEI — Terminal Ceilândia;
5. CES — Ceilândia Sul;
6. GBA — Guariroba.

A ordem **visual** de apresentação das estações na tela é outra, de
propósito, com sigla em destaque e nome por extenso:

CEI, CEN, CEC, GBA, CES, MET.

### 8.5 Regras de quantidades por estação

As quantidades desejadas por estação, para cada total de agentes
presentes, obedecem às seguintes regras:

a) o **CEC tem no mínimo três agentes, sempre**;

b) **ninguém trabalha sozinho**: toda estação ocupada fora o CEC tem no
mínimo dois agentes; nunca resta um agente isolado em uma estação;

c) se vierem **quatro agentes, os quatro ficam no CEC**;

d) o preenchimento completa **três agentes por estação**, na ordem de
prioridade: cinco agentes resultam em 3 + 2; seis, em 3 + 3; sete, em
3 + 2 + 2; oito, em 3 + 3 + 2; nove, em 3 + 3 + 3, e assim
sucessivamente, abrindo nova estação somente quando ela pode ser
ocupada com pelo menos dois agentes sem retirar o terceiro de quem já
o possui;

e) uma estação só volta a ter **quatro agentes quando todas as outras
já estiverem com três** — dezoito agentes são três em cada estação;
dezenove são quatro no CEC e três nas demais —, completando-se depois
os quartos agentes na ordem de prioridade, e assim por diante;

f) quantidades diferentes dessas só ocorrem por **ajuste manual** do
usuário no dia;

g) efetivo de um ou dois agentes é caso extremo: permanece no CEC, sem
interromper o funcionamento.

A tabela completa de quantidades, de três a vinte e quatro agentes,
consta do Apêndice B.

### 8.6 Agente fixo no Ceilândia Centro

Um agente específico do CLI Manhã — Douglas — não consta das equipes
mensais do documento, porque já fica lotado automaticamente como
**segundo agente do CEC** nos dias em que trabalha, contando dentro da
quantidade do CEC. Se o documento o trouxer em alguma equipe, ele é
retirado da equipe e entra uma única vez, como fixo, sem duplicidade.
O agente fixo nunca sai do CEC pela regra automática; somente por
ajuste manual, podendo ser excluído do dia ou arrastado em troca de
preferência como os demais. Na tela, ele aparece em bloco próprio,
fora das equipes de 1 a 6. As posições dentro das estações têm
importância interna para as regras de saída, mas não são numeradas na
tela.

### 8.7 Algoritmo de distribuição automática

A distribuição automática de um dia segue estes passos:

a) forma-se o efetivo do dia (seção 8.2), já com eventuais inclusões e
exclusões manuais;

b) cada equipe presente é lotada inicialmente na estação indicada pela
rotação do documento para aquele dia da semana, respeitada a ordem de
posição dos agentes dentro da equipe; o agente fixo é inserido como
segundo do CEC;

c) calculam-se as quantidades desejadas por estação (seção 8.5);

d) enquanto alguma estação estiver abaixo da quantidade desejada,
busca-se agente em estação com sobra sobre o desejado. Sai primeiro o
**terceiro agente das equipes com três**; em empate, sai da estação de
menor prioridade. Quem já está lotado em estação que receberá agentes
permanece; os demais completam onde falta;

e) ao final, o agente fixo é reposicionado como segundo do CEC, mesmo
quando quem completou o CEC veio de outra estação.

A **ordem de saída** dentro de uma estação é: havendo três ou mais
agentes, sai o último lotado (o terceiro); havendo dois, sai o
primeiro lotado e, depois, o segundo; havendo um, sai ele — sempre
preservado o agente fixo do CEC, que não sai pela regra.

### 8.8 Ajustes manuais no dia

Sobre a distribuição automática, o usuário pode fazer os seguintes
ajustes, sempre com efeito imediato e guardados localmente por dia:

a) **excluir quem não veio** — o botão ✕ ao lado do nome remove o agente
do efetivo do dia e **refaz a distribuição na hora**, somente com os
presentes;

b) **incluir ou retirar pelas equipes** — abaixo das estações, as seis
equipes do mês permanecem visíveis, com nome em verde para quem está
no efetivo do dia e em vermelho para quem não está. Tocar em um nome
vermelho inclui o agente — caso típico de quem veio por troca de
folga — e refaz a distribuição na hora; tocar em um nome verde o
retira do dia e também redistribui;

c) **trocar por preferência** — arrastar o nome de um agente sobre o
nome de outro permuta as **posições exatas** dos dois: quem era segundo
em uma estação passa a ocupar a posição do outro, e vice-versa, sem
alterar as quantidades das estações. O gesto funciona por toque, em
aparelhos móveis;

d) **refazer a automática** — botão próprio refaz a distribuição a
partir do efetivo do dia.

Se já houver trocas manuais de posição no dia, qualquer ação que
refaça a distribuição automática pede confirmação antes, para não
desfazer silenciosamente o ajuste do usuário; cancelar mantém tudo
como está.

## 9 ÁREA DO RESPONSÁVEL E SEGURANÇA

### 9.1 Papéis de acesso

O carregamento do documento mensal é restrito a pessoas autorizadas,
por meio de área discreta ao final de Configurações — **Área do
responsável** —, protegida por usuário e senha. Há dois papéis:

a) **administrador geral** — carrega o documento mensal e administra os
usuários autorizados: cadastra, remove o acesso e gera nova senha
inicial;

b) **usuário autorizado** — somente carrega o documento mensal; não
cadastra nem remove ninguém.

O nome de usuário de cada pessoa é a sua matrícula sem hífen. O
administrador é único e não pode ser removido.

### 9.2 Primeiro acesso do administrador

A conta do administrador é criada antes da publicação da
funcionalidade, de modo que a área já nasça trancada: não existe
cadastro aberto por ordem de chegada, e nenhum colega pode reivindicar
a administração ao atualizar o aplicativo antes do responsável. A
criação exige código de ativação definido previamente pelo próprio
responsável como segredo no ambiente de hospedagem, fora do código do
aplicativo e fora de qualquer conversa; somente quem apresenta esse
código pode criar a senha do administrador, uma única vez. Depois da
criação, o procedimento de primeiro acesso se recusa a rodar novamente
e o segredo de ativação pode ser removido do ambiente.

### 9.3 Usuários autorizados e senha inicial

Ao cadastrar um autorizado, o administrador informa a matrícula da
pessoa; a senha inicial é a própria matrícula, sem hífen, com validade
de sete dias, e o sistema obriga a troca por senha própria no primeiro
acesso, antes de qualquer carregamento. A lista de autorizados mostra
quem já trocou a senha e quem está pendente. Vencida a senha inicial
sem uso, o administrador gera outra pelo mesmo procedimento. A nova
senha deve ter pelo menos oito caracteres e não pode ser a própria
matrícula.

### 9.4 Proteção das senhas e das sessões

a) nenhuma senha é guardada em texto: o armazenamento central guarda
apenas resumo criptográfico com sal único por usuário, calculado com
função de derivação apropriada para senhas (PBKDF2 com SHA-256);

b) a conferência da senha acontece no servidor, nunca apenas no
aparelho;

c) após cinco tentativas erradas de acesso, novas tentativas são
bloqueadas por quinze minutos;

d) a sessão de acesso dura doze horas, com identificador aleatório
guardado no servidor e expirado automaticamente;

e) todo o tráfego entre aplicativo e componente central é cifrado
(HTTPS);

f) as respostas do componente central não são guardadas em cache;

g) base de outro turno que não o CLI Manhã é recusada tanto no envio
quanto na consulta, ainda que conste do armazenamento.

### 9.5 Limites honestos da proteção

O desenho protege contra o risco principal — colega tomar a área do
responsável ou carregar documento em nome de outro —, mas não
equivale a cofre bancário: a força final depende da qualidade das
senhas escolhidas. Não há recuperação automática de senha por correio
eletrônico; esquecida a senha do administrador, a redefinição exige
intervenção técnica no componente central. Senhas e códigos de
ativação nunca devem ser transmitidos por conversa nem registrados
nesta documentação.

## 10 OPERAÇÃO MENSAL

### 10.1 Carregamento do documento do mês

Uma vez por mês, o administrador ou um autorizado:

a) abre o aplicativo de segurança e acessa Configurações, Área do
responsável;

b) entra com seu usuário (matrícula sem hífen) e sua senha;

c) seleciona o documento mensal de equipes de trabalho do CLI Manhã,
em formato .docx;

d) confere a prévia de leitura — mês, turno, equipes e agentes
identificados — e confirma o envio.

A partir da confirmação, a base passa a valer para todos os usuários,
nos termos da seção 8.3. Documento recusado na leitura deve ser
corrigido na origem — tabelas, rotação ou título — e carregado
novamente; o sistema não completa dados faltantes por inferência.

### 10.2 Uso diário da distribuição

No dia de trabalho, com o posto CLI Manhã selecionado, o usuário abre
a data, toca em **Distribuição** e confere a lotação montada. Faltas,
presenças por troca de folga e trocas de estação por preferência são
ajustadas na própria tela, conforme a seção 8.8, com redistribuição
imediata. Os ajustes valem para aquele dia e aquele aparelho.

### 10.3 Cadastro de novo autorizado

O administrador acessa a Área do responsável, cadastra a matrícula da
pessoa e a avisa pessoalmente. No primeiro acesso, ela entra com a
matrícula como senha inicial e é obrigada a criar a própria senha,
dentro do prazo de validade. A partir daí, pode carregar o documento
mensal.

## 11 TESTES

A lógica do sistema é coberta por testes automatizados executáveis
fora do navegador, em duas suítes no aplicativo de segurança e uma no
aplicativo de estação:

a) **lógica comum** — escala por tipologia, saldo e extrato de folgas,
férias e abono pecuniário, postos e agentes, semeadura de fábrica e
seu reparo, migração de endereço e de *backup*, normalização de dados
antigos;

b) **distribuição do CLI Manhã** — leitura do documento mensal de
exemplo, quantidades por estação para todos os totais relevantes
(incluindo varredura sem nenhuma estação com um agente), ordem de
saída, agente fixo segundo no CEC e fora das equipes, exclusão pelo ✕
com redistribuição imediata, permuta de posições exatas, ordem visual
e prioridade, recusa de documento e de base de outro turno, e ausência
de botão e de tela fora do CLI Manhã.

Os testes são executados a cada alteração, antes da publicação em
teste, e a suíte completa deve passar para a versão seguir adiante.
Além dos testes automatizados, cada versão é verificada pelo
responsável no endereço de teste, em aparelho real, antes da
publicação em produção — etapa que já revelou, em ocasiões anteriores,
problemas que os testes não capturaram.

## 12 MANUTENÇÃO E PUBLICAÇÃO

O fluxo de manutenção é o seguinte:

a) toda alteração é feita primeiro na linha de desenvolvimento
(*branch* `desenvolvimento`) e publicada no endereço de teste;

b) o responsável testa em aparelho real e aprova ou pede ajustes;

c) somente com aprovação expressa, a alteração é incorporada à linha
principal (*branch* `main`) e publicada em produção, nos dois
endereços — o novo e, durante a transição, o antigo, com o aviso de
atualização e a migração intactos;

d) observações e ideias do responsável não são implementadas por
inferência: são registradas e só executadas mediante ordem expressa;

e) alterações de regra da distribuição devem atualizar, no mesmo
movimento, o código, os testes e esta documentação;

f) a documentação técnica vive junto ao código, na pasta `docs` do
repositório do aplicativo de segurança, em formato editável e
versionável, e não é embutida no aplicativo instalado pelos usuários.

## 13 LIMITAÇÕES CONHECIDAS

a) os dados pessoais ficam somente no aparelho: sem *backup*
exportado, a perda do aparelho ou a limpeza dos dados do navegador
apaga saldo, férias, observações e cadastros do usuário;

b) a leitura automática aceita o documento mensal no formato
estruturado esperado (.docx com as três tabelas); documento em formato
antigo binário, digitalizado como imagem ou com tabelas fora do padrão
precisa ser convertido ou corrigido na origem;

c) a distribuição automática segue as regras registradas neste
documento; situações excepcionais do dia são resolvidas pelos ajustes
manuais, que são locais de cada aparelho e não se propagam aos
colegas;

d) não há recuperação automática de senha da área do responsável;

e) feriados considerados são os nacionais obtidos de fonte pública;
feriados locais e pontos facultativos específicos são tratados pelo
usuário nos lançamentos de saldo;

f) a semeadura de fábrica reflete o efetivo da época de sua extração;
mudanças posteriores de lotação são ajustadas manualmente nos postos,
que são editáveis, até eventual nova semeadura decidida pelo
responsável;

g) postos de outros turnos e setores além dos doze semeados, bem como
distribuição para outros postos que não o CLI Manhã, não fazem parte
do escopo atual.

## 14 CONCLUSÃO

O Sistema de Escala consolidou, em dois aplicativos leves e
instaláveis, a consulta da escala, o controle de saldo de folgas,
férias, observações e equipes, com dados pessoais guardados no
aparelho de cada usuário. O módulo de distribuição do CLI Manhã
acrescentou automação à lotação diária por estações, com regras
explícitas de prioridade, quantidades mínimas e ajustes manuais
imediatos, alimentado uma única vez por mês por pessoa autorizada e
válido para todos. Esta documentação registra o funcionamento, as
regras e os procedimentos do sistema, para sua operação, manutenção e
evolução com segurança.

## REFERÊNCIAS

ASSOCIAÇÃO BRASILEIRA DE NORMAS TÉCNICAS. **NBR 6023**: informação e
documentação — referências — elaboração. Rio de Janeiro: ABNT, 2018.

ASSOCIAÇÃO BRASILEIRA DE NORMAS TÉCNICAS. **NBR 6027**: informação e
documentação — sumário — apresentação. Rio de Janeiro: ABNT, 2012.

ASSOCIAÇÃO BRASILEIRA DE NORMAS TÉCNICAS. **NBR 10520**: informação e
documentação — citações em documentos — apresentação. Rio de Janeiro:
ABNT, 2023.

ASSOCIAÇÃO BRASILEIRA DE NORMAS TÉCNICAS. **NBR 14724**: informação e
documentação — trabalhos acadêmicos — apresentação. Rio de Janeiro:
ABNT, 2024.

CLOUDFLARE. **Cloudflare Pages documentation**. Disponível em:
https://developers.cloudflare.com/pages/. Acesso em: 2 jan. 2027.

MOZILLA. **Progressive web apps**. MDN Web Docs. Disponível em:
https://developer.mozilla.org/docs/Web/Progressive_web_apps. Acesso
em: 2 jan. 2027.

## APÊNDICE A — HISTÓRICO DE VERSÕES

| Data | Segurança | Estação | Marco |
|---|---|---|---|
| 24/12/2026 | 2.0.1 | 2.0.1 | Base comum, saldo de folgas, abonos e TRE com regras unificadas |
| 30/12/2026 | 2.2.0 | 2.2.0 | Férias, observações por dia, postos de trabalho, tela acesa, endereço novo com migração assistida |
| 30/12/2026 | 2.2.2 | 2.2.3 | Correção do retorno pelo atalho antigo; matrícula alfanumérica |
| 31/12/2026 | 2.3.0 | — | Efetivo padrão semeado de fábrica (12 postos, 151 agentes) |
| 02/01/2027 | 2.3.3 | 2.2.6 | Saldo de folgas redesenhado e extrato cronológico completo |
| 02/01/2027 | 2.4.3 | — | Distribuição do CLI Manhã em produção, com base central e área do responsável |

## APÊNDICE B — TABELA DE QUANTIDADES DA DISTRIBUIÇÃO

Quantidades desejadas por estação, na ordem de prioridade
(CEC, CEN, MET, CEI, CES, GBA), para cada total de agentes presentes.
Traço indica estação não ocupada.

| Total | CEC | CEN | MET | CEI | CES | GBA |
|---:|---:|---:|---:|---:|---:|---:|
| 3 | 3 | — | — | — | — | — |
| 4 | 4 | — | — | — | — | — |
| 5 | 3 | 2 | — | — | — | — |
| 6 | 3 | 3 | — | — | — | — |
| 7 | 3 | 2 | 2 | — | — | — |
| 8 | 3 | 3 | 2 | — | — | — |
| 9 | 3 | 3 | 3 | — | — | — |
| 10 | 3 | 3 | 2 | 2 | — | — |
| 11 | 3 | 3 | 3 | 2 | — | — |
| 12 | 3 | 3 | 3 | 3 | — | — |
| 13 | 3 | 3 | 3 | 2 | 2 | — |
| 14 | 3 | 3 | 3 | 3 | 2 | — |
| 15 | 3 | 3 | 3 | 3 | 3 | — |
| 16 | 3 | 3 | 3 | 3 | 2 | 2 |
| 17 | 3 | 3 | 3 | 3 | 3 | 2 |
| 18 | 3 | 3 | 3 | 3 | 3 | 3 |
| 19 | 4 | 3 | 3 | 3 | 3 | 3 |
| 20 | 4 | 4 | 3 | 3 | 3 | 3 |
| 21 | 4 | 4 | 4 | 3 | 3 | 3 |
| 22 | 4 | 4 | 4 | 4 | 3 | 3 |
| 23 | 4 | 4 | 4 | 4 | 4 | 3 |
| 24 | 4 | 4 | 4 | 4 | 4 | 4 |

## GLOSSÁRIO

**Abono** — crédito de folga concedido ao agente, em quantidade real
registrada pelo usuário a cada ano.

**Abono pecuniário** — venda de parte das férias; no sistema,
caracteriza-se pela divisão do gozo em dois períodos de dez dias.

**Área do responsável** — área restrita, protegida por senha, onde o
administrador e os autorizados carregam o documento mensal da
distribuição.

**Base central** — documento mensal de equipes já interpretado,
guardado no componente central e recebido automaticamente por todos os
usuários.

**Base mensal** — conjunto de calendário por tipologia, rotação das
estações e equipes de 1 a 6, extraído do documento mensal.

**Efetivo do dia** — conjunto de agentes presentes para a distribuição
de um dia, após inclusões e exclusões manuais.

**Efetivo padrão de fábrica** — postos e agentes que acompanham o
aplicativo de segurança como cadastro inicial, semeados uma única vez
e editáveis como postos comuns.

**Posto de trabalho** — inspetoria, setor ou estação cadastrada, com
seus agentes subdivididos por tipologia.

**Semeadura** — inserção inicial, uma única vez por aparelho, do
efetivo padrão de fábrica.

**Tipologia** — grupo de escala do agente, que determina seus dias de
trabalho e de folga no ciclo.

**TRE** — folga compensatória por trabalho em eleição, cadastrada e
utilizada somente em quantidade inteira.
