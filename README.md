# Celeiro Catavento

Site público do Celeiro Catavento e a gestão de reservas, despesas e fotos. O visitante vê o celeiro, a localização e o botão de orçamento. A gestão fica em `/admin` e pede usuário e senha. O e-mail não é obrigatório.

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

No SQL Editor do Supabase, rode as migrações em `supabase/migrations/` na ordem do nome. A de `20261130030000_login_recovery.sql` cria o e-mail de recuperação e o limite de tentativas.

Desligue o cadastro público: Authentication → Sign In / Providers → Email → desmarque **Allow new users to sign up**.

Para o e-mail de recuperação funcionar, desmarque também **Secure email change**. O endereço antigo é fictício (`usuario@celeiro.local`) e não recebe mensagem. Em Authentication → URL Configuration, deixe a URL do site em `https://celeirocatavento.vercel.app` e permita o redirecionamento `https://celeirocatavento.vercel.app/admin/auth/callback`. Se o plano tiver proteção contra senha vazada e tamanho mínimo, use no mínimo 12 caracteres.

Na primeira visita a `/admin/login`, o app pede para criar o usuário e a senha. A senha nova precisa ter 12 caracteres e não pode ser óbvia. Não é preciso abrir o Supabase para isso. Depois de entrar, a aba **Conta** troca o usuário e a senha. A senha atual confirma a mudança, e os outros aparelhos saem. O e-mail de recuperação é opcional: o link de confirmação vai para esse e-mail, e só então "Esqueci minha senha" usa esse endereço. Sem e-mail confirmado, a tela responde do mesmo jeito e não envia nada. Depois de 30 minutos sem uso, o app pede o login de novo. Quem entra e não está em `admins` não lê nem grava reservas, despesas ou fotos.

O app também limita tentativas por endereço e usuário. O Supabase continua com o limite próprio.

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
