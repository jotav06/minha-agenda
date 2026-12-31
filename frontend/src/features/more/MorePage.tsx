import type { ComponentType } from 'react';
import { Icon, type IconName } from '../../components/Icon';
import { PageHeader } from '../../components/ui';
import { hrefFor, iconFor, labelFor, MODULES, type RouteId } from '../../app/routes';
import { useModules } from '../../app/modules';
import { Logo } from '../../components/Logo';
import { APP_NAME, AUTHOR } from '../../app/brand';
import { Physical } from '../tools/Physical';
import { ThemeCard } from '../tools/ThemeCard';
import { ReminderCard } from '../reminders/ReminderCard';
import { CalendarExport } from '../reminders/CalendarExport';
import { Pomodoro, RestTimer } from '../tools/Timers';

const TOOLS: [string, string, IconName, ComponentType][] = [
  ['No seu calendário', 'A rotina com alarme do próprio celular', 'calendar', CalendarExport],
  ['Lembretes do app', 'Avisos antes da rotina e da sequência', 'bell', ReminderCard],
  ['Foco (Pomodoro)', 'Blocos de estudo com pausa', 'clock', Pomodoro],
  ['Descanso entre séries', 'Cronômetro rápido', 'dumbbell', RestTimer],
  ['Peso e medidas', 'Acompanhe a evolução', 'scale', Physical],
  ['Aparência', 'Tema claro, escuro ou do sistema', 'sparkle', ThemeCard]
];

const LINKS: [RouteId, string][] = [
  ['estudos', 'Histórico de estudos e das suas áreas'],
  ['dados', 'Backup, sincronização e conta']
];

const HIDDEN_HINT: Partial<Record<RouteId, string>> = {
  treinos: 'Plano da semana, treino guiado e histórico',
  corrida: 'Corridas e caminhadas com GPS e mapa',
  cnh: 'Simulados com as questões oficiais',
  ingles: 'Sessões de inglês e onde praticar',
  faculdade: 'Prazos e tempo de estudo',
  flashcards: 'Revisão espaçada'
};

export function MorePage() {
  const { tabs } = useModules();
  const hidden = Object.values(MODULES)
    .flat()
    // O diário já tem link fixo logo acima.
    .filter(t => !tabs.has(t) && t !== 'estudos');
  return (
    <div className="page">
      <PageHeader
        title="Mais"
        intro="Tudo o que não cabe na barra: histórico, ferramentas e ajustes."
      />
      <nav className="menu-list" aria-label="Outras telas">
        {LINKS.map(([id, description]) => (
          <a key={id} href={hrefFor(id)}>
            <span className="quick-icon">
              <Icon name={iconFor(id)} />
            </span>
            <span className="menu-text">
              <strong>{labelFor(id)}</strong>
              <small>{description}</small>
            </span>
            <Icon name="chevron" size={18} className="menu-chevron" />
          </a>
        ))}
      </nav>
      {hidden.length > 0 && (
        <>
          <h3 className="section-title">Outras telas</h3>
          <p className="muted">
            Ficam fora da barra porque nenhuma das suas áreas usa essas telas. Para colocá-las na
            barra, adicione a área em Progresso → Suas áreas.
          </p>
          <nav className="menu-list" aria-label="Telas fora da barra">
            {hidden.map(id => (
              <a key={id} href={hrefFor(id)}>
                <span className="quick-icon">
                  <Icon name={iconFor(id)} />
                </span>
                <span className="menu-text">
                  <strong>{labelFor(id)}</strong>
                  <small>{HIDDEN_HINT[id]}</small>
                </span>
                <Icon name="chevron" size={18} className="menu-chevron" />
              </a>
            ))}
          </nav>
        </>
      )}
      <h3 className="section-title">Ferramentas</h3>
      <div className="tool-list">
        {TOOLS.map(([title, description, icon, Tool]) => (
          <details key={title} className="tool-row">
            <summary>
              <span className="quick-icon">
                <Icon name={icon} />
              </span>
              <span className="menu-text">
                <strong>{title}</strong>
                <small>{description}</small>
              </span>
              <Icon name="chevron" size={18} className="menu-chevron" />
            </summary>
            <div className="tool-body">
              <Tool />
            </div>
          </details>
        ))}
      </div>
      <section className="about-card" aria-label="Sobre">
        <Logo size={48} />
        <div>
          <strong>
            {APP_NAME} <span className="muted">v{__APP_VERSION__}</span>
          </strong>
          <p>Um passo de cada vez. Criado por {AUTHOR}.</p>
        </div>
      </section>
    </div>
  );
}
