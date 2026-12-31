import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { db } from '../db/database';
import { saveRecord } from '../db/repository';
import { App } from './App';

const skipOnboarding = () =>
  db.settings.put({ key: 'onboarding', value: { done: true, date: '2026-12-01' } });

const go = async (route: string) => {
  await act(async () => {
    location.hash = `#/${route}`;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await Promise.resolve();
  });
};

describe('App', () => {
  it('no primeiro acesso a pessoa escolhe as áreas e monta a própria semana', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Ippo' })).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: /Bora!/ }));

    // Uma área pronta, uma sugestão e uma criada do zero.
    await user.click(screen.getByRole('button', { name: /Treinos/ }));
    await user.click(screen.getByRole('button', { name: 'Mais Treinos' }));
    await user.type(screen.getByLabelText('Criar uma área sua'), 'Violão');
    await user.click(screen.getByRole('radio', { name: 'Dias' }));
    await user.click(screen.getByRole('button', { name: /Adicionar/ }));
    await user.click(screen.getByRole('button', { name: /Continuar/ }));

    // Violão (3 dias) vem em segunda, quarta e sexta; troca a sexta pelo sábado, às 19h.
    await user.click(screen.getByRole('button', { name: 'Violão Sexta' }));
    await user.click(screen.getByRole('button', { name: 'Violão Sábado' }));
    await user.type(screen.getByLabelText('Horário de Violão'), '19:00');
    await user.click(screen.getByRole('button', { name: /Criar minha semana/ }));

    expect(await screen.findByRole('heading', { name: 'Sua semana' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Violão: 0 de 3 dias' })).toBeInTheDocument();
    expect((await db.settings.get('areas'))?.value).toEqual([
      expect.objectContaining({ id: 'workouts', goal: 6 }),
      expect.objectContaining({ id: 'violao', name: 'Violão', measure: 'days', goal: 3 })
    ]);
    const routine = (await db.settings.get('routine'))?.value as { id: string; time: string }[][];
    expect(routine[6]).toContainEqual({
      id: 'violao-6',
      time: '19:00–19:30',
      label: 'Violão',
      areaId: 'violao'
    });
    expect(routine[5]?.some(i => i.id === 'violao-5')).toBe(false);
  });

  it('quem pula o primeiro acesso começa sem a rotina de exemplo', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Pular' }));
    expect(await screen.findByText(/ainda não escolheu o que acompanhar/)).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Próximo passo' })).toHaveTextContent(
      'Nada na rotina hoje'
    );
  });

  it('marca uma atividade da rotina e a salva no banco', async () => {
    await skipOnboarding();
    const user = userEvent.setup();
    render(<App />);
    const [first] = await screen.findAllByRole('checkbox', { name: /—/ });
    if (!first) throw new Error('rotina vazia');
    await user.click(first);
    await waitFor(async () => expect(await db.records.where('id').startsWith('').count()).toBe(1));
    expect(first).toBeChecked();
  });

  it('anota o peso pelo botão + sem sair da tela', async () => {
    await skipOnboarding();
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Anotar algo' }));
    const sheet = await screen.findByRole('dialog', { name: 'O que você quer anotar?' });
    await user.click(within(sheet).getByRole('tab', { name: /Peso/ }));
    await user.type(within(sheet).getByLabelText('Peso (kg)'), '72.5');
    await user.click(within(sheet).getByRole('button', { name: /Salvar/ }));

    expect(await screen.findByText('Peso anotado.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await db.records.toArray()).toEqual([
      expect.objectContaining({ type: 'physical', weight: 72.5 })
    ]);
  });

  it('fecha a folha do + com Esc', async () => {
    await skipOnboarding();
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Anotar algo' }));
    await screen.findByRole('dialog');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('registra um treino e mostra no histórico', async () => {
    const user = userEvent.setup();
    render(<App />);
    await go('treinos');
    // Nome digitado: o plano do dia pode estar vazio (a quinta é descanso).
    await user.type(await screen.findByLabelText('Ou outro exercício (opcional)'), 'Agachamento');
    await user.type(screen.getByLabelText('Repetições por série'), '10, 9, 8');
    await user.click(screen.getByRole('button', { name: 'Salvar exercício' }));
    expect(await screen.findByText(/3 séries · 10, 9, 8 repetições/)).toBeInTheDocument();
    expect(await db.records.count()).toBe(1);
  });

  it('não salva estudo com mais acertos que questões', async () => {
    const user = userEvent.setup();
    render(<App />);
    await go('estudos');
    await user.type(await screen.findByLabelText('Assunto'), 'Placas');
    await user.clear(screen.getByLabelText('Questões (CNH)'));
    await user.type(screen.getByLabelText('Questões (CNH)'), '5');
    await user.clear(screen.getByLabelText('Acertos (CNH)'));
    await user.type(screen.getByLabelText('Acertos (CNH)'), '7');
    await user.click(screen.getByRole('button', { name: 'Salvar estudo' }));
    expect(await screen.findByText(/não podem superar/)).toHaveAttribute('role', 'status');
    expect(await db.records.count()).toBe(0);
  });

  it('aplica o tema escolhido no documento', async () => {
    const user = userEvent.setup();
    render(<App />);
    // Endereço antigo da tela de ferramentas: continua levando ao "Mais".
    await go('ferramentas');
    expect(await screen.findByRole('heading', { name: 'Mais' })).toBeInTheDocument();
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('dark'));
    const themes = await screen.findByRole('radiogroup', { name: 'Tema' });
    await user.click(within(themes).getByRole('radio', { name: 'Claro' }));
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('light'));
  });

  it('faz um simulado da CNH com o banco oficial e salva o resultado', async () => {
    const user = userEvent.setup();
    render(<App />);
    await go('estudar');
    await user.click(await screen.findByRole('button', { name: /Rápido/ }, { timeout: 5000 }));
    const runner = await screen.findByRole('dialog', { name: 'Simulado da CNH' });
    for (let i = 0; i < 10; i++) {
      const [option] = runner.querySelectorAll<HTMLButtonElement>('.quiz-choice');
      if (!option) throw new Error('sem alternativas');
      await user.click(option);
      await user.click(
        within(runner).getByRole('button', { name: i === 9 ? 'Ver resultado' : 'Próxima' })
      );
    }
    expect(await screen.findByText(/Resultado salvo/)).toBeInTheDocument();
    const [saved] = await db.records.toArray();
    expect(saved).toMatchObject({ type: 'study', area: 'CNH', questions: 10 });
    expect(
      saved?.type === 'study' && saved.cnhMistakeIds?.every(id => String(id).startsWith('BNQ-'))
    ).toBe(true);
  });
});

