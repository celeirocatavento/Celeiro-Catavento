# Celeiro Catavento

Gestão do Celeiro Catavento, com uma página pública para divulgações e um pedido de orçamento que abre o WhatsApp já com o texto preenchido.

O conteúdo inicial é um exemplo, sem telefone e sem endereço. Ele some da página pública quando o perfil é salvo na gestão.

## Como usar

1. Abra a página pública e confira serviços e divulgações.
2. Em **Pedir orçamento**, preencha o pedido. Se o WhatsApp do espaço estiver no perfil, a conversa abre com a mensagem pronta. O pedido fica salvo mesmo quando o número ainda não foi informado.
3. Em **Área da gestão**, crie um PIN de 4 a 8 números. Com ele você publica divulgações, edita serviços, acompanha orçamentos e responde pelo WhatsApp de quem pediu.

## Onde ficam os dados

Nesta versão, a página pública e a gestão leem o mesmo arquivo `data/store.json` na máquina que está rodando o app. O PIN é um hash nesse arquivo, e a sessão fica num cookie `httpOnly`.

O arquivo não vai para o git. Se o processo reiniciar em um ambiente sem disco persistente, os dados voltam ao exemplo. O próximo passo, quando for publicar para vários visitantes ao mesmo tempo, é trocar esse arquivo pelo Supabase. O desenho das tabelas está em `supabase/schema.sql`.

## Rodar localmente

```bash
npm install
npm run dev
```

O servidor sobe em [http://127.0.0.1:4317](http://127.0.0.1:4317).
