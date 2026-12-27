# Ofertas de Currais Novos

Aplicação gratuita para consultar ofertas de supermercados de Currais Novos, comparar preços por unidade ou medida e organizar um carrinho de compras. O projeto inclui uma página pública, um painel para revisar ofertas, um banco de dados e os arquivos necessários para instalar a página como aplicativo no celular.

Este guia foi escrito para quem está começando. Cada etapa explica o que fazer e, quando necessário, apresenta os nomes técnicos e os comandos usados por quem administra o projeto.

## O que a aplicação oferece

- Busca por nome de produto e filtro por mercado e período de validade.
- Comparação de produtos semelhantes, considerando preço por quilo ou litro quando há informação suficiente.
- Carrinho separado por mercado, salvo no próprio navegador.
- Painel protegido por conta e senha para revisar, corrigir, aprovar ou remover ofertas.
- Bot no WhatsApp para pesquisar ofertas atuais por produto e mercado.
- Instalação como aplicativo no Android e uso da página básica sem conexão depois que ela já tiver sido carregada.

O carrinho fica no aparelho em que foi criado; ele não é sincronizado entre celulares ou computadores. Para consultar ofertas atualizadas e abrir os encartes, é necessária conexão com a internet.

## Como funciona, em poucas palavras

O site mostra apenas ofertas aprovadas que estão dentro do período escolhido. Os dados ficam no Supabase, que é o serviço de banco de dados usado pelo projeto. O painel administrativo conversa com o mesmo banco, mas exige uma conta autorizada. O Netlify hospeda os arquivos do site e publica as atualizações quando recebe alterações do GitHub.

## Como um encarte vira uma oferta no site

O fluxo tem etapas separadas. Isso ajuda a entender por que uma imagem coletada pode ainda não aparecer na página:

1. **Coleta dos encartes:** `coletar_encartes.ts` procura endereços de imagens dos encartes e salva cada endereço na tabela `publicacoes`. Ele coleta imagens, não preços.
2. **Leitura da fila:** `ler_encartes.ts` pega uma publicação ainda não processada e transforma as informações da imagem em ofertas pendentes na tabela `ofertas`.
3. **Revisão humana:** em `aprovar-encartes-cn/index.html`, a pessoa administradora confere os dados, corrige o que for necessário, informa a validade e aprova ou exclui cada oferta.
4. **Exibição pública:** `encartes-cn/index.html` consulta somente ofertas aprovadas, dentro do período selecionado. Então elas podem aparecer na busca, comparação, carrinho e panorama.
5. **Consulta pelo WhatsApp:** `whatsapp_ofertas.ts` recebe mensagens de texto, busca no mesmo banco somente ofertas aprovadas e válidas no dia e responde pelo WhatsApp. A pessoa pode perguntar por um produto ou pedir as ofertas disponíveis; também pode indicar um mercado.

No ambiente Supabase atual, um job do Supabase Cron chama a função de coleta a cada três horas. Esse job encontra imagens e as coloca na fila; ele não chama a função de leitura. A leitura, revisão e aprovação são etapas separadas. Coletar um encarte, portanto, não publica automaticamente seus preços: eles só ficam disponíveis ao público depois da leitura, revisão e aprovação no painel.

## Arquivos do projeto

```text
.
├── README.md
├── ajustar_banco.sql
├── criar_tabelas_ofertas.sql
├── filtro_data_ofertas.sql
├── permissoes_aprovacao.sql
├── whatsapp_buscar_ofertas.sql
├── coletar_encartes.ts
├── ler_encartes.ts
├── whatsapp_ofertas.ts
├── aprovar-encartes-cn/
│   └── index.html
├── encartes-cn/
│   ├── index.html
│   ├── manifest.webmanifest
│   ├── service-worker.js
│   └── icons/
└── logos da marca (arquivos PNG na pasta principal)
```