describe('Treino guiado', () => {
  it('marca séries do treino de hoje e inicia o descanso', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-28T10:00:00')); // segunda-feira
    try {
      const user = userEvent.setup();
      render(<App />);
      await go('treinos');
      await user.click(
        await screen.findByRole('button', { name: 'Flexão nos pegadores: série 1 de 3' })
      );
      // A tela se atualiza depois da gravação da série 1: espera em vez de buscar na hora.
      await user.click(
        await screen.findByRole('button', { name: 'Flexão nos pegadores: série 2 de 3' })
      );
      expect(await screen.findByRole('timer', { name: 'Descanso' })).toBeInTheDocument();
      await waitFor(async () =>
        expect(await db.records.get('treino:2026-12-28:flexao-nos-pegadores')).toMatchObject({
          sets: 2,
          reps: '6–10'
        })
      );
      // Tocar de novo numa série feita desfaz até ela.
      await user.click(
        await screen.findByRole('button', { name: 'Flexão nos pegadores: série 1 de 3' })
      );
      await waitFor(async () =>
        expect(await db.records.get('treino:2026-12-28:flexao-nos-pegadores')).toBeUndefined()
      );
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('Excluir', () => {
  it('exclui na hora e permite desfazer pelo aviso', async () => {
    await saveRecord({
      id: 'p1',
      type: 'physical',
      date: '2026-12-01',
      weight: 80,
      waist: null
    });
    const user = userEvent.setup();
    render(<App />);
    await go('mais');
    await user.click(await screen.findByRole('button', { name: /Excluir a medida/ }));
    await waitFor(async () => expect(await db.records.count()).toBe(0));
    await user.click(await screen.findByRole('button', { name: 'Desfazer' }));
    await waitFor(async () => expect(await db.records.get('p1')).toMatchObject({ weight: 80 }));
  });
});

describe('Rotina editável', () => {
  it('edita a rotina do dia e mostra a nova atividade', async () => {
    const user = userEvent.setup();
    render(<App />);
    await go('agenda');
    await user.click(await screen.findByRole('button', { name: 'Editar' }));
    await user.click(screen.getByRole('button', { name: '+ Adicionar atividade' }));
    const labels = screen.getAllByLabelText(/^Atividade \d+$/);
    const last = labels.at(-1);
    if (!last) throw new Error('sem linhas');
    await user.type(last, 'Meditar');
    await user.click(screen.getByRole('button', { name: /^Salvar / }));

    expect(await screen.findByRole('checkbox', { name: /Meditar/ })).toBeInTheDocument();
    const saved = await db.settings.get('routine');
    expect(saved?.value).toHaveLength(7);
    expect(screen.queryByText(/rotina de exemplo/)).not.toBeInTheDocument();
  });
});

describe('Sincronização', () => {
  it('entra na conta pela tela Dados e envia os registros', async () => {
    const pushed: unknown[] = [];
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      const json = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body)));
      if (url.endsWith('/api/auth/register'))
        return json({
          access_token: 'tok',
          expires_at: '2099-01-01T00:00:00Z',
          user: { id: 'u1', email: 'eu@example.com' }
        });
      if (init?.method === 'POST') {
        const { changes } = JSON.parse(init.body as string) as {
          changes: { id: string }[];
        };
        pushed.push(...changes);
        return json({
          results: changes.map((c, i) => ({ id: c.id, status: 'saved', revision: 1, seq: i + 1 }))
        });
      }
      return json({ items: [], next_after: 0, has_more: false });
    });
    vi.stubGlobal('fetch', fetchMock);
    await saveRecord({
      id: 'e1',
      type: 'event',
      date: '2026-12-30',
      title: 'Dentista',
      category: 'Pessoal'
    });

    const user = userEvent.setup();
    render(<App />);
    await go('dados');
    await user.type(await screen.findByLabelText('Endereço da API'), 'https://api.example.com');
    await user.type(screen.getByLabelText('E-mail'), 'eu@example.com');
    await user.type(screen.getByLabelText(/^Senha/), 'senha-bem-longa');
    await user.click(screen.getByRole('button', { name: 'Criar conta' }));

    expect(await screen.findByText('eu@example.com')).toBeInTheDocument();
    expect(await screen.findByText('Tudo sincronizado.')).toBeInTheDocument();
    expect(pushed).toEqual([expect.objectContaining({ id: 'e1', base_revision: 0 })]);
    // A contagem de pendências é uma consulta ao banco que atualiza logo depois do aviso.
    expect(await screen.findByText('Nenhuma alteração pendente')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sincronização: Sincronizado' })).toHaveAttribute(
      'href',
      '#/dados'
    );
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.example.com/api/auth/register',
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('mostra a corrida salva no histórico, com parciais e a imagem para compartilhar', async () => {
    await skipOnboarding();
    await saveRecord({
      type: 'run',
      id: 'r1',
      date: '2026-12-29',
      startedAt: '2026-12-29T09:10:00.000Z',
      kind: 'run',
      distance: 5230,
      duration: 1650,
      elapsed: 1700,
      calories: 366,
      route: '_p~iF~ps|U_ulLnnqC_mqNvxq`@',
      splits: [320, 315, 318, 330, 312]
    });
    const user = userEvent.setup();
    render(<App />);
    await go('corrida');
    const item = await screen.findByRole('button', { name: /5,23 km/ });
    expect(item).toHaveTextContent('366 kcal');
    await user.click(item);
    expect(await screen.findByRole('heading', { name: /Corrida de/ })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Parciais por km' })).toHaveTextContent('5\'12"');
    expect(screen.getByRole('button', { name: /Baixar imagem/ })).toBeInTheDocument();
    await go('inicio');
  });

  it('começa a gravar uma corrida e avisa quando falta a permissão de localização', async () => {
    await skipOnboarding();
    const clearWatch = vi.fn();
    const watchPosition = vi.fn((_ok: PositionCallback, fail?: PositionErrorCallback | null) => {
      fail?.({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError);
      return 7;
    });
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { watchPosition, clearWatch }
    });
    const user = userEvent.setup();
    render(<App />);
    await go('corrida');
    await user.click(await screen.findByRole('button', { name: /Correr/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Libere a localização');
    expect(localStorage.getItem('minha-agenda:corrida-em-andamento')).toContain('"kind":"run"');
    await user.click(screen.getByRole('button', { name: /Pausar/ }));
    await user.click(screen.getByRole('button', { name: /Finalizar/ }));
    expect(await screen.findByRole('heading', { name: 'Corrida finalizada' })).toBeInTheDocument();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await user.click(screen.getByRole('button', { name: 'Descartar' }));
    expect(await screen.findByRole('button', { name: /Correr/ })).toBeInTheDocument();
    expect(localStorage.getItem('minha-agenda:corrida-em-andamento')).toBeNull();
    expect(clearWatch).toHaveBeenCalledWith(7);
    Reflect.deleteProperty(navigator, 'geolocation');
    await go('inicio');
  });
});
