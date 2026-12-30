<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/marca/ippo-horizontal-escuro.svg">
    <img src="docs/marca/ippo-horizontal-claro.svg" alt="Ippo" width="260">
  </picture>
</p>

# Ippo

> 一歩 (_ippo_) quer dizer "um passo" em japonês. A marca são dois "p": o passo que você já
> deu e o próximo, um degrau acima. Antes, o projeto se chamava Minha Agenda.

[![Frontend](https://github.com/jotav06/minha-agenda/actions/workflows/checks.yml/badge.svg)](https://github.com/jotav06/minha-agenda/actions/workflows/checks.yml)
[![Backend (FastAPI)](https://github.com/jotav06/minha-agenda/actions/workflows/backend-tests.yml/badge.svg)](https://github.com/jotav06/minha-agenda/actions/workflows/backend-tests.yml)
[![Deploy no GitHub Pages](https://github.com/jotav06/minha-agenda/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/jotav06/minha-agenda/actions/workflows/deploy-pages.yml)

PWA **offline-first** para montar a semana do seu jeito: rotina, metas por área, sequência
de dias e compromissos. Funciona
sem internet, instala no celular como um app e guarda os dados no próprio aparelho. Uma API
FastAPI opcional sincroniza os dados entre aparelhos.

**[Abrir o app](https://jotav06.github.io/minha-agenda/)** ·
**[Ver a demonstração com dados fictícios](https://jotav06.github.io/minha-agenda/?demo)** ·
[Documentação da API](https://minha-agenda-api-ugzd.onrender.com/docs)

<p align="center">
  <img src="docs/images/telas.png" alt="Quatro telas do app no celular: Hoje com o próximo passo da rotina e as metas da semana, a folha de registro rápido aberta pelo botão +, um simulado da CNH com uma placa real e a correção, e Progresso com gráficos no tema escuro" width="100%">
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
- **Dados oficiais com processo reprodutível:** as 1.500 questões do Banco Nacional de
  Questões (Senatran) são extraídas do PDF por um script Python que confere a contagem de cada
  módulo; as placas vêm do Wikimedia Commons com licença e autor registrados.
- **Qualidade medida:** 130 testes no frontend e 29 no backend, TypeScript strict, mypy strict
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
  <img src="docs/images/sincronizacao.gif" alt="O próximo passo é concluído no celular e, logo depois, aparece marcado no computador, que passa a mostrar a atividade seguinte" width="100%">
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
| Testes do frontend | 130 testes (Vitest + Testing Library): regras puras, banco, sincronização e telas         |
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
  <img src="docs/images/computador.png" alt="Tela Hoje no computador com o próximo passo, as metas da semana, a rotina de hoje e o painel" width="100%">
</p>

## Funcionalidades

- **Do seu jeito:** cada pessoa escolhe o que acompanhar (treino, inglês, faculdade, CNH ou
  áreas próprias, como leitura ou violão), conta por dias, minutos ou km, define a meta e a
  cor de cada uma.
- **Primeiro acesso guiado:** escolhe as áreas e monta a semana a partir delas (dias e
  horário de cada uma); quem pula começa do zero, sem rotina de exemplo.
- **Hoje:** o próximo passo da rotina conforme a hora, com "Feito!", "Mais tarde" (adia 30
  min) e "Pular hoje"; a frase da semana apontando a meta mais perto de ser batida, sequência
  de dias, metas por área e a "pista" do dia: cada atividade é um passo na cor da área, com
  a linha preenchendo conforme você avança e um marcador de "você está aqui".
- **Corrida e caminhada com GPS:** mapa do trajeto (OpenStreetMap), distância, tempo, ritmo
  atual e médio, calorias estimadas pelo peso, subida e parciais por km. A tela fica acesa
  durante a gravação, e a atividade em andamento sobrevive a recarregar o app. O histórico
  mostra o desenho de cada trajeto, e cada corrida gera uma imagem pronta para stories,
  para baixar ou compartilhar.
- **Lembretes:** notificações antes das atividades da rotina e às 20h quando a sequência está
  em risco (com o app aberto ou instalado rodando em segundo plano).
- **Botão +:** registra treino, tempo numa área, compromisso ou peso numa folha rápida, sem
  trocar de tela.
- **Treino guiado:** o treino de hoje com uma bolinha por série para tocar, descanso
  cronometrado que começa sozinho e histórico agrupado por dia.
- **Agenda:** faixa da semana, rotina editável (adicionar, reordenar e remover atividades por
  dia) e calendário mensal com compromissos e prazos.
- **Estudar:** simulados com as questões oficiais da CNH em tela cheia (rápido, como na prova,
  só com placas ou refazer os erros; filtro por módulo; alternativas embaralhadas; comentário
  oficial de cada resposta; resultado com revisão), plano até a prova (questões por dia,
  assunto em foco e prontidão) e flashcards com revisão espaçada.
- **Progresso:** dias seguidos e recorde, anéis de meta com comparação com a semana passada,
  gráficos dos últimos 7 dias, corrida no mês (comparada com o anterior) e km por semana,
  mapa de consistência de 15 semanas e metas ajustáveis.
- **Mais:** treinos, diário (estudos e áreas próprias, com filtro) e ferramentas recolhíveis:
  Pomodoro, descanso entre séries, prazos da faculdade, peso e medidas e tema escuro (padrão), claro ou do sistema.
- **Excluir sem medo:** a exclusão é imediata, com "Desfazer" no aviso.
- **Seus dados:** sincronização opcional, backup e restauração em JSON e pedido de armazenamento persistente.
- **Modo demonstração:** `?demo` abre o app com seis semanas de uso fictício.

## Stack

| Camada    | Tecnologias                                                                                        |
| --------- | -------------------------------------------------------------------------------------------------- |
| Frontend  | React 19 · TypeScript (strict) · Vite · Dexie (IndexedDB) · Zod · Workbox · Leaflet                |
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
    features/   uma pasta por área: home, quick, schedule, workouts, studies, learn, cnh, progress, more, tools, data, demo
    lib/        datas, metas, backup e formulários (funções puras)
    sync/       sincronização: cliente da API, motor, conta e tela
    styles/     tokens de design e estilos
    service-worker.ts
backend/        API FastAPI (opcional)
scripts/cnh/    extração do Banco Nacional de Questões (PDF → JSON) e download das placas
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

As questões são as do **Banco Nacional de Questões, versão 1.0** (CNH do Brasil · Ministério
dos Transportes · Secretaria Nacional de Trânsito), publicado pelo governo para estudo. Elas
estão no app com o texto e o comentário oficiais; só foram corrigidos resquícios de formatação
do PDF (como `$80~km/h$`). O banco é carregado só ao abrir o simulado e fica no cache offline.

Para gerar de novo a partir do PDF (requer `pdftotext`, do poppler-utils):

```bash
python3 scripts/cnh/fetch_signs.py "Banco Nacional de Questões.pdf"   # placas (devagar, pelo limite do Commons)
python3 scripts/cnh/build_bank.py "Banco Nacional de Questões.pdf"    # questões
```

O script confere a quantidade de questões de cada módulo (Parte 1: 371/171/575/224; Parte 2:
41/34/48/36) e deixa de fora as 6 questões que pedem "a placa acima" de uma placa sem imagem
disponível (R-35 e R-44), ficando 1.494 no app.
As placas são desenhos do padrão do CONTRAN publicados no
[Wikimedia Commons](https://commons.wikimedia.org/) em domínio público ou CC BY-SA 3.0; autor,
licença e arquivo de cada uma estão em
[`frontend/public/assets/placas/CREDITOS.md`](frontend/public/assets/placas/CREDITOS.md).
As placas de serviços e turismo (SAU, TAR, THC, TNA, DEF) não têm arquivo no Commons; nessas
questões o próprio enunciado descreve a placa.

Este é um app de estudo independente, sem vínculo com o DETRAN ou a Senatran.

## Privacidade

O código é público, mas os registros nunca saem do aparelho, a menos que o usuário entre numa
conta de sincronização. O tema não é enviado. O backup
JSON contém dados pessoais.
