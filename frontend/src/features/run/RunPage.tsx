import { lazy, Suspense, useMemo, useState, type CSSProperties } from 'react';
import { Icon } from '../../components/Icon';
import { Button, Card, Chips, EmptyState, Field, PageHeader } from '../../components/ui';
import { showToast } from '../../components/toast';
import { deleteRecord, newId, saveRecord, useRecords } from '../../db/repository';
import type { Area, RunRecord } from '../../db/types';
import { formatDate, isInWeek, toISODate, weekStart } from '../../lib/dates';
import { areaColors, colorVar, useAreas } from '../../lib/areas';
import {
  caloriesFor,
  currentPace,
  decodePolyline,
  DEFAULT_WEIGHT,
  formatDuration,
  formatKm,
  formatPace,
  isPaused,
  movingMs,
  packRoute,
  paceOf,
  splitsOf,
  type LatLng,
  type RunKind,
  type Track
} from './geo';
import { RouteSketch } from './RouteSketch';
import {
  canShareFiles,
  CARD_COLORS,
  downloadBlob,
  renderRunCard,
  runFileName,
  shareBlob
} from './shareCard';
import { useRunTracker, type GpsStatus } from './useRunTracker';

const RouteMap = lazy(() => import('./RouteMap'));

const KIND_LABEL: Record<RunKind, string> = { run: 'Corrida', walk: 'Caminhada' };

const GPS_TEXT: Record<GpsStatus, string> = {
  off: '',
  searching: 'Procurando o GPS…',
  ok: 'GPS ok',
  weak: 'Sinal de GPS fraco',
  denied: 'Sem permissão de localização',
  unavailable: 'Este aparelho não tem GPS'
};

/** Peso mais recente de "Peso e medidas", para estimar as calorias. */
function useWeight(): { kg: number; known: boolean } {
  const physical = useRecords('physical');
  const latest = (physical ?? [])
    .filter(r => r.weight > 0)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  return latest ? { kg: latest.weight, known: true } : { kg: DEFAULT_WEIGHT, known: false };
}

/** Área sugerida para a corrida: a primeira contada em km ou com nome de corrida. */
const runArea = (areas: Area[]) =>
  areas.find(a => a.measure === 'km') ?? areas.find(a => /corr|caminh|run/i.test(a.name));

function MapBox(props: Parameters<typeof RouteMap>[0]) {
  return (
    <Suspense fallback={<div className="route-map" aria-busy="true" />}>
      <RouteMap {...props} />
    </Suspense>
  );
}

function Stat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="run-stat">
      <small>{label}</small>
      <strong className="num">
        {value}
        {unit && <span> {unit}</span>}
      </strong>
    </div>
  );
}

export function RunPage() {
  const tracker = useRunTracker();
  const [finished, setFinished] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const runs = useRecords('run');

  const { track } = tracker;
  if (track && finished)
    return (
      <SaveRun
        track={track}
        onDone={savedId => {
          tracker.clear();
          setFinished(false);
          setOpenId(savedId);
        }}
        onBack={() => setFinished(false)}
      />
    );
  if (track)
    return (
      <LiveRun
        track={track}
        tracker={tracker}
        onFinish={() => {
          tracker.finish();
          setFinished(true);
        }}
      />
    );

  const open = runs?.find(r => r.id === openId);
  if (open) return <RunDetail run={open} onBack={() => setOpenId(null)} />;

  return <RunHome runs={runs ?? []} onStart={tracker.start} onOpen={setOpenId} />;
}

