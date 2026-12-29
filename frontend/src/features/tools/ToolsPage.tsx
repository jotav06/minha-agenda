import { PageHeader } from '../../components/ui';
import { hrefFor } from '../../app/routes';
import { CnhQuiz } from '../cnh/CnhQuiz';
import { CollegeTasks } from './CollegeTasks';
import { Consistency } from './Consistency';
import { Flashcards } from './Flashcards';
import { Physical } from './Physical';
import { ThemeCard } from './ThemeCard';
import { Pomodoro, RestTimer } from './Timers';

export function ToolsPage() {
  return (
    <div className="page">
      <PageHeader
        title="Ferramentas"
        intro="Treino, foco, aprendizado e organização em um só lugar."
      />
      <nav className="quick-actions mobile-only" aria-label="Outras seções">
        <a href={hrefFor('progresso')}>
          <span aria-hidden="true">↗</span>Progresso
        </a>
        <a href={hrefFor('dados')}>
          <span aria-hidden="true">⇅</span>Dados e backup
        </a>
      </nav>
      <div className="grid-2">
        <CnhQuiz />
        <Flashcards />
        <Pomodoro />
        <RestTimer />
        <CollegeTasks />
        <Physical />
        <Consistency />
        <ThemeCard />
      </div>
    </div>
  );
}
