# Deploy: Render (API) + Neon (PostgreSQL)

Tudo no plano gratuito. O app no GitHub Pages funciona sem a API; ela só é necessária para
sincronizar entre aparelhos.

## 1. Banco no Neon

1. Crie uma conta em https://neon.tech e um projeto na região **AWS US East 2 (Ohio)**, a mesma
   do serviço no Render (`region: ohio` no Blueprint). Banco e API na mesma região evitam
   latência em cada consulta.
2. Em **Connection Details**, copie a connection string (formato
   `postgresql://usuario:senha@ep-xxxx.neon.tech/neondb?sslmode=require`).
   A API converte o prefixo para o driver `psycopg` automaticamente.
3. Guarde essa string apenas no painel do Render. **Nunca a coloque no repositório.**

## 2. API no Render

1. Em https://render.com, conecte a conta GitHub **jotav06**.
2. **New → Blueprint** e escolha o repositório `jotav06/minha-agenda`. O Render lê o
   [`render.yaml`](../render.yaml): um web service gratuito com `rootDir: backend`.
3. Quando pedir, preencha `DATABASE_URL` com a string do Neon.
4. A cada deploy, o comando de início roda `alembic upgrade head` antes de subir o uvicorn.

## 3. Ligar o app à API

1. No GitHub, em **Settings → Secrets and variables → Actions → Variables**, crie a variável
   `API_URL` com o endereço do serviço no Render (ex.: `https://minha-agenda-api.onrender.com`,
   sem barra no fim). Não é segredo: o endereço fica visível no app publicado.
2. Rode de novo o workflow **Deploy no GitHub Pages** (Actions → Run workflow). A build passa a
   vir com o endereço preenchido na tela **Dados → Sincronização**.

Sem a variável o app funciona igual; o endereço pode ser digitado na própria tela.

## 4. Verificar

```bash
curl https://minha-agenda-api.onrender.com/api/health     # {"status":"ok"}
curl https://minha-agenda-api.onrender.com/api/health/db  # {"status":"ok","database":"connected"}
```

Abra `https://minha-agenda-api.onrender.com/docs` e teste cadastro, login, gravação e conflito
com uma conta fictícia. (O endereço exato aparece no painel do Render.)

## Variáveis de ambiente

| Variável                                                  | Obrigatória | Descrição                                                    |
| --------------------------------------------------------- | ----------- | ------------------------------------------------------------ |
| `DATABASE_URL`                                            | sim         | Connection string do Neon                                    |
| `AGENDA_ALLOWED_ORIGINS`                                  | sim         | Frontends autorizados; no Blueprint, `https://jotav06.github.io` |
| `AGENDA_FRONTEND_URL`                                     | não         | URL do app, citada no e-mail de recuperação                  |
| `AGENDA_SMTP_HOST`, `_PORT`, `_FROM`, `_USER`, `_PASSWORD` | não         | Sem SMTP, a recuperação de senha não envia e-mail            |

O plano gratuito do Render bloqueia SMTP nas portas 25, 465 e 587. Para recuperação de senha
em produção, use um provedor com API HTTP ou um plano pago.

## Antes de guardar dados reais

- [ ] CI verde (lint, tipos, testes em SQLite e PostgreSQL).
- [ ] Fluxo completo testado em `/docs` com conta fictícia.
- [ ] Backup do Neon conferido (o plano gratuito mantém histórico de restauração limitado).
- [ ] Sincronização no frontend testada com dois aparelhos, incluindo conflito e modo offline.
- [ ] Backup JSON exportado do celular antes da primeira sincronização.
