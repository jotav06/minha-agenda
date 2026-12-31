import { PageHeader } from '../../components/ui';
import { CnhQuiz } from '../cnh/CnhQuiz';
import { StudyJournal } from '../studies/StudiesPage';
import { CollegeTasks } from '../tools/CollegeTasks';
import { Flashcards } from '../tools/Flashcards';

/** Abas do módulo Estudar: uma por área de estudo, mais os flashcards. */
export function CnhPage() {
  return (
    <div className="page">
      <PageHeader
        title="CNH"
        intro="Simulados com as questões oficiais, plano até a prova e revisão dos erros."
      />
      <CnhQuiz />
      <StudyJournal area="CNH" />
    </div>
  );
}

export function EnglishPage() {
  return (
    <div className="page">
      <PageHeader title="Inglês" intro="Suas sessões de inglês e onde praticar." />
      <StudyJournal area="Inglês" />
    </div>
  );
}

export function CollegePage() {
  return (
    <div className="page">
      <PageHeader title="Faculdade" intro="Prazos, entregas e o tempo de estudo da faculdade." />
      <CollegeTasks />
      <StudyJournal area="Faculdade" />
    </div>
  );
}

export function FlashcardsPage() {
  return (
    <div className="page">
      <PageHeader
        title="Flashcards"
        intro="Revisão espaçada: cada cartão volta quando está quase sendo esquecido."
      />
      <Flashcards />
    </div>
  );
}
