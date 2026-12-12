import { useMemo } from 'react';
import { Sparkline } from './TrendChart.jsx';

const WINDOW = 10;

// Net wins over the last N games, read off the games-over-.500 line (each game moves it ±1).
function recent(trend = []) {
  const line = [0, ...trend];
  const n = Math.min(WINDOW, line.length - 1);
  if (n < 1) return null;
  const net = line.at(-1) - line.at(-1 - n);
  const w = Math.round((n + net) / 2);
  return { n, net, w, l: n - w };
}

// Who's hot and who's cold right now: the teams with the best and worst last 10, with their season lines.
export default function Movers({ conferences, onPick, count = 4 }) {
  const [hot, cold] = useMemo(() => {
    const all = conferences
      .flatMap((c) => c.divisions.flatMap((d) => d.teams.map((t) => ({ ...t, division: d.name, r: recent(t.trend) }))))
      .filter((t) => t.r);
    const byNet = (a, b) => b.r.net - a.r.net || b.trend.at(-1) - a.trend.at(-1);
    const sorted = [...all].sort(byNet);
    return [sorted.slice(0, count), sorted.slice(-count).reverse()];
  }, [conferences, count]);

  if (!hot.length) return null;

  return (
    <section className="movers" aria-labelledby="h-movers">
      <div className="movers-head">
        <h2 id="h-movers">Who’s hot, who’s cold</h2>
        <span className="mono section-sub">Last {WINDOW} games · season line</span>
      </div>
      <div className="movers-grid">
        <Column title="Heating up" tone="up" teams={hot} onPick={onPick} />
        <Column title="Cooling off" tone="down" teams={cold} onPick={onPick} />
      </div>
    </section>
  );
}

function Column({ title, tone, teams, onPick }) {
  return (
    <div className={`card mover-col ${tone}`}>
      <div className={`mono mover-title ${tone}`}>{tone === 'up' ? '▲' : '▼'} {title}</div>
      {teams.map((t, i) => (
        <button
          type="button"
          key={t.abbr}
          className="mover-row"
          style={{ '--i': i }}
          onClick={() => onPick(t.division, t.abbr)}
          aria-label={`${t.city} ${t.name}: ${t.r.w}-${t.r.l} in the last ${t.r.n}. Show division.`}
        >
          <span className="team-cell">
            <span className="swatch" style={{ background: t.color }} aria-hidden="true" />
            <span className="name">{t.name}</span>
          </span>
          <Sparkline values={t.trend} color={t.color} width={88} height={24} />
          <span className={`mono mover-l10 ${tone}`}>{t.r.w}-{t.r.l}</span>
        </button>
      ))}
    </div>
  );
}
