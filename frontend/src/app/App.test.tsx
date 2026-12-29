import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { db } from '../db/database';
import { App } from './App';

const go = async (route: string) => {
  await act(async () => {
    location.hash = `#/${route}`;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await Promise.resolve();
  });
};

describe('App', () => {
  it('abre no Início com as metas da semana e a rotina de hoje', async () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Minha Agenda' })).toBeInTheDocument();
    expect(await screen.findByText('Inglês (dias)')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Hoje' })).toBeInTheDocument();
  });

  it('marca uma atividade da rotina e a salva no banco', async () => {
    const user = userEvent.setup();
    render(<App />);
    const [first] = await screen.findAllByRole('checkbox', { name: /—/ });
    if (!first) throw new Error('rotina vazia');
    await user.click(first);
    await waitFor(async () => expect(await db.records.where('id').startsWith('').count()).toBe(1));
    expect(first).toBeChecked();
  });

  it('registra um treino e mostra no histórico', async () => {
    const user = userEvent.setup();
    render(<App />);
    await go('treinos');
    await user.type(await screen.findByLabelText('Repetições por série'), '10, 9, 8');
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
    expect(await screen.findByRole('status')).toHaveTextContent('não podem superar');
    expect(await db.records.count()).toBe(0);
  });

  it('aplica o tema escolhido no documento', async () => {
    const user = userEvent.setup();
    render(<App />);
    await go('ferramentas');
    await user.selectOptions(await screen.findByLabelText(/Tema/), 'dark');
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('dark'));
  });

  it('faz um simulado da CNH e salva o resultado', async () => {
    const user = userEvent.setup();
    render(<App />);
    await go('ferramentas');
    await user.selectOptions(await screen.findByLabelText('Quantidade'), '5');
    for (let i = 0; i < 5; i++) {
      const choices = await screen.findAllByRole('button', { name: /.+/, description: '' });
      const option = choices.find(b => b.classList.contains('quiz-choice'));
      if (!option) throw new Error('sem alternativas');
      await user.click(option);
      await user.click(
        screen.getByRole('button', { name: i === 4 ? 'Concluir simulado' : 'Próxima questão' })
      );
    }
    expect(await screen.findByText(/Simulado concluído/)).toBeInTheDocument();
    const [saved] = await db.records.toArray();
    expect(saved).toMatchObject({ type: 'study', area: 'CNH', questions: 5 });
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
