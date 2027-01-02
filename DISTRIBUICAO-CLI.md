# Distribuição CLI — ativação do backend

O app (branch `desenvolvimento`, versão 2.4.0) já traz a tela de
distribuição, a leitura do documento mensal `.docx` no navegador e a
Área do responsável. Para o carregamento valer para todo mundo, falta
ativar o backend no Cloudflare Pages do projeto `escalacso`:

1. **Criar o KV**: no painel do Cloudflare, Workers & Pages → KV →
   criar namespace (ex.: `escala-distribuicao`).
2. **Binding**: no projeto Pages `escalacso` → Settings → Functions →
   KV namespace bindings → adicionar `DISTRIBUICAO_KV` apontando para o
   namespace, em Production (e Preview, se quiser testar no endereço
   de desenvolvimento com dados separados).
3. **Código de ativação**: Settings → Environment variables →
   adicionar segredo `ADMIN_SETUP_TOKEN` com um código longo e aleatório.
   Esse código é entregue ao Tony fora do chat; ele usa uma única vez,
   na tela "Primeiro acesso do administrador", para criar a própria
   senha (usuário `1950X`, matrícula sem hífen). Depois disso o
   endpoint de setup se recusa a rodar de novo e o segredo pode ser
   removido.
4. Publicar (merge para `main`) somente depois que o Tony tiver criado
   a senha de administrador no ambiente de teste/produção — a área já
   nasce trancada, ninguém cadastra antes dele.

Sem o KV, o app continua funcionando: a distribuição usa a base
guardada no aparelho (botão "Usar só neste aparelho (teste)" na Área do
responsável, após login) e o envio para todos avisa que o backend não
respondeu.

Segurança: senhas só como hash PBKDF2 com salt no KV; conferência no
servidor; trava após 5 tentativas erradas (15 min); senha inicial do
autorizado é a própria matrícula, válida por 7 dias, com troca
obrigatória no primeiro acesso; sessão de 12 horas.
