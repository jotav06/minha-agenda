import { formatDate } from '../lib/dates';

export interface BarDatum {
  date: string;
  value: number;
}

/** Gráfico de barras acessível: a tabela com os valores fica disponível para leitores de tela. */
export function BarChart({ title, data, unit }: { title: string; data: BarDatum[]; unit: string }) {
  const max = Math.max(1, ...data.map(d => d.value));
  return (
    <figure className="chart">
      <figcaption>{title}</figcaption>
      <div className="chart-bars" aria-hidden="true">
        {data.map(d => (
          <div
            className="chart-col"
            key={d.date}
            title={`${formatDate(d.date)}: ${d.value} ${unit}`}
          >
            <span className="chart-value">{d.value || ''}</span>
            <div
              className="chart-bar"
              style={{ height: `${Math.max(4, (d.value / max) * 100)}%` }}
            />
            <span className="chart-label">{d.date.slice(8)}</span>
          </div>
        ))}
      </div>
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>
          {data.map(d => (
            <tr key={d.date}>
              <th scope="row">{formatDate(d.date)}</th>
              <td>
                {d.value} {unit}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