- `encartes-cn/` contém o site público e os arquivos do aplicativo instalável.
- `aprovar-encartes-cn/` contém o painel administrativo. Ele pode ser publicado em um endereço separado.
- Os arquivos `.sql` criam as tabelas e definem quem pode consultar ou alterar cada dado.
- `whatsapp_ofertas.ts` é o webhook do bot e `whatsapp_buscar_ofertas.sql` configura a busca protegida e o controle de mensagens repetidas.
- `coletar_encartes.ts` e `ler_encartes.ts` são funções de processamento no Supabase. O job já configurado no Supabase Cron executa a coleta a cada três horas; essa configuração fica no projeto Supabase, não neste repositório. A função de leitura é separada e não é chamada por esse job.
- As imagens PNG na pasta principal são opções de logo; os ícones usados pelo PWA estão dentro de `encartes-cn/icons/`.

## 1. Preparar o projeto no computador

É possível editar o site sem instalar bibliotecas de programação: as páginas usam HTML, CSS e JavaScript diretamente.

1. Instale o [Git](https://git-scm.com/downloads) se ainda não estiver instalado.
2. Instale o [Python](https://www.python.org/downloads/) para abrir o site localmente por um servidor simples.
3. Baixe o projeto pelo botão **Code > Download ZIP** do GitHub e extraia a pasta, ou clone-o com:

   ```powershell
   git clone https://github.com/cyberpunk1561/encartes-currais-novos.git
   cd encartes-currais-novos
   ```

4. Inicie um servidor local:

   ```powershell
   py -m http.server 8000 --directory encartes-cn
   ```

5. Abra `http://localhost:8000` no navegador. Para conferir o painel, abra outro terminal na pasta principal e execute:

   ```powershell
   py -m http.server 8001 --directory aprovar-encartes-cn
   ```

   Depois acesse `http://localhost:8001`.

Não abra o arquivo HTML com duplo clique (`file://`): esse modo não permite testar corretamente o manifesto nem o service worker do aplicativo.

### Enviar suas alterações para o GitHub

Depois de alterar arquivos, abra o terminal na pasta do projeto e confira o que mudou:

```powershell
git status
git add -A
git commit -m "Descreva a alteração"
git push
```

`git add` prepara os arquivos, `git commit` registra uma versão no computador e `git push` envia essa versão ao repositório. Não adicione arquivos `.env`, senhas ou chaves privadas. Se o Git pedir seu nome ou e-mail na primeira utilização, configure-os uma vez seguindo a ajuda oficial do GitHub.

## 2. Criar e configurar o banco no Supabase

O Supabase guarda mercados, encartes e ofertas. A versão gratuita pode ser suficiente para começar, mas consulte os limites e as condições atuais do serviço antes de colocar o projeto em uso contínuo.

### Criar o projeto

1. Crie uma conta em [supabase.com](https://supabase.com/) e escolha **New project**.
2. Dê um nome ao projeto e guarde a senha do banco em um gerenciador de senhas. Essa senha não é a senha do painel de ofertas.
3. Aguarde a criação do projeto.
4. No painel do Supabase, abra **Project Settings > API**. Copie a URL do projeto e a chave **Publishable** (`sb_publishable_...`) para usar na configuração do site.

### Criar as tabelas e permissões

1. No painel do projeto, abra **SQL Editor** e escolha **New query**.
2. Abra `criar_tabelas_ofertas.sql` no computador, copie todo o conteúdo para a consulta e execute. Esse arquivo cria as tabelas `mercados`, `publicacoes` e `ofertas`, além das permissões iniciais.
3. Execute `ajustar_banco.sql`. Ele acrescenta os campos de validade do encarte e cadastra a fonte do Nosso Atacarejo.
4. Execute `filtro_data_ofertas.sql`. Ele permite que o site consulte ofertas aprovadas; o próprio site também filtra os resultados pelas datas escolhidas.
5. Antes de executar `permissoes_aprovacao.sql`, troque **as duas ocorrências** de `SEU_EMAIL_ADMIN@exemplo.com` pelo e-mail que será usado na conta administrativa.
6. No Supabase, abra **Authentication > Users** e crie a conta desse mesmo e-mail e uma senha forte.
7. Execute o arquivo `permissoes_aprovacao.sql` no SQL Editor. A regra permite que a conta indicada administre as ofertas.

Execute os arquivos na ordem indicada. Se precisar recriar um banco vazio, use essa mesma ordem. O SQL não cria automaticamente uma conta de acesso: ela é criada separadamente em **Authentication > Users**.

### O que significam RLS e as chaves

**RLS** é a sigla de *Row Level Security*, ou segurança por linha. Em termos simples, são regras que decidem quais registros cada pessoa pode ler ou alterar. O site público precisa ler mercados e ofertas aprovadas; ofertas pendentes devem permanecer restritas à conta administrativa.

- A chave **Publishable** (`sb_publishable_...`) é feita para identificar o projeto em um site público. Ela pode aparecer no HTML. Ela **não** substitui as regras RLS: mantenha as políticas corretas no banco.
- A chave **Secret** (ou a antiga chave `service_role`) dá acesso privilegiado e pode ignorar as regras RLS. Nunca a coloque em HTML, JavaScript do navegador, GitHub ou variáveis públicas do Netlify.
- Senhas, chaves privadas e valores de acesso ficam em um cofre de segredos, não nos arquivos publicados.

Depois de criar seu próprio projeto Supabase, atualize as configurações nos arquivos:

1. Em `encartes-cn/index.html`, substitua o valor de `CHAVE` pela chave **Publishable** do seu projeto.
2. No mesmo arquivo, atualize `API` para `https://SEU_PROJECT_REF.supabase.co/rest/v1/ofertas`. O `PROJECT_REF` aparece na URL do projeto.
3. Em `aprovar-encartes-cn/index.html`, atualize `URL_PROJETO` para a URL do seu projeto. O painel pede a chave Publishable, o e-mail e a senha ao entrar.
4. Nunca copie a chave Secret para esses arquivos.

O site atual usa esses valores diretamente no código HTML; variáveis de ambiente configuradas no Netlify não substituem automaticamente os valores escritos ali. Faça a troca antes da publicação se estiver conectando a outro projeto Supabase.

### Funções de coleta e processamento no Supabase

Os dois arquivos TypeScript são funções de borda (programas executados no servidor, fora do navegador). No ambiente atual, o Supabase Cron chama `coletar-encartes` a cada três horas. Esse agendamento existe na configuração do projeto Supabase; não é criado pelos arquivos deste repositório. `ler-encartes` é outra função e não é chamada pelo job de coleta.

#### O que cada função faz

- **`coletar_encartes.ts`:** consulta as fontes de cada mercado separadamente. Para o Nosso Atacarejo, lê o arquivo público de encartes ativos e guarda também as datas inicial e final convertidas para o fuso `America/Fortaleza`. Para o Atacadão Vicunha, procura no HTML do encarte mensal os endereços das imagens; as datas ficam vazias para serem informadas no painel. A função salva cada publicação usando o endereço da imagem como identificador único e ignora endereços já cadastrados. Se uma fonte falha, tenta continuar com a outra; o resultado informa o total encontrado e o total novo de cada mercado, e a resposta HTTP fica como erro (500) quando pelo menos uma fonte falhou.
- **`ler_encartes.ts`:** exige o cabeçalho `x-cron-secret` com o valor secreto configurado no servidor. Cada chamada processa **uma** publicação: escolhe a mais antiga cujo `lida_em` ainda está vazio. As ofertas válidas são salvas como pendentes (`aprovada=false`). Se já houver ofertas pendentes dessa publicação por uma execução anterior incompleta, elas são removidas antes de salvar o novo resultado, evitando duplicação. Ao terminar, a função preenche `lida_em`. Se não houver trabalho, responde `Nada na fila`.
- **Painel administrativo:** após entrar pelo Supabase Auth, há um botão para abrir as ofertas pendentes e outro para editar ofertas já publicadas. A fila de aprovação continua permitindo corrigir ou apagar as linhas e aprovar o lote. Na tela de ofertas publicadas, é possível filtrar por mercado, validade, produto, marca e faixa de preço, além de ordenar e paginar os resultados. Cada oferta encontrada permite alterar descrição, marca, quantidade, unidade, preço e período; salvar mantém a oferta publicada. Também é possível excluir uma oferta, selecionar várias ofertas (inclusive em páginas diferentes) ou excluir todas as ofertas que correspondem aos filtros ativos. A exclusão pelos filtros exige pelo menos uma data de validade e pede confirmação antes de remover os resultados de todas as páginas.
- **Página pública:** consulta a API do Supabase com a chave Publishable e mostra ofertas aprovadas. Ela não usa a chave Secret nem mostra ofertas pendentes.

#### Publicar as funções

1. Instale o [Supabase CLI](https://supabase.com/docs/guides/cli).
2. Na pasta principal do projeto, prepare as pastas que o CLI espera e copie os dois arquivos:

   ```powershell
   New-Item -ItemType Directory -Force supabase\functions\coletar-encartes | Out-Null
   Copy-Item .\coletar_encartes.ts .\supabase\functions\coletar-encartes\index.ts
   New-Item -ItemType Directory -Force supabase\functions\ler-encartes | Out-Null
   Copy-Item .\ler_encartes.ts .\supabase\functions\ler-encartes\index.ts
   ```

3. Entre no CLI e conecte-o ao projeto Supabase:

   ```powershell
   supabase login
   supabase link --project-ref SEU_PROJECT_REF
   ```

4. Configure os segredos de servidor. `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` são disponibilizados pelo Supabase no ambiente das funções. Configure no Supabase os outros valores necessários:

   ```powershell
   supabase secrets set GEMINI_API_KEY=VALOR_PRIVADO
   supabase secrets set CRON_SECRET=OUTRO_VALOR_LONGO_E_PRIVADO
   ```

   Troque os exemplos pelos valores reais ao executar os comandos. Use um valor longo e imprevisível para `CRON_SECRET`; não salve os valores no README, no HTML, no GitHub ou em arquivos versionados. A chave `SUPABASE_SERVICE_ROLE_KEY` é privilegiada e deve permanecer somente no servidor.

5. Publique cada função:

   ```powershell
   supabase functions deploy coletar-encartes
   supabase functions deploy ler-encartes
   ```

#### Executar e manter a fila

O job atual do Supabase Cron executa `coletar-encartes` a cada três horas. Ele não executa `ler-encartes`; por isso, uma publicação coletada pode aguardar na fila até que a função de leitura seja chamada separadamente. Para uma rodada manual, aguarde a coleta agendada ou chame `coletar-encartes`; depois chame `ler-encartes` uma vez para cada publicação nova, até receber `Nada na fila`. Use a ferramenta de teste das funções no painel do Supabase ou uma chamada autenticada com JWT válido, mantendo a verificação de JWT da função habilitada. Para `ler-encartes`, envie também `x-cron-secret` com o mesmo valor de `CRON_SECRET`. Não desabilite a verificação de JWT para contornar a autenticação.

Se quiser automatizar também a leitura, configure um job separado no Supabase Cron ou outro agendador para chamar `ler-encartes` com a autenticação exigida. Guarde o JWT e o segredo em um cofre de segredos do agendador; nunca os coloque no site. Como `ler-encartes` trata uma publicação por chamada, o agendador deve chamá-la repetidamente enquanto houver itens na fila, ou usar uma rotina que faça essas chamadas de forma controlada. Defina a frequência conforme o volume e monitore respostas HTTP de erro. O job existente de três em três horas é o de coleta; este repositório não cria nem configura um job de leitura.

O Netlify publica os arquivos estáticos do site e do painel, mas não publica nem agenda essas funções Supabase. Sempre que alterar os scripts TypeScript, publique-os novamente com `supabase functions deploy`.

### Ativar o bot de ofertas no WhatsApp

O bot usa a **WhatsApp Cloud API**, o serviço oficial da Meta para receber e enviar mensagens. A pessoa envia uma mensagem de texto, como “arroz” ou “quais ofertas tem hoje?”, e recebe até cinco resultados válidos. Também pode mencionar “Atacadão” ou “Nosso Atacarejo” para filtrar por mercado. A busca não mostra ofertas pendentes nem ofertas fora da validade. Nesta versão, a conversa é por texto; imagens e áudio não são interpretados.

#### 1. Preparar o banco

No **SQL Editor** do Supabase, execute `whatsapp_buscar_ofertas.sql`. Ele cria uma função de busca que só pode ser chamada pela chave de servidor e uma tabela interna para evitar responder duas vezes à mesma mensagem. A tabela não pode ser lida pela chave pública.

#### 2. Preparar o WhatsApp da Meta

1. Em [developers.facebook.com](https://developers.facebook.com/), crie ou escolha um aplicativo do tipo **Business** e adicione o produto **WhatsApp**.
2. Na área **WhatsApp > API Setup**, obtenha o **Phone number ID** e um **Access token**. Para começar, a Meta fornece um número de teste e um token temporário; autorize seu próprio número como destinatário de teste.
3. Para uso contínuo, configure um número de WhatsApp Business e gere um token de acesso de servidor com as permissões solicitadas pela Meta. O token temporário de teste expira e não serve como credencial permanente.
4. Em **App settings > Basic**, copie o **App secret**. Ele é usado para conferir se cada webhook recebido foi realmente assinado pela Meta.
5. Crie um texto secreto longo para a verificação inicial do webhook. Esse valor não é o token de acesso da Meta.

Os nomes técnicos usados pela função são:

| Nome do segredo | De onde vem |
| --- | --- |
| `WHATSAPP_ACCESS_TOKEN` | Token de acesso do WhatsApp Cloud API |
| `WHATSAPP_PHONE_NUMBER_ID` | Phone number ID exibido no WhatsApp API Setup, não o número de telefone |
| `WHATSAPP_APP_SECRET` | App secret do aplicativo Meta |
| `WHATSAPP_VERIFY_TOKEN` | Texto secreto longo criado por você para validar a configuração do webhook |
| `WHATSAPP_GRAPH_API_VERSION` | Versão da Graph API atualmente suportada pelo aplicativo, no formato `vNN.N` |

#### 3. Guardar segredos e publicar a função

1. No Supabase, abra **Project Settings > Edge Functions > Secrets** e adicione os cinco valores da tabela. Não coloque tokens em HTML, no README, no GitHub ou em mensagens.
2. Prepare a pasta que o Supabase CLI espera e copie o arquivo da função:

   ```powershell
   New-Item -ItemType Directory -Force supabase\functions\whatsapp-ofertas | Out-Null
   Copy-Item .\whatsapp_ofertas.ts .\supabase\functions\whatsapp-ofertas\index.ts
   ```

3. Com o Supabase CLI já conectado ao projeto, publique a função:

   ```powershell
   supabase functions deploy whatsapp-ofertas --no-verify-jwt
   ```

   A opção `--no-verify-jwt` é necessária porque a Meta não envia um JWT do Supabase. Isso vale **somente para este webhook**: a função valida a assinatura HMAC SHA-256 com `WHATSAPP_APP_SECRET` em toda chamada POST e usa `WHATSAPP_VERIFY_TOKEN` na verificação inicial. Não desative a verificação JWT das outras funções.

#### 4. Conectar o webhook na Meta

1. O endereço de callback é `https://SEU_PROJECT_REF.supabase.co/functions/v1/whatsapp-ofertas`. Substitua `SEU_PROJECT_REF` pelo identificador do seu projeto Supabase.
2. Na configuração do produto WhatsApp, abra **Configuration > Webhook**, informe esse callback e o mesmo `WHATSAPP_VERIFY_TOKEN` salvo no Supabase; confirme a verificação.
3. Assine o campo de webhook **messages**. A assinatura permite que a Meta envie as mensagens recebidas para a função.
4. Envie uma mensagem do número de teste autorizado, como `arroz`, `leite` ou `ofertas de hoje`. Para filtrar, experimente `arroz no Atacadão` ou `leite no Nosso Atacarejo`.

A função só aceita chamadas POST com assinatura válida da Meta. Ela responde mensagens de texto, consulta o banco com acesso de servidor e devolve o nome do produto, mercado, preço, validade e link do encarte. Mensagens repetidas são identificadas para evitar respostas duplicadas. Se publicar alterações em `whatsapp_ofertas.ts`, copie novamente o arquivo para a pasta da função e execute o comando de deploy outra vez.

## 3. Publicar o site no Netlify

O Netlify hospeda a página e pode acompanhar o repositório. A publicação principal é somente de arquivos estáticos, portanto não há comando de compilação.

### Publicação conectada ao GitHub

1. Entre em [netlify.com](https://www.netlify.com/) e escolha **Add new project > Import an existing project**.
2. Conecte o GitHub e selecione `encartes-currais-novos`.
3. Configure a pasta principal como raiz do projeto, deixe **Build command** vazio e informe `encartes-cn` em **Publish directory**.
4. Escolha **Deploy**. O endereço gerado abre o site.
5. Em **Site configuration > Build & deploy**, confirme que a publicação está conectada ao GitHub. Depois disso, novos envios para a branch configurada publicam a atualização automaticamente.

Para publicar o painel administrativo como endereço separado, crie outro site Netlify ligado ao mesmo repositório e use `aprovar-encartes-cn` como **Publish directory**. A página do painel pode ser acessada publicamente na internet, então mantenha a autenticação do Supabase e as políticas de acesso configuradas corretamente.

### Publicação manual

Para publicar sem conectar o GitHub, instale o Node.js, abra o PowerShell na pasta do projeto e use:

```powershell
npx netlify-cli login
npx netlify-cli deploy --dir=encartes-cn
```

O primeiro comando abre a autenticação do Netlify; o segundo cria uma prévia. Para publicar essa pasta para todos:

```powershell
npx netlify-cli deploy --dir=encartes-cn --prod
```

Para o painel, repita a publicação escolhendo `aprovar-encartes-cn` no lugar de `encartes-cn` e usando o site Netlify correspondente. A publicação manual não ativa atualizações automáticas do GitHub.

## 4. Instalar no celular como aplicativo

O PWA (*Progressive Web App*) é um site que o navegador pode adicionar à tela inicial com aparência de aplicativo. Este projeto inclui:

- `manifest.webmanifest`: nome, cores, ícone e modo de abertura do aplicativo.
- `icons/`: imagens quadrada e adaptável usadas pelo sistema do celular.
- `service-worker.js`: guarda os arquivos da página e tenta usá-los quando a conexão cai.
- Um botão de instalação que aparece quando o Android/Chrome informa que a instalação está disponível.

Para instalar:

1. Publique o site no Netlify ou em outro endereço seguro com **HTTPS**. O navegador só permite instalar o PWA em HTTPS (ou em `localhost`, durante desenvolvimento).
2. No Android, abra o endereço no Chrome e aguarde o carregamento. Se o botão **Instalar aplicativo** aparecer, toque nele e confirme.
3. Se o botão não aparecer, abra o menu do Chrome (`⋮`) e escolha **Instalar app** ou **Adicionar à tela inicial**. O texto varia entre versões do navegador.
4. Em outros navegadores compatíveis, use o menu de compartilhamento ou de instalação. No iPhone, abra no Safari, toque em **Compartilhar** e escolha **Adicionar à Tela de Início**.

O service worker tenta carregar a versão mais recente pela internet e usa uma cópia guardada quando a conexão falha. Isso permite abrir a estrutura do site já visitado, mas não torna os dados do Supabase nem as imagens dos encartes disponíveis sem internet. Após uma atualização, abra o aplicativo novamente com conexão para receber os arquivos novos; se uma versão antiga continuar aparecendo, feche e abra o navegador ou limpe os dados do site.

## Glossário rápido

- **Banco de dados:** lugar organizado onde ficam salvas as informações do projeto.
- **SQL:** linguagem usada para criar tabelas e definir regras no banco.
- **RLS:** regras de segurança que limitam a leitura e a alteração de cada registro.
- **Publishable:** chave pública para identificar o projeto nas páginas do navegador.
- **Secret / service role:** credencial privada com privilégios elevados; nunca deve ir para o navegador ou para o GitHub.
- **Deploy/publicação:** cópia dos arquivos do projeto para o endereço público do site.
- **Service worker:** arquivo que ajuda o navegador a guardar a página e abri-la novamente sem rede.
