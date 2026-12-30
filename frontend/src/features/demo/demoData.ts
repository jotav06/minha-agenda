import type {
  AgendaRecord,
  CollegeTaskRecord,
  EventRecord,
  FlashcardRecord,
  ISODate,
  SettingRow,
  RunRecord,
  StudyRecord
} from '../../db/types';
import { addDays, lastDays, parseISODate, weekStart } from '../../lib/dates';
import { DEFAULT_ROUTINE, taskKey } from '../schedule/routine';
import { planFor } from '../workouts/plans';
import { addFix, caloriesFor, packRoute, splitsOf, startTrack, type RunKind } from '../run/geo';

/** Igual a `SIMULATION_PREFIX` da CNH, sem carregar os bancos de questões (há um teste). */
export const DEMO_SIMULATION_PREFIX = 'Simulado CNH — ';

/** Módulos do Banco Nacional de Questões e quantas questões de cada entram num simulado. */
const CNH_MODULES: [string, number][] = [
  ['Placas, Cores e Caminhos', 8],
  ['Escolhas e Consequências', 6],
  ['Na Direção da Segurança', 10],
  ['Cuidar, Agir e Preservar', 6]
];

const ENGLISH_TOPICS = ['Vocabulário', 'Listening', 'Gramática', 'Speaking', 'Revisão'];
const COLLEGE_TOPICS = ['Estruturas de dados', 'Banco de dados', 'Engenharia de software'];
const CNH_THEORY = ['Teoria: sinalização', 'Teoria: direção defensiva', 'Teoria: legislação'];

/** Gerador pseudoaleatório com semente (mulberry32): os mesmos dados a cada execução. */
function random(seed: number) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    chance: (p: number) => next() < p,
    int: (min: number, max: number) => min + Math.floor(next() * (max - min + 1))
  };
}

/**
 * Corrida fictícia: voltas numa elipse com um leve zigue-zague, como um GPS de verdade.
 * Passa pelo mesmo cálculo do app, então distância, parciais e trajeto batem entre si.
 */
function demoRun(date: ISODate, kind: RunKind, km: number, pace: number, seed: number): RunRecord {
  const rng = random(seed);
  const [lat0, lng0] = [-23.5874, -46.6576];
  const scale = (km * 1000) / 3700; // elipse de ~3,7 km de perímetro
  const rx = 700 * scale;
  const ry = 450 * scale;
  const speed = 1000 / pace;
  const every = 4;
  const start = parseISODate(date).getTime() + (6 * 60 + rng.int(0, 50)) * 60_000;
  let track = startTrack(kind, start);
  // Avança pela elipse em passos de distância (quase) iguais, com o ritmo variando pouco.
  let angle = 0;
  let t = start;
  while (angle < Math.PI * 2) {
    const wobble = Math.sin(angle * 40) * 3 + rng.int(-2, 2);
    const east = Math.cos(angle) * (rx + wobble);
    const north = Math.sin(angle) * (ry + wobble);
    track = addFix(track, {
      lat: lat0 + north / 111_195,
      lng: lng0 + east / (111_195 * Math.cos((lat0 * Math.PI) / 180)),
      t,
      accuracy: 6
    });
    const step = speed * every * (1 + rng.int(-4, 4) / 100);
    angle += step / Math.hypot(rx * Math.sin(angle), ry * Math.cos(angle));
    t += every * 1000;
  }
  const duration = Math.round((t - start) / 1000);
  return {
    id: `demo-corrida-${date}`,
    type: 'run',
    date,
    startedAt: new Date(start).toISOString(),
    kind,
    distance: Math.round(track.distance),
    duration,
    elapsed: duration + rng.int(0, 90),
    calories: caloriesFor(kind, track.distance, 78),
    route: packRoute(track.points),
    splits: splitsOf(track.points),
    areaId: 'corrida'
  };
}

const pick = <T>(items: readonly T[], index: number): T => items[index % items.length] as T;

export interface DemoData {
  records: AgendaRecord[];
  settings: SettingRow[];
}

/**
 * Seis semanas de uso fictício até `now`, mais compromissos e prazos nos próximos dias.
 * As datas são relativas a `now`, então os gráficos e metas sempre têm o que mostrar.
 */
