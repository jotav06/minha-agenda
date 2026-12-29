# Minha Agenda — API (FastAPI)

API **opcional** do PWA Minha Agenda. O app é offline-first: funciona inteiro no navegador, com
IndexedDB, e a API guarda uma cópia dos dados para sincronizar entre aparelhos.

**Stack:** FastAPI · Pydantic v2 · SQLAlchemy 2.0 · Alembic · PostgreSQL (Neon) / SQLite ·
pytest · ruff · mypy (strict)

## Decisões de projeto

| Decisão                                                | Motivo                                                                                                                                                                                                                                                    |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Token Bearer opaco**, em vez de cookie ou JWT        | O frontend fica em `github.io` e a API em outro domínio; os navegadores bloqueiam cada vez mais cookies entre sites. Tokens opacos guardados como hash SHA-256 podem ser **revogados** (logout, troca de senha), o que um JWT sem estado não permite.        |
| **Sem checagem de Origin contra CSRF**                 | O token vai no cabeçalho `Authorization` e o navegador nunca o envia sozinho, então não há credencial ambiente para um site malicioso explorar. O CORS restringe quais frontends podem ler as respostas.                                                    |
| **Revisões otimistas** na sincronização                | Cada item tem uma revisão. O cliente envia a revisão em que se baseou; se o servidor já estiver em outra, a resposta é `409` com a versão atual. **Nada é sobrescrito sem o cliente decidir.** Criações simultâneas do mesmo item também viram `409`. |
| **Limite de tentativas no banco**                      | Funciona com vários workers e instâncias, sem Redis. No PostgreSQL, um advisory lock por IP serializa tentativas simultâneas.                                                                                                                              |
| **PBKDF2-SHA256, 600 mil iterações**                   | Recomendação da OWASP, só com a biblioteca padrão. O formato `pbkdf2_sha256$iterações$salt$hash` permite aumentar as iterações no futuro.                                                                                                                  |
| **Mesma suíte em SQLite e PostgreSQL**                 | Desenvolvimento local sem dependências; o CI roda os testes também num Postgres 16, aplicando as migrações reais do Alembic.                                                                                                                               |

## Executar localmente

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
alembic upgrade head          # cria backend/agenda.sqlite3
uvicorn app.main:app --reload # http://127.0.0.1:8000/docs
```

Configuração por variáveis de ambiente ou `backend/.env` (veja [`.env.example`](.env.example)).

## Qualidade

```bash
pytest                                    # SQLite
TEST_DATABASE_URL=postgresql://... pytest # PostgreSQL descartável (o banco é limpo!)
ruff format --check . && ruff check .
mypy app tests
```

Um teste também garante que os modelos e as migrações do Alembic estão em sincronia.

## Endpoints

Documentação interativa em **`/docs`** (OpenAPI).

| Método | Rota                                | Descrição                                                       |
| ------ | ----------------------------------- | --------------------------------------------------------------- |
| GET    | `/api/health`                       | A API está no ar                                                |
| GET    | `/api/health/db`                    | O banco responde (somente leitura; `503` sem detalhes em falha) |
| POST   | `/api/auth/register`                | Cria a conta e devolve um token (`201`)                         |
| POST   | `/api/auth/login`                   | Devolve um token novo                                           |
| GET    | `/api/auth/me`                      | Usuário do token                                                |
| POST   | `/api/auth/logout`                  | Revoga o token usado (`204`)                                    |
| POST   | `/api/auth/forgot-password`         | Envia código por e-mail; mesma resposta exista ou não a conta   |
| POST   | `/api/auth/reset-password`          | Troca a senha e encerra todas as sessões (`204`)                |
| GET    | `/api/sync/{records\|settings}`     | Lista os itens do usuário                                       |
| PUT    | `/api/sync/{records\|settings}/{id}` | Grava com `base_revision`; `409` em conflito                   |

### Exemplo de sincronização

```http
PUT /api/sync/records/workout-1
Authorization: Bearer <token>

{"base_revision": 0, "data": {"id": "workout-1", "type": "workout", "sets": 3}}
→ 200 {"id": "workout-1", "revision": 1, "updated_at": "..."}

# Outro aparelho, ainda baseado na revisão 0:
→ 409 {"detail": "Conflito de revisão", "current": {"revision": 1, "data": {...}}}
```

## Estrutura

```
app/
  main.py      fábrica da aplicação (create_app), CORS e rotas
  config.py    configuração tipada (pydantic-settings)
  db.py        engine, sessão por requisição, tipo UTCDateTime
  models.py    tabelas (SQLAlchemy 2.0)
  schemas.py   contratos de entrada e saída (Pydantic)
  deps.py      dependências: banco, usuário autenticado, limite de tentativas
  security.py  senhas e tokens
  mailer.py    e-mail de recuperação (injetável nos testes)
  routers/     health, auth, sync
migrations/    Alembic
tests/         pytest
```

## Limitações conhecidas

- Sem exclusão sincronizada (tombstones) e sem paginação no `GET /api/sync`: entram junto com
  a sincronização no frontend.
- Sem verificação de e-mail no cadastro.
- No plano gratuito do Render a API hiberna após inatividade; a primeira requisição pode levar
  cerca de um minuto. O app continua funcionando offline nesse meio-tempo.

Deploy: veja [DEPLOY.md](DEPLOY.md).
