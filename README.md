# Minha Agenda

PWA **offline-first** para organizar treinos, estudos (inglês, CNH, faculdade), metas semanais
e compromissos. Funciona sem internet e guarda os dados no próprio aparelho; uma API opcional
permite sincronizar entre dispositivos.

**App:** https://jotav06.github.io/minha-agenda/ ·
**Demonstração com dados fictícios:** https://jotav06.github.io/minha-agenda/?demo

| Camada    | Stack                                                                                              |
| --------- | -------------------------------------------------------------------------------------------------- |
| Frontend  | React 19 · TypeScript (strict) · Vite · Dexie (IndexedDB) · Zod · Workbox                          |
| Backend   | FastAPI · Pydantic v2 · SQLAlchemy 2.0 · Alembic · PostgreSQL — veja [backend/](backend/README.md) |
| Qualidade | Vitest · Testing Library · ESLint (typescript-eslint strict) · Prettier · pytest · ruff · mypy     |
| Deploy    | GitHub Pages via GitHub Actions · API no Render · banco no Neon                                    |

## Funcionalidades

- **Início:** metas da semana, rotina do dia com checklist e painel configurável.
- **Agenda:** rotina semanal editável (adicionar, reordenar e remover atividades por dia) e
  calendário mensal com compromissos e prazos.
- **Treinos e estudos:** registro com histórico; plano de treino sugerido por dia.
- **Progresso:** gráficos dos últimos 7 dias e metas semanais editáveis.
- **Ferramentas:** simulados da CNH (182 questões autorais, com ilustrações, revisão de erros
  e desempenho por assunto), flashcards com revisão espaçada, Pomodoro, cronômetro de
  descanso, tarefas da faculdade, evolução física e tema claro/escuro.
- **Dados:** backup e restauração em JSON e pedido de armazenamento persistente.
- **Modo demonstração:** `?demo` abre o app com seis semanas de uso fictício.
- **Sincronização opcional:** conta na API FastAPI para usar os mesmos dados em vários
  aparelhos, com envio automático e resolução de conflitos.

## Decisões técnicas

- **Offline-first de verdade.** Todos os dados ficam no IndexedDB; o service worker
  (Workbox, modo `injectManifest`) pré-carrega a build inteira. A API é opcional.
- **Compatibilidade com os dados existentes.** O app abre o mesmo banco `minha-agenda-v2`, na
  mesma versão nativa (Dexie `0.1` = IndexedDB `1`), e lê backups das versões 2 e 3. Um teste
  cria o banco como a versão antiga fazia e confirma a leitura.
- **Atualização controlada pelo usuário.** A versão nova é instalada em segundo plano e só
  assume quando o usuário toca em **Atualizar**, para a página aberta não misturar arquivos de
  versões diferentes. O service worker mantém o nome `service-worker.js` da versão 4.x, então
  quem já tinha o app instalado recebe a nova versão pelo mesmo aviso.
- **Navegação por hash** (`#/treinos`): o GitHub Pages não redireciona rotas de um app de
  página única, e o hash funciona offline e em links diretos.
- **Telas carregadas sob demanda.** Só o Início entra no carregamento inicial; os bancos da
  CNH são baixados ao abrir Ferramentas (e ficam no cache offline).
- **Sincronização sem abrir mão do offline.** O app continua gravando só no IndexedDB. Cada
  item sincronizado guarda a revisão do servidor e um hash do conteúdo; um hash diferente
  significa que o item mudou no aparelho, e um item que sumiu foi excluído. Por isso
  formulários, importação de backup e qualquer outro caminho entram na sincronização sem
  ganchos no banco. O app baixa só o que mudou desde o último cursor (`seq`), envia em lotes
  de até 100 e, se o mesmo item mudou nos dois lados, não sobrescreve nada: mostra o conflito
  com as duas versões para o usuário escolher. A lógica é testada contra um servidor em
  memória com as mesmas regras da API, simulando dois aparelhos.
- **Demonstração isolada.** Com `?demo`, o app usa outro banco (`minha-agenda-demo`),
  preenchido por um gerador determinístico com datas relativas a hoje. A função que grava os
  dados recusa qualquer banco que não seja o de demonstração, e um teste garante isso. O
  gerador é carregado só no modo demo.
- **Lógica fora dos componentes.** Metas, rotina, calendário, simulados, flashcards, backup e
  dados de demonstração são funções puras com testes unitários.

## Estrutura

```
frontend/
  src/
    app/        shell, rotas, aviso de atualização, instalação, tema
    components/ componentes de interface compartilhados
    db/         banco Dexie, tipos dos registros e acesso aos dados
    features/   uma pasta por área: home, schedule, workouts, studies, progress, tools, cnh, data, demo
    lib/        datas, metas, backup e formulários (funções puras)
    sync/       sincronização: cliente da API, motor, conta e tela
    styles/     tokens de design e estilos
    service-worker.ts
backend/        API FastAPI (opcional)
```

## Desenvolvimento

Requer Node 20.19+.

```bash
npm install
npm run dev          # http://localhost:5173/minha-agenda/
npm test             # testes unitários e de componentes
npm run lint && npm run typecheck
npm run build        # gera frontend/dist
```

## Publicação

Cada push na `main` roda os testes e publica `frontend/dist` no GitHub Pages
([workflow](.github/workflows/deploy-pages.yml)). Em **Settings → Pages**, a fonte deve ser
**GitHub Actions**.

A versão exibida no app vem de `frontend/package.json`. Ao publicar, aumente a versão: quem
estiver com o app aberto verá o aviso de atualização.

## Conteúdo da CNH

As questões são **autorais e educativas, não oficiais**. As ilustrações são esquemáticas, não
reproduções das placas oficiais. Confira a legislação vigente e o material do DETRAN. O Banco
Nacional de Questões pode ser importado pelo usuário em JSON; o arquivo não é distribuído aqui.

## Privacidade

O código é público, mas os registros nunca saem do aparelho, a menos que o usuário entre numa
conta de sincronização. O tema e o banco nacional da CNH importado não são enviados. O backup JSON contém dados pessoais.