export function buildDemoData(now: ISODate, seed = 2026): DemoData {
  const rng = random(seed);
  const records: AgendaRecord[] = [];
  const days = lastDays(42, now);
  const week = weekStart(parseISODate(now));

  days.forEach((date, index) => {
    const weekday = parseISODate(date).getDay();
    // Na semana atual, tudo acontece: as metas da semana sempre têm progresso.
    const often = (p: number) => date >= week || rng.chance(p);

    // Treinos: o plano do dia, menos aquecimento e descanso.
    const exercises = planFor(weekday)
      .map(([exercise]) => exercise)
      .filter(e => e !== 'Aquecimento' && !e.startsWith('Descanso'))
      .slice(0, 3);
    if (exercises.length > 0 && often(0.8)) {
      exercises.forEach((exercise, i) => {
        const reps = rng.int(8, 12);
        records.push({
          id: `demo-treino-${date}-${String(i)}`,
          type: 'workout',
          date,
          kind: String(weekday),
          exercise,
          sets: 3,
          reps: `${String(reps)}, ${String(reps - 1)}, ${String(reps - 2)}`,
          load: exercise.includes('elástico') ? 'Elástico médio' : '',
          notes: ''
        });
      });
    }

    const study = (
      area: StudyRecord['area'],
      topic: string,
      minutes: number,
      extra: Partial<StudyRecord> = {}
    ) => {
      records.push({
        id: `demo-estudo-${date}-${area}`,
        type: 'study',
        date,
        area,
        topic,
        minutes,
        questions: 0,
        correct: 0,
        notes: '',
        ...extra
      });
    };

    if (weekday >= 1 && weekday <= 5 && often(0.8)) {
      study('Inglês', pick(ENGLISH_TOPICS, weekday - 1), rng.int(20, 30));
    }
    if ([1, 3, 5].includes(weekday) && often(0.75)) {
      study('Faculdade', pick(COLLEGE_TOPICS, index), rng.int(45, 75));
    }
    if (weekday === 2 && often(0.8)) {
      study('CNH', pick(CNH_THEORY, index), rng.int(30, 45));
    }
    if (weekday === 6 && often(0.9)) {
      // Simulados de 30 questões, com acertos melhorando ao longo das semanas.
      const breakdown: Record<string, { questions: number; correct: number }> = {};
      let correct = 0;
      const progress = index / days.length;
      for (const [category, questions] of CNH_MODULES) {
        const hits = Math.min(
          questions,
          Math.round(questions * (0.5 + progress * 0.3)) + rng.int(0, 1)
        );
        breakdown[category] = { questions, correct: hits };
        correct += hits;
      }
      study('CNH', DEMO_SIMULATION_PREFIX + 'Geral', 30, {
        questions: 30,
        correct,
        notes: 'Banco Nacional de Questões — v1.0 (Senatran)',
        cnhBreakdown: breakdown
      });
    }

    // Pesagem semanal, com tendência leve de queda.
    if (index % 7 === 0) {
      const week = index / 7;
      records.push({
        id: `demo-medida-${date}`,
        type: 'physical',
        date,
        weight: Math.round((79.4 - week * 0.35 + rng.int(-2, 2) / 10) * 10) / 10,
        waist: 89 - Math.floor(week / 2),
        note: ''
      });
    }
  });

  // Rotina marcada na semana atual: quase tudo nos dias passados, o primeiro item hoje.
  for (let date = week; date <= now; date = addDays(date, 1)) {
    const weekday = parseISODate(date).getDay();
    const items = DEFAULT_ROUTINE[weekday] ?? [];
    items.forEach((item, i) => {
      const checked = date === now ? i === 0 : rng.chance(0.8);
      if (!checked) return;
      records.push({
        id: taskKey(week, weekday, item.id),
        type: 'task',
        date,
        day: weekday,
        time: item.time,
        label: item.label
      });
    });
  }

  const events: [number, string, EventRecord['category']][] = [
    [-6, 'Entrega do trabalho em grupo', 'Faculdade'],
    [2, 'Reunião de planejamento', 'Trabalho'],
    [5, 'Consulta no dentista', 'Pessoal'],
    [12, 'Prova de banco de dados', 'Faculdade'],
    [18, 'Aniversário da Bia', 'Pessoal']
  ];
  events.forEach(([offset, title, category], i) => {
    records.push({
      id: `demo-evento-${String(i)}`,
      type: 'event',
      date: addDays(now, offset),
      title,
      category
    });
  });

  const tasks: [number, string, string, boolean][] = [
    [-4, 'Resumo do capítulo 4', 'Banco de dados', true],
    [1, 'Leitura do capítulo 5', 'Banco de dados', false],
    [3, 'Lista de exercícios 3', 'Estruturas de dados', false],
    [9, 'Relatório do projeto', 'Engenharia de software', false]
  ];
  tasks.forEach(([offset, title, subject, done], i) => {
    const task: CollegeTaskRecord = {
      id: `demo-prazo-${String(i)}`,
      type: 'collegeTask',
      title,
      subject,
      due: addDays(now, offset),
      done
    };
    records.push(task);
  });

  const cards: [string, string, number][] = [
    ['to look forward to', 'aguardar ansiosamente', 0],
    ['to figure out', 'descobrir, entender', 0],
    ['although', 'embora', -1],
    ['to come up with', 'ter (uma ideia), propor', 2],
    ['meanwhile', 'enquanto isso', 4],
    ['to get used to', 'acostumar-se com', 6]
  ];
  cards.forEach(([front, back, offset], i) => {
    const card: FlashcardRecord = {
      id: `demo-cartao-${String(i)}`,
      type: 'flashcard',
      front,
      back,
      due: addDays(now, offset),
      interval: Math.max(0, offset)
    };
    records.push(card);
  });

  // Uma área criada pela pessoa, além das prontas: mostra que o app não é só treino e estudo.
  days.forEach((date, index) => {
    if (index % 2 === 1 && date !== now)
      records.push({
        id: `demo-leitura-${date}`,
        type: 'log',
        date,
        areaId: 'leitura',
        minutes: 20 + ((index * 7) % 4) * 5,
        note: pick(['O hobbit', 'Hábitos atômicos', 'Dom Casmurro'], Math.floor(index / 14))
      });
  });

  // Corridas às terças, quintas e sábados, ficando mais rápidas ao longo das semanas.
  days.forEach((date, index) => {
    const weekday = parseISODate(date).getDay();
    if (date === now || ![2, 4, 6].includes(weekday)) return;
    const walk = weekday === 4 && index % 2 === 0;
    const km = walk ? 3 : 4 + (index % 3) + (weekday === 6 ? 2 : 0);
    const pace = walk ? 610 : Math.round(360 - index * 0.9);
    records.push(demoRun(date, walk ? 'walk' : 'run', km, pace, seed + index));
  });

  // A rotina de exemplo ligada às áreas (a pista do dia fica colorida), com as corridas.
  const areaOf = (label: string) =>
    /^Treino/.test(label)
      ? 'workouts'
      : label === 'Inglês'
        ? 'english'
        : label.startsWith('Faculdade')
          ? 'college'
          : label.startsWith('CNH')
            ? 'cnh'
            : label.startsWith('Leitura')
              ? 'leitura'
              : undefined;
  const routine = DEFAULT_ROUTINE.map((items, day) => {
    const linked = items.map(i => {
      const areaId = areaOf(i.label);
      return areaId ? { ...i, areaId } : { ...i };
    });
    if ([2, 4, 6].includes(day))
      linked.unshift({
        id: `demo-corrida-${String(day)}`,
        time: '06:00–06:40',
        label: 'Corrida no parque',
        areaId: 'corrida'
      });
    return linked;
  });

  const goals = { workouts: 5, english: 5, college: 180, cnh: 90 };
  return {
    records,
    settings: [
      { key: 'goals', value: goals },
      {
        key: 'areas',
        value: [
          {
            id: 'workouts',
            name: 'Treinos',
            icon: 'dumbbell',
            measure: 'days',
            goal: 5,
            color: 'lime'
          },
          { id: 'corrida', name: 'Corrida', icon: 'run', measure: 'km', goal: 15, color: 'orange' },
          { id: 'english', name: 'Inglês', icon: 'book', measure: 'days', goal: 5, color: 'sky' },
          {
            id: 'college',
            name: 'Faculdade',
            icon: 'cards',
            measure: 'minutes',
            goal: 180,
            color: 'violet'
          },
          { id: 'cnh', name: 'CNH', icon: 'car', measure: 'minutes', goal: 90, color: 'amber' },
          {
            id: 'leitura',
            name: 'Leitura',
            icon: 'leaf',
            measure: 'minutes',
            goal: 120,
            color: 'teal'
          }
        ]
      },
      { key: 'cnhPlan', value: { examDate: addDays(now, 24) } },
      { key: 'routine', value: routine }
    ]
  };
}
