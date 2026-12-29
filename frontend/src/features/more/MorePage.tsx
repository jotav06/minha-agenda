import { Icon } from '../../components/Icon';
import { PageHeader } from '../../components/ui';
import { hrefFor, iconFor, labelFor, type RouteId } from '../../app/routes';
import { CollegeTasks } from '../tools/CollegeTasks';
import { Consistency } from '../tools/Consistency';
import { Physical } from '../tools/Physical';
import { ThemeCard } from '../tools/ThemeCard';
import { Pomodoro, RestTimer } from '../tools/Timers';

const LINKS: [RouteId, string][] = [
  ['treinos', 'Seu plano da semana e o histórico de séries'],
  ['estudos', 'Sessões de inglês, CNH e faculdade'],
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
      <div className="grid-2">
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
