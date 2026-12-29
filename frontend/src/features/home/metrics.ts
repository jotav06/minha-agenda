import type { AgendaRecord } from '../../db/types';
import { today } from '../../lib/dates';
import { toNumber } from '../../lib/forms';

export function dashboardMetrics(records: AgendaRecord[], now = today()) {
  let workouts = 0;
  let minutes = 0;
  let upcoming = 0;
  let lastWeight: { date: string; weight: number } | undefined;
  for (const r of records) {
    if (r.type === 'workout') workouts++;
    else if (r.type === 'study') minutes += toNumber(r.minutes);
    else if (r.type === 'event' && r.date >= now) upcoming++;
    else if (r.type === 'collegeTask' && !r.done && r.due >= now) upcoming++;
    else if (r.type === 'physical' && (!lastWeight || r.date > lastWeight.date)) lastWeight = r;
  }
  return { workouts, minutes, upcoming, lastWeight: lastWeight?.weight };
}
