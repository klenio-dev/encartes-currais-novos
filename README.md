# Ofertas de Currais Novos

Aplicação gratuita para consultar ofertas de supermercados de Currais Novos, comparar preços por unidade ou medida e organizar um carrinho de compras. O projeto inclui uma página pública, um painel para revisar ofertas, um banco de dados e os arquivos necessários para instalar a página como aplicativo no celular.

Este guia foi escrito para quem está começando. Cada etapa explica o que fazer e, quando necessário, apresenta os nomes técnicos e os comandos usados por quem administra o projeto.

## O que a aplicação oferece

- Busca por nome de produto e filtro por mercado e período de validade.
- Comparação de produtos semelhantes, considerando preço por quilo ou litro quando há informação suficiente.
- Carrinho separado por mercado, salvo no próprio navegador.
- Painel protegido por conta e senha para revisar, corrigir, aprovar ou remover ofertas.
- Instalação como aplicativo no Android e uso da página básica sem conexão depois que ela já tiver sido carregada.

O carrinho fica no aparelho em que foi criado; ele não é sincronizado entre celulares ou computadores. Para consultar ofertas atualizadas e abrir os encartes, é necessária conexão com a internet.

## Como funciona, em poucas palavras

O site mostra apenas ofertas aprovadas que estão dentro do período escolhido. Os dados ficam no Supabase, que é o serviço de banco de dados usado pelo projeto. O painel administrativo conversa com o mesmo banco, mas exige uma conta autorizada. O Netlify hospeda os arquivos do site e publica as atualizações quando recebe alterações do GitHub.

## Arquivos do projeto

```text
.
├── README.md
├── ajustar_banco.sql
├── criar_tabelas_ofertas.sql
├── filtro_data_ofertas.sql
├── permissoes_aprovacao.sql
├── coletar_encartes.ts
├── ler_encartes.ts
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
- `coletar_encartes.ts` e `ler_encartes.ts` são scripts opcionais de processamento no Supabase. Eles não são necessários para abrir o site nem são executados automaticamente só por estarem no repositório.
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

### Scripts opcionais no Supabase

Os dois arquivos TypeScript na pasta principal podem ser usados como funções de borda do Supabase (pequenos programas executados no servidor). A configuração desses scripts é opcional para o site público. Eles não são publicados nem agendados automaticamente ao configurar apenas o banco.

Para preparar a estrutura que o Supabase CLI espera, instale o [Supabase CLI](https://supabase.com/docs/guides/cli) e, no PowerShell, rode na pasta do projeto:

```powershell
New-Item -ItemType Directory -Force supabase\functions\coletar-encartes | Out-Null
Copy-Item .\coletar_encartes.ts .\supabase\functions\coletar-encartes\index.ts
New-Item -ItemType Directory -Force supabase\functions\ler-encartes | Out-Null
Copy-Item .\ler_encartes.ts .\supabase\functions\ler-encartes\index.ts
supabase login
supabase link --project-ref SEU_PROJECT_REF
supabase functions deploy coletar-encartes
supabase functions deploy ler-encartes
```

Esses scripts leem as variáveis `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY` e `CRON_SECRET`. O Supabase disponibiliza `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` às funções do projeto; configure os demais segredos no Supabase, por exemplo:

```powershell
supabase secrets set GEMINI_API_KEY=VALOR_PRIVADO
supabase secrets set CRON_SECRET=OUTRO_VALOR_LONGO_E_PRIVADO
```

Substitua os exemplos pelos valores reais no terminal local; não os salve neste README ou em arquivos versionados. `CRON_SECRET` deve ser um valor longo e imprevisível. A função `ler-encartes` exige que a chamada inclua o mesmo valor no cabeçalho `x-cron-secret`. Os scripts não criam um agendamento: configure separadamente um agendador confiável para chamar as funções, com a autenticação exigida pelo Supabase e no intervalo desejado.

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
