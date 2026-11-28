# Celeiro Catavento

Site do Celeiro Catavento, um espaço para casamentos, aniversários e encontros de família. A página pública mostra o celeiro, as datas livres e um botão para pedir orçamento no WhatsApp. A gestão guarda reservas, pagamentos, despesas e fotos.

O WhatsApp começa vazio. Informe o número na gestão, em Site público, antes de divulgar o botão.

## Como usar

1. Abra a página e veja as datas no calendário. Vermelho é ocupado, sem cor é livre.
2. Escolha um dia livre e toque em **Pedir orçamento**. A conversa abre no WhatsApp com a data preenchida.
3. Em **Área do administrador**, crie um PIN de 4 a 8 números.
4. Lance reservas, pagamentos e despesas. As fotos e as datas ocupadas só entram na página pública quando você clica em **Atualizar datas ocupadas no site público**.

## Onde ficam os dados

Nesta versão, a gestão grava em `data/store.json` e as fotos em `data/fotos/`, na máquina que está rodando o app. Esses arquivos não vão para o git. O PIN fica como hash, e a sessão fica num cookie `httpOnly`.

## Rodar localmente

```bash
npm install
npm run dev
```

O servidor sobe em [http://127.0.0.1:4317](http://127.0.0.1:4317).
