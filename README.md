# Minha Agenda

[![Frontend](https://github.com/jotav06/minha-agenda/actions/workflows/checks.yml/badge.svg)](https://github.com/jotav06/minha-agenda/actions/workflows/checks.yml)
[![Backend (FastAPI)](https://github.com/jotav06/minha-agenda/actions/workflows/backend-tests.yml/badge.svg)](https://github.com/jotav06/minha-agenda/actions/workflows/backend-tests.yml)
[![Deploy no GitHub Pages](https://github.com/jotav06/minha-agenda/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/jotav06/minha-agenda/actions/workflows/deploy-pages.yml)

PWA **offline-first** para organizar treinos, estudos, metas semanais e compromissos. Funciona
sem internet, instala no celular como um app e guarda os dados no próprio aparelho. Uma API
FastAPI opcional sincroniza os dados entre aparelhos.

**[Abrir o app](https://jotav06.github.io/minha-agenda/)** ·
**[Ver a demonstração com dados fictícios](https://jotav06.github.io/minha-agenda/?demo)** ·
[Documentação da API](https://minha-agenda-api-ugzd.onrender.com/docs)

<p align="center">
  <img src="docs/images/telas.png" alt="Quatro telas do app no celular: Início com as metas da semana, Agenda com a rotina do dia, Progresso com gráficos no tema escuro e um simulado da CNH com uma placa ilustrada" width="100%">
</p>

## Por que este projeto

Comecei com um app em JavaScript puro para a minha própria rotina. Ele virou um projeto para
mostrar como eu trabalho: migrar uma base que já estava em uso sem perder dados, separar regra
de negócio da interface, testar o que importa e tomar decisões de arquitetura adequadas às
restrições reais (hospedagem gratuita, sem domínio próprio, uso no celular sem internet).

**Destaques**

- **Offline-first de verdade:** o app grava só no IndexedDB e funciona sem rede; a API é
  opcional.
- **Sincronização com detecção de conflitos:** revisões otimistas, exclusões propagadas, busca
  incremental e escolha do usuário quando os dois lados mudam o mesmo item.
- **Migração sem perda de dados:** a reescrita em React abre o mesmo banco da versão antiga, e
  quem tinha o app instalado recebe a nova versão pelo aviso de atualização.
- **Qualidade medida:** 246 testes no frontend e 29 no backend, TypeScript strict, mypy strict
  e Lighthouse 98–100 em todas as categorias.

## Arquitetura

```mermaid
flowchart LR
  subgraph Aparelho["Celular ou computador"]
    UI["React 19 + TypeScript"] --> IDB[("IndexedDB<br/>Dexie")]
    SW["Service worker<br/>Workbox"] -.->|cache offline| UI
    Sync["Motor de<br/>sincronização"] <--> IDB
  end
  Pages["GitHub Pages<br/>arquivos estáticos"] -->|instala e atualiza| SW
  Sync <-->|"HTTPS + token Bearer<br/>(opcional)"| API["FastAPI<br/>Render"]
  API <--> DB[("PostgreSQL<br/>Neon")]
```

- **Frontend estático no GitHub Pages.** Sem servidor próprio e sem domínio, então o app não
  usa cookies: a autenticação é por token Bearer, com hash SHA-256 no banco e revogação.
- **A interface nunca espera a rede.** Formulários gravam no IndexedDB e a tela se atualiza na
  hora (`useLiveQuery`). A sincronização roda em segundo plano.
- **API sem estado em memória.** O limite de tentativas de login fica no banco, para funcionar
  com vários workers e instâncias.

## Sincronização entre aparelhos

<p align="center">
  <img src="docs/images/sincronizacao.gif" alt="Uma atividade marcada no celular aparece marcada no computador logo depois" width="100%">
</p>

```mermaid
sequenceDiagram
  participant A as Aparelho
  participant API as FastAPI
  A->>API: GET /api/sync/records?after=último seq visto
  API-->>A: itens alterados desde então (inclui exclusões)
  Note over A: aplica o que não mudou aqui;<br/>o que mudou nos dois lados vira conflito
  A->>API: POST /api/sync/records (até 100 alterações com base_revision)
  API-->>A: salvo (nova revisão) ou conflito (versão do servidor)
  Note over A: conflito: o usuário vê as duas versões e escolhe
```

- **Como o app sabe o que mudou.** Cada item sincronizado guarda a revisão do servidor e um
  hash do conteúdo. Hash diferente: mudou no aparelho. Item ausente: foi excluído. Assim
  qualquer caminho de gravação (formulários, importação de backup) entra na sincronização,
  sem ganchos no banco.
- **Nada é sobrescrito em silêncio.** O servidor só aceita uma gravação baseada na revisão
  atual. Se o mesmo item mudou nos dois aparelhos, a tela mostra as duas versões e o usuário
  escolhe qual fica.
- **Busca incremental sem pular alterações.** Cada gravação recebe um número crescente por
  usuário (`seq`), incrementado na linha do usuário dentro da transação. O `UPDATE` bloqueia a
  linha até o commit: as gravações de um usuário entram em fila e a ordem dos números é a
  ordem em que se tornam visíveis.
- **Quando sincroniza:** ao abrir o app, ao voltar a internet, ao voltar para o app, alguns
  segundos depois de cada alteração e a cada 10 minutos. Entre abas, uma de cada vez
  (`navigator.locks`).
- **Testado com dois aparelhos.** O motor roda nos testes contra um servidor em memória com
  as mesmas regras da API: criação, edição, exclusão, conflito nos dois sentidos, lotes e
  paginação.

## Qualidade

| Área               | Como                                                                                      |
| ------------------ | ----------------------------------------------------------------------------------------- |
| Testes do frontend | 246 testes (Vitest + Testing Library): regras puras, banco, sincronização e telas         |
| Testes do backend  | 29 testes (pytest) em SQLite **e** PostgreSQL no CI, mais um teste de modelos × migrações |
| Tipos              | TypeScript strict com `noUncheckedIndexedAccess`; mypy strict no Python                   |
| Lint e formatação  | ESLint (typescript-eslint `strictTypeChecked`), Prettier, ruff                            |
| CI                 | Formatação, lint, tipos, testes e build em cada push e pull request                       |
| Acessibilidade     | Rótulos em todos os campos; gráficos com tabela equivalente para leitores de tela         |

**Lighthouse 12** no site publicado:

| Perfil     | Desempenho | Acessibilidade | Boas práticas | SEO |
| ---------- | :--------: | :------------: | :-----------: | :-: |
| Celular    |     98     |      100       |      100      | 100 |
| Computador |    100     |      100       |      100      | 100 |

O carregamento inicial tem cerca de 110 KB comprimidos. As outras telas, os bancos de questões
e o gerador da demonstração são baixados só quando usados.

## Telas no computador

<p align="center">
  <img src="docs/images/computador.png" alt="Tela inicial no computador com metas da semana, rotina de hoje e painel" width="100%">
</p>

## Funcionalidades

- **Início:** metas da semana, rotina do dia com checklist e painel configurável.
- **Agenda:** rotina semanal editável (adicionar, reordenar e remover atividades por dia) e
  calendário mensal com compromissos e prazos.
- **Treinos e estudos:** registro com histórico; plano de treino sugerido por dia.
- **Progresso:** gráficos dos últimos 7 dias e metas semanais editáveis.
- **Ferramentas:** simulados da CNH (182 questões autorais, com ilustrações, revisão de erros
  e desempenho por assunto), flashcards com revisão espaçada, Pomodoro, cronômetro de
  descanso, tarefas da faculdade, evolução física e tema claro/escuro.
- **Dados:** sincronização opcional, backup e restauração em JSON e pedido de armazenamento
  persistente.
- **Modo demonstração:** `?demo` abre o app com seis semanas de uso fictício.

## Stack

| Camada    | Tecnologias                                                                                        |
| --------- | -------------------------------------------------------------------------------------------------- |
| Frontend  | React 19 · TypeScript (strict) · Vite · Dexie (IndexedDB) · Zod · Workbox                          |
| Backend   | FastAPI · Pydantic v2 · SQLAlchemy 2.0 · Alembic · PostgreSQL — veja [backend/](backend/README.md) |
| Qualidade | Vitest · Testing Library · ESLint · Prettier · pytest · ruff · mypy                                |
| Deploy    | GitHub Pages via GitHub Actions · API no Render · banco no Neon                                    |

## Outras decisões técnicas

- **Migração sem perder dados.** A versão em React abre o mesmo banco `minha-agenda-v2` da
  versão anterior. A versão 2 do banco só acrescentou os stores da sincronização; `records` e
  `settings` não mudaram, e um teste cria o banco como a versão antiga fazia e confirma a
  leitura. Backups das versões 2 a 5 são aceitos.
- **Atualização controlada pelo usuário.** A versão nova é instalada em segundo plano e só
  assume quando o usuário toca em **Atualizar**, para a página aberta não misturar arquivos de
  versões diferentes. O service worker mantém o nome da versão 4.x, então quem já tinha o app
  instalado recebe a nova versão pelo mesmo aviso.
- **Navegação por hash** (`#/treinos`): o GitHub Pages não redireciona rotas de um app de
  página única, e o hash funciona offline e em links diretos.
- **Demonstração isolada.** Com `?demo`, o app usa outro banco (`minha-agenda-demo`),
  preenchido por um gerador determinístico com datas relativas a hoje. A função que grava os
  dados recusa qualquer banco que não seja o de demonstração, e um teste garante isso.
- **Lógica fora dos componentes.** Metas, rotina, calendário, simulados, flashcards, backup,
  sincronização e dados de demonstração ficam em módulos sem interface, com testes unitários.

## Estrutura

```
frontend/
  src/
    app/        shell, rotas, aviso de atualização, instalação, tema, modo demonstração
    components/ componentes de interface compartilhados
    db/         banco Dexie, tipos dos registros e acesso aos dados
    features/   uma pasta por área: home, schedule, workouts, studies, progress, tools, cnh, data, demo
    lib/        datas, metas, backup e formulários (funções puras)
    sync/       sincronização: cliente da API, motor, conta e tela
    styles/     tokens de design e estilos
    service-worker.ts
backend/        API FastAPI (opcional)
docs/images/    imagens deste README (geradas com dados fictícios)
```

## Desenvolvimento

Requer Node 20.19+. Para a API, Python 3.13 (veja [backend/README.md](backend/README.md)).

```bash
npm install
npm run dev          # http://localhost:5173/minha-agenda/
npm test             # testes unitários e de componentes
npm run lint && npm run typecheck
npm run build        # gera frontend/dist
```

Para apontar o app para uma API local, crie `frontend/.env.local` com
`VITE_API_URL=http://localhost:8000` (ou digite o endereço na tela **Dados**).

## Publicação

- **Frontend:** cada push na `main` roda os testes e publica `frontend/dist` no GitHub Pages
  ([workflow](.github/workflows/deploy-pages.yml)). O endereço da API vem da variável
  `API_URL` do repositório.
- **API:** Render (Blueprint em [`render.yaml`](render.yaml)) com PostgreSQL no Neon. Passo a
  passo em [backend/DEPLOY.md](backend/DEPLOY.md).

A versão exibida no app vem de `frontend/package.json`. Ao publicar, aumente a versão: quem
estiver com o app aberto verá o aviso de atualização.

## Conteúdo da CNH

As questões são **autorais e educativas, não oficiais**. As ilustrações são esquemáticas, não
reproduções das placas oficiais. Confira a legislação vigente e o material do DETRAN. O Banco
Nacional de Questões pode ser importado pelo usuário em JSON; o arquivo não é distribuído aqui.

## Privacidade

O código é público, mas os registros nunca saem do aparelho, a menos que o usuário entre numa
conta de sincronização. O tema e o banco nacional da CNH importado não são enviados. O backup
JSON contém dados pessoais.
