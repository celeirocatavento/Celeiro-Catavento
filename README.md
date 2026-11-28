# Celeiro Catavento

Site do Celeiro Catavento, um espaço para casamentos, aniversários e encontros de família. A página pública mostra o celeiro, as datas livres e um botão para pedir orçamento no WhatsApp. A gestão guarda reservas, pagamentos, despesas e fotos.

O WhatsApp começa vazio. Informe o número na gestão, em Site público, antes de divulgar o botão.

## Como usar

1. Abra a página e veja as datas no calendário. Vermelho é ocupado, sem cor é livre.
2. Escolha um dia livre e toque em **Pedir orçamento**. A conversa abre no WhatsApp com a data preenchida.
3. Em **Área do administrador**, crie um PIN de 4 a 8 números.
4. Lance reservas, pagamentos e despesas. As fotos e as datas ocupadas só entram na página pública quando você clica em **Atualizar datas ocupadas no site público**.

## Onde ficam os dados

Sem o Supabase, a gestão grava em `data/store.json` e as fotos em `data/fotos/`, na máquina que está rodando o app. Esses arquivos não vão para o git. O PIN fica como hash, e a sessão fica num cookie `httpOnly`.

Na Vercel, com `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` (ou `SUPABASE_SECRET_KEY`), a gestão vai para a tabela `celeiro` e as fotos para o bucket `fotos`. A integração da Vercel também pode preencher `NEXT_PUBLIC_SUPABASE_URL` no lugar de `SUPABASE_URL`. A chave de serviço fica só no servidor.

## Publicar

A publicação usa as contas do cliente. Abra cada link já logado nessa conta.

1. O repositório do cliente é [celeirocatavento/Celeiro-Catavento](https://github.com/celeirocatavento/Celeiro-Catavento).
2. Importe esse repositório na [Vercel do cliente](https://vercel.com/new/clone?repository-url=https://github.com/celeirocatavento/Celeiro-Catavento).
3. Crie o projeto no [Supabase do cliente](https://supabase.com/dashboard/new), abra o SQL Editor e rode `supabase/schema.sql`.
4. Ligue os dois na [integração Supabase da Vercel](https://vercel.com/integrations/supabase) e faça um novo deploy.

## Rodar localmente

```bash
npm install
npm run dev
```

O servidor sobe em [http://127.0.0.1:4317](http://127.0.0.1:4317).