function RunHome({
  runs,
  onStart,
  onOpen
}: {
  runs: RunRecord[];
  onStart: (kind: RunKind) => void;
  onOpen: (id: string) => void;
}) {
  const week = weekStart();
  const sorted = useMemo(
    () => [...runs].sort((a, b) => b.startedAt.localeCompare(a.startedAt)),
    [runs]
  );
  const thisWeek = runs.filter(r => isInWeek(r.date, week));
  const meters = thisWeek.reduce((n, r) => n + r.distance, 0);
  const seconds = thisWeek.reduce((n, r) => n + r.duration, 0);
  const best = runs.reduce<RunRecord | undefined>(
    (b, r) => (r.distance > (b?.distance ?? 0) ? r : b),
    undefined
  );

  return (
    <div className="page">
      <PageHeader
        title="Corrida"
        intro="Grave corridas e caminhadas com o GPS: trajeto, distância, ritmo e calorias."
      />

      <section className="run-start" aria-label="Começar">
        <button type="button" className="run-start-btn is-run" onClick={() => onStart('run')}>
          <Icon name="run" size={30} />
          <strong>Correr</strong>
          <small>Começar agora</small>
        </button>
        <button type="button" className="run-start-btn" onClick={() => onStart('walk')}>
          <Icon name="walk" size={30} />
          <strong>Caminhar</strong>
          <small>Começar agora</small>
        </button>
      </section>
      <ul className="muted run-tip">
        <li>
          Deixe o app aberto e a tela ligada: com a tela bloqueada, o navegador para de receber o
          GPS, e o trecho sem sinal vira uma linha reta.
        </li>
        <li>
          Sem internet, a gravação funciona; só o mapa de fundo não carrega. O mapa vem do
          OpenStreetMap, que recebe a região exibida, mas não o seu trajeto.
        </li>
      </ul>

      <section className="run-week" aria-label="Sua semana">
        <Stat label="Na semana" value={formatKm(meters)} unit="km" />
        <Stat label="Atividades" value={String(thisWeek.length)} />
        <Stat label="Tempo" value={formatDuration(seconds)} />
        <Stat label="Maior distância" value={best ? formatKm(best.distance) : '0,00'} unit="km" />
      </section>

      <h3 className="section-title">Histórico</h3>
      {sorted.length === 0 ? (
        <EmptyState icon="route">Suas corridas e caminhadas aparecem aqui.</EmptyState>
      ) : (
        <ul className="run-list">
          {sorted.map(run => (
            <li key={run.id}>
              <button type="button" className="run-item" onClick={() => onOpen(run.id)}>
                <RouteSketch points={decodePolyline(run.route)} />
                <span className="run-item-main">
                  <small>
                    {KIND_LABEL[run.kind]} · {formatDate(run.date)}
                  </small>
                  <strong className="num">{formatKm(run.distance)} km</strong>
                  <span className="muted">
                    {formatDuration(run.duration)} ·{' '}
                    {formatPace(paceOf(run.distance, run.duration))}
                    /km · {run.calories} kcal
                  </span>
                </span>
                <Icon name="chevron" size={18} className="menu-chevron" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function LiveRun({
  track,
  tracker,
  onFinish
}: {
  track: Track;
  tracker: ReturnType<typeof useRunTracker>;
  onFinish: () => void;
}) {
  const { kg } = useWeight();
  const paused = isPaused(track);
  const seconds = movingMs(track, tracker.now) / 1000;
  const points = useMemo(() => track.points.map(p => [p.lat, p.lng] as LatLng), [track.points]);

  return (
    <div className="page run-live">
      <div className="run-live-head">
        <p className="eyebrow">
          {KIND_LABEL[track.kind]}
          {paused ? ' · pausada' : ' · gravando'}
        </p>
        <span className={`gps-pill is-${tracker.gps}`} role="status">
          <span className="gps-dot" aria-hidden="true" />
          {GPS_TEXT[tracker.gps]}
        </span>
      </div>
      {tracker.recovered && (
        <p className="run-notice" role="status">
          Recuperamos a atividade que estava em andamento. Retome ou finalize.
        </p>
      )}
      {tracker.gps === 'denied' && (
        <p className="run-notice is-error" role="alert">
          Libere a localização para este site nas configurações do navegador e tente de novo.
        </p>
      )}

      <div className="run-distance">
        <strong className="num">{formatKm(track.distance)}</strong>
        <span>km</span>
      </div>

      <div className="run-stats">
        <Stat label="Tempo" value={formatDuration(seconds)} />
        <Stat
          label="Ritmo agora"
          value={formatPace(paused ? null : currentPace(track))}
          unit="/km"
        />
        <Stat label="Ritmo médio" value={formatPace(paceOf(track.distance, seconds))} unit="/km" />
        <Stat
          label="Calorias"
          value={String(caloriesFor(track.kind, track.distance, kg))}
          unit="kcal"
        />
      </div>

      <div className="run-controls">
        {paused ? (
          <>
            <button type="button" className="run-ctrl is-go" onClick={tracker.resume}>
              <Icon name="play" size={28} />
              <span>Retomar</span>
            </button>
            <button type="button" className="run-ctrl is-stop" onClick={onFinish}>
              <Icon name="stop" size={26} />
              <span>Finalizar</span>
            </button>
          </>
        ) : (
          <button type="button" className="run-ctrl is-pause" onClick={tracker.pause}>
            <Icon name="pause" size={30} />
            <span>Pausar</span>
          </button>
        )}
      </div>
      <MapBox points={points} here={tracker.here} follow label="Mapa com o trajeto até agora" />
    </div>
  );
}

function SaveRun({
  track,
  onDone,
  onBack
}: {
  track: Track;
  /** Recebe o id salvo, ou `null` ao descartar. */
  onDone: (savedId: string | null) => void;
  onBack: () => void;
}) {
  const { kg, known } = useWeight();
  const { areas } = useAreas();
  const [areaId, setAreaId] = useState<string>(() => runArea(areas)?.id ?? '');
  const [note, setNote] = useState('');
  const seconds = Math.round(track.activeMs / 1000);
  const points = useMemo(() => track.points.map(p => [p.lat, p.lng] as LatLng), [track.points]);
  const splits = useMemo(() => splitsOf(track.points), [track.points]);
  const calories = caloriesFor(track.kind, track.distance, kg);
  const end = track.points.at(-1)?.t ?? track.startedAt + track.activeMs;

  async function save() {
    const run: RunRecord = {
      type: 'run',
      id: newId(),
      date: toISODate(new Date(track.startedAt)),
      startedAt: new Date(track.startedAt).toISOString(),
      kind: track.kind,
      distance: Math.round(track.distance),
      duration: seconds,
      elapsed: Math.max(seconds, Math.round((end - track.startedAt) / 1000)),
      calories,
      route: packRoute(track.points),
      splits
    };
    if (track.elevationGain > 0) run.elevationGain = Math.round(track.elevationGain);
    if (areaId) run.areaId = areaId;
    if (note.trim()) run.note = note.trim().slice(0, 280);
    await saveRecord(run);
    showToast(`${KIND_LABEL[track.kind]} salva: ${formatKm(run.distance)} km.`);
    onDone(run.id);
  }

  function discard() {
    if (confirm(`Descartar esta ${KIND_LABEL[track.kind].toLowerCase()}? Não dá para desfazer.`))
      onDone(null);
  }

  const areaOptions = [['', 'Nenhuma'], ...areas.map(a => [a.id, a.name] as const)] as const;

  return (
    <div className="page">
      <PageHeader title={`${KIND_LABEL[track.kind]} finalizada`} intro="Confira e salve." />
      <MapBox points={points} label="Mapa com o trajeto completo" />
      <div className="run-stats is-summary">
        <Stat label="Distância" value={formatKm(track.distance)} unit="km" />
        <Stat label="Tempo" value={formatDuration(seconds)} />
        <Stat label="Ritmo médio" value={formatPace(paceOf(track.distance, seconds))} unit="/km" />
        <Stat label="Calorias" value={String(calories)} unit="kcal" />
      </div>
      {!known && (
        <p className="muted run-tip">
          Calorias estimadas com {DEFAULT_WEIGHT} kg. Registre seu peso em Mais → Peso e medidas
          para uma estimativa melhor.
        </p>
      )}
      {track.distance < 50 && (
        <p className="run-notice" role="status">
          Quase nada foi gravado. Se o GPS não pegou, você pode descartar.
        </p>
      )}
      <Card>
        {areas.length > 0 && (
          <div className="field">
            <span className="field-label">Conta para a área</span>
            <Chips
              label="Conta para a área"
              options={areaOptions}
              value={areaId}
              onChange={setAreaId}
            />
          </div>
        )}
        <Field label="Como foi? (opcional)">
          <input value={note} maxLength={280} onChange={e => setNote(e.target.value)} />
        </Field>
        <div className="run-actions">
          <Button onClick={() => void save()}>
            <Icon name="check" size={18} /> Salvar
          </Button>
          <Button variant="secondary" onClick={onBack}>
            Voltar
          </Button>
          <Button variant="ghost" onClick={discard}>
            Descartar
          </Button>
        </div>
      </Card>
    </div>
  );
}

function RunDetail({ run, onBack }: { run: RunRecord; onBack: () => void }) {
  const { areas } = useAreas();
  const area = areas.find(a => a.id === run.areaId);
  const color = run.areaId ? areaColors(areas).get(run.areaId) : undefined;
  const points = useMemo(() => decodePolyline(run.route), [run.route]);
  const slowest = Math.max(...run.splits, 1);
  const fastest = Math.min(...run.splits);
  const started = new Date(run.startedAt);

  async function remove() {
    await deleteRecord(run.id);
    onBack();
    showToast(`${KIND_LABEL[run.kind]} excluída.`, {
      label: 'Desfazer',
      run: () => void saveRecord(run)
    });
  }

  return (
    <div className="page">
      <button type="button" className="back-link" onClick={onBack}>
        <Icon name="chevron" size={18} className="flip" /> Corridas
      </button>
      <PageHeader
        title={`${KIND_LABEL[run.kind]} de ${formatDate(run.date)}`}
        intro={`Começou às ${started.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}${
          area ? ` · conta para ${area.name}` : ''
        }`}
      />
      <MapBox points={points} label={`Mapa do trajeto de ${formatKm(run.distance)} km`} />
      <div className="run-stats is-summary">
        <Stat label="Distância" value={formatKm(run.distance)} unit="km" />
        <Stat label="Tempo" value={formatDuration(run.duration)} />
        <Stat
          label="Ritmo médio"
          value={formatPace(paceOf(run.distance, run.duration))}
          unit="/km"
        />
        <Stat label="Calorias" value={String(run.calories)} unit="kcal" />
        {run.elevationGain !== undefined && (
          <Stat label="Subida" value={String(run.elevationGain)} unit="m" />
        )}
        {run.elapsed > run.duration + 30 && (
          <Stat label="Tempo total" value={formatDuration(run.elapsed)} />
        )}
      </div>
      {run.note && <p className="run-note">“{run.note}”</p>}

      {run.splits.length > 0 && (
        <Card title="Parciais por km">
          <ol
            className="splits"
            style={color ? ({ '--split-color': colorVar(color) } as CSSProperties) : undefined}
          >
            {run.splits.map((s, i) => (
              <li key={i} className={s === fastest && run.splits.length > 1 ? 'is-best' : ''}>
                <span className="num">km {i + 1}</span>
                <span className="split-bar">
                  <span style={{ width: `${String(Math.round((s / slowest) * 100))}%` }} />
                </span>
                <strong className="num">{formatPace(s)}</strong>
              </li>
            ))}
          </ol>
        </Card>
      )}

      <ShareRun run={run} color={color ? CARD_COLORS[color] : undefined} />

      <Button variant="danger" onClick={() => void remove()}>
        <Icon name="trash" size={18} /> Excluir
      </Button>
    </div>
  );
}

/** Prévia da imagem da corrida, com botões de baixar e (no celular) compartilhar. */
function ShareRun({ run, color }: { run: RunRecord; color?: string }) {
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const share = canShareFiles();

  async function make(action: 'download' | 'share' | 'preview') {
    setBusy(true);
    try {
      const blob = await renderRunCard(run, color);
      const name = runFileName(run);
      if (action === 'download') downloadBlob(blob, name);
      else if (action === 'share')
        await shareBlob(blob, name, `${formatKm(run.distance)} km com o Ippo`).catch(
          () => undefined
        );
      setPreview(old => {
        if (old) URL.revokeObjectURL(old);
        return URL.createObjectURL(blob);
      });
    } catch {
      showToast('Não deu para gerar a imagem neste navegador.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Imagem para compartilhar">
      {preview ? (
        <img className="share-preview" src={preview} alt="Prévia da imagem da corrida" />
      ) : (
        <p className="muted">
          Seu percurso no mapa, com distância, ritmo, tempo e calorias, numa imagem pronta para
          stories e posts. Sem internet, a imagem sai com o trajeto desenhado, sem o mapa.
        </p>
      )}
      <div className="run-actions">
        <Button onClick={() => void make('download')} disabled={busy}>
          <Icon name="download" size={18} /> Baixar imagem
        </Button>
        {share && (
          <Button variant="secondary" onClick={() => void make('share')} disabled={busy}>
            Compartilhar
          </Button>
        )}
        {!preview && (
          <Button variant="ghost" onClick={() => void make('preview')} disabled={busy}>
            Ver prévia
          </Button>
        )}
      </div>
    </Card>
  );
}
