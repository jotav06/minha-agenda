import type { ComponentType } from 'react';
import { Icon, type IconName } from '../../components/Icon';
import { PageHeader } from '../../components/ui';
import { hrefFor, iconFor, labelFor, type RouteId } from '../../app/routes';
import { CollegeTasks } from '../tools/CollegeTasks';
import { Physical } from '../tools/Physical';
import { ThemeCard } from '../tools/ThemeCard';
import { ReminderCard } from '../reminders/ReminderCard';
import { Pomodoro, RestTimer } from '../tools/Timers';

const TOOLS: [string, string, IconName, ComponentType][] = [
  ['Lembretes', 'Avisos antes da rotina e da sequência', 'bell', ReminderCard],
  ['Foco (Pomodoro)', 'Blocos de estudo com pausa', 'clock', Pomodoro],
  ['Descanso entre séries', 'Cronômetro rápido', 'dumbbell', RestTimer],
  ['Prazos da faculdade', 'Entregas e provas', 'calendar', CollegeTasks],
  ['Peso e medidas', 'Acompanhe a evolução', 'scale', Physical],
  ['Aparência', 'Tema claro, escuro ou do sistema', 'sparkle', ThemeCard]
];

const LINKS: [RouteId, string][] = [
  ['corrida', 'Corridas e caminhadas com mapa, ritmo e calorias'],
  ['treinos', 'Seu plano da semana e o histórico de séries'],
  ['estudos', 'Histórico de estudos e das suas áreas'],
  ['dados', 'Backup, sincronização e conta']
];

export function MorePage() {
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
    </div>
  );
}
