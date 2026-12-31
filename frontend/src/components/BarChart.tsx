import { formatDate } from '../lib/dates';

export interface BarDatum {
  date: string;
  value: number;
}

/** Gráfico de barras acessível: a tabela com os valores fica disponível para leitores de tela. */
export function BarChart({
  title,
  data,
  unit,
  format = (n: number) => n.toLocaleString('pt-BR')
}: {
  title: string;
  data: BarDatum[];
  unit: string;
  format?: (value: number) => string;
}) {
  const max = Math.max(1, ...data.map(d => d.value));
  return (
    <figure className="chart">
      <figcaption>{title}</figcaption>
      <div
        className="chart-bars"
        aria-hidden="true"
        style={{ gridTemplateColumns: `repeat(${String(data.length)}, 1fr)` }}
      >
        {data.map(d => (
          <div
            className="chart-col"
            key={d.date}
            title={`${formatDate(d.date)}: ${format(d.value)} ${unit}`}
          >
            <span className="chart-value">{d.value ? format(d.value) : ''}</span>
            <div
              className="chart-bar"
              style={{ height: `${Math.max(4, (d.value / max) * 100)}%` }}
            />
            <span className="chart-label">{d.date.slice(8)}</span>
          </div>
        ))}
      </div>
      {/* O div recorta a tabela: uma tabela ignora width: 1px e criaria rolagem lateral. */}
      <div className="sr-only">
        <table>
          <caption>{title}</caption>
          <tbody>
            {data.map(d => (
              <tr key={d.date}>
                <th scope="row">{formatDate(d.date)}</th>
                <td>
                  {format(d.value)} {unit}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
