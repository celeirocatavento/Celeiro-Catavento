# Celeiro Catavento

Gestão do Celeiro Catavento, com uma página pública para divulgações e um pedido de orçamento que abre o WhatsApp já com o texto preenchido.

O conteúdo inicial é um exemplo, sem telefone e sem endereço. Ele some da página pública quando o perfil é salvo na gestão.

## Como usar

1. Abra a página pública e confira serviços e divulgações.
2. Em **Pedir orçamento**, preencha o pedido. Se o WhatsApp do espaço estiver no perfil, a conversa abre com a mensagem pronta. O pedido fica salvo mesmo quando o número ainda não foi informado.
3. Em **Área da gestão**, crie um PIN de 4 a 8 números. Com ele você publica divulgações, edita serviços, acompanha orçamentos e responde pelo WhatsApp de quem pediu.

## Publicar no seu Git, na Vercel e no Supabase

Este projeto ainda não tem um repositório seu. Crie um pelo botão **Create repo** no Cursor. O nome sugerido é `celeiro-catavento`.

Depois, nesta ordem:

1. [Criar o projeto no Supabase](https://supabase.com/dashboard/new). No SQL Editor, rode o arquivo `supabase/schema.sql`.
2. [Importar o repositório na Vercel](https://vercel.com/new).
3. [Conectar o Supabase à Vercel](https://vercel.com/integrations/supabase). A integração preenche o endereço do projeto. Confira se a variável `SUPABASE_SERVICE_ROLE_KEY` também entrou nas configurações do projeto na Vercel. Ela fica em Project Settings, API, no Supabase, com o nome service_role. Não cole essa chave no chat.

Enquanto essas variáveis não existem, a página pública e a gestão usam o arquivo `data/store.json` na máquina que está rodando o app. Na Vercel esse arquivo não permanece. Com `SUPABASE_URL` (ou `NEXT_PUBLIC_SUPABASE_URL`) e `SUPABASE_SERVICE_ROLE_KEY`, os dois lados passam a ler e gravar as mesmas tabelas.

O PIN continua sendo um hash. A sessão fica num cookie `httpOnly`. A chave service_role só é lida no servidor.

## Rodar localmente

```bash
npm install
npm run dev
```

O servidor sobe em [http://127.0.0.1:4317](http://127.0.0.1:4317).
