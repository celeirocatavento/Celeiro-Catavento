# Celeiro Catavento

Site público do Celeiro Catavento e a gestão de reservas, despesas e fotos. O visitante vê o celeiro, as datas livres e o botão de orçamento. A gestão fica em `/admin` e pede usuário e senha. O e-mail não é obrigatório.

## Variáveis

Na Vercel, o servidor lê:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` ou `SUPABASE_SECRET_KEY` (só no servidor, para guardar as fotos)
- `NEXT_PUBLIC_WHATSAPP` com DDI e DDD, por exemplo `5524999990000`. Se ficar vazio, a gestão pode salvar o número no painel.
- `NEXT_PUBLIC_SITE_URL` com o endereço público, para o link de redefinição de senha. Na Vercel o endereço de produção também serve.
- `ADMIN_HOST` opcional, por exemplo `admin.seudominio.com.br`. Nesse host, `/` abre a gestão e as rotas continuam `/admin`, `/admin/agenda` e as demais.

A chave de serviço não vai para o navegador.

## Banco

No SQL Editor do Supabase, rode `supabase/migrations/20261129000000_admin_auth.sql`.

Desligue o cadastro público: Authentication → Sign In / Providers → Email → desmarque **Allow new users to sign up**.

Crie o administrador:

1. Authentication → Users → Add user. No campo de e-mail, use `usuario@celeiro.local`, trocando `usuario` pelo nome de acesso. A senha é a da gestão. Confirme o usuário. Esse endereço não precisa existir; na tela de login digita-se só o usuário, por exemplo `usuario`.
2. Copie o UUID do usuário e rode `insert into public.admins (user_id) values ('UUID-DO-USUARIO');`.

Para um segundo editor, repita os dois passos com outro usuário. Quem entra e não está em `admins` não lê nem grava reservas, despesas ou fotos. Uma conta sem e-mail real troca a senha em Authentication → Users.

O limite de tentativas de login é o do Supabase Auth.

## Publicar

O repositório do cliente é [celeirocatavento/Celeiro-Catavento](https://github.com/celeirocatavento/Celeiro-Catavento). A Vercel publica o ramo `main` em https://celeirocatavento.vercel.app.

## Rodar localmente

```bash
npm install
npm run dev
```

O servidor sobe em http://127.0.0.1:4317.

## Checklist

1. Abra `/`. Não há link para a gestão, nem no topo nem no rodapé.
2. Abra `/admin`. A página vai para `/admin/login`.
3. Entre com o usuário e a senha certos. A gestão abre no painel. Uma senha errada mostra "Usuário ou senha incorretos".
4. **Sair** volta para `/admin/login` e a gestão pede login de novo.
5. Um usuário autenticado fora de `admins` vê que a conta não está autorizada e não recebe os dados.
6. Sem sessão, `select` em `reservas` ou `despesas` com a chave anônima não devolve linhas.
7. `/robots.txt` bloqueia `/admin` e o sitemap só lista a página pública.
