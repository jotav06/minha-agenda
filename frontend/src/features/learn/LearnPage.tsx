import { PageHeader } from '../../components/ui';
import { CnhQuiz } from '../cnh/CnhQuiz';
import { Flashcards } from '../tools/Flashcards';

/** Estudar: simulados da CNH e revisão com flashcards. */
export function LearnPage() {
  return (
    <div className="page">
      <PageHeader
        title="Estudar"
        intro="Simulados com as questões oficiais da CNH e revisão espaçada com flashcards."
      />
      <div className="grid-2">
        <CnhQuiz />
        <Flashcards />
      </div>
    </div>
  );
}
