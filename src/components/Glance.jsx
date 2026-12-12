import { useMemo } from 'react';
import { HEAT, record } from '../format.js';
import Heat from './Heat.jsx';
import { TrendChart } from './TrendChart.jsx';

// Summary: division standings (2-up on phones) or power rankings. Tapping a division card,
// or a team in the power list, calls onPick(divisionName, teamAbbr?).
export default function Glance({ conferences, view, setView, selected, onPick, trends = false }) {
  const divisions = useMemo(() => conferences.flatMap((c) => c.divisions), [conferences]);
  // One scale for every division chart, so a strong division sits visibly higher than a weak one.
  const range = useMemo(() => {
    const all = divisions.flatMap((d) => d.teams.flatMap((t) => t.trend || [])).concat(0);
    return { lo: Math.min(...all), hi: Math.max(...all) };
  }, [divisions]);
  const power = useMemo(() => {
    const all = divisions.flatMap((d) => d.teams.map((t) => ({ ...t, division: d.name })));
    all.sort((a, b) => a.rank - b.rank);
    return [all.slice(0, 16), all.slice(16)];
  }, [divisions]);

  return (
    <section className="glance" aria-labelledby="h-glance">
      <div className="glance-head">
        <h2 id="h-glance">At a glance</h2>
        <div className="segmented" role="group" aria-label="Sort teams">
          {trends && (
            <button type="button" aria-pressed={view === 'trends'} onClick={() => setView('trends')}>
              Trends
            </button>
          )}
          <button type="button" aria-pressed={view === 'standings'} onClick={() => setView('standings')}>
            Standings
          </button>
          <button type="button" aria-pressed={view === 'power'} onClick={() => setView('power')}>
            {trends ? 'Power' : 'Power rankings'}
          </button>
        </div>
      </div>

      {view === 'power' ? null : (
        <div className="conf-blocks">
          {conferences.map((c, ci) => (
            <div className="conf-block" key={c.abbr} aria-label={c.name} role="group">
              <div className="conf-label">
                <span className="conf-abbr">{c.abbr}</span>
                <span className="mono conf-full">{c.name}</span>
              </div>
              <div
                className={`mini-grid conf-grid${view === 'trends' ? ' trend-grid' : ''}${c.divisions.length % 2 ? ' odd' : ''}`}
                style={{ '--cols': c.divisions.length }}
              >
                {c.divisions.map((d, di) => {
                  const i = conferences.slice(0, ci).reduce((n, x) => n + x.divisions.length, 0) + di;
                  const short = shortName(d.name, c.abbr);
                  return view === 'trends' && trends ? (
                    <button
                      type="button"
                      style={{ '--i': i }}
                      className={`card mini trend-card${selected === d.name ? ' selected' : ''}`}
                      key={d.name}
                      aria-pressed={selected === d.name}
                      aria-label={`${d.name}: show teams`}
                      onClick={() => onPick(d.name)}
                    >
                      <span className="mono label">{short}</span>
                      <TrendChart teams={d.teams} range={range} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      style={{ '--i': i }}
                      className={`card mini${selected === d.name ? ' selected' : ''}`}
                      key={d.name}
                      aria-pressed={selected === d.name}
                      aria-label={`${d.name}: show teams`}
                      onClick={() => onPick(d.name)}
                    >
                      <span className="mono label">{short}</span>
                      {d.teams.map((t) => (
                        <span className="mini-row" key={t.abbr}>
                          <span className="team-cell">
                            <span className="swatch" style={{ background: t.color }} aria-hidden="true" />
                            <span className="abbr">{t.abbr}</span>
                          </span>
                          <span className="mono">{record(t)}</span>
                          <span className="mono dim">#{t.rank}</span>
                          <Heat label={t.heat} />
                        </span>
                      ))}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
      {view === 'power' && (
        <div className="power-grid">
          {power.map((col, i) => (
            <div className="card power" key={i} style={{ '--i': i }}>
              {col.map((t) => (
                <button type="button" className="power-row" key={t.abbr} onClick={() => onPick(t.division, t.abbr)}>
                  <span className="mono dim">{t.rank}</span>
                  <span className="team-cell">
                    <span className="swatch" style={{ background: t.color }} aria-hidden="true" />
                    <span className="name">{t.name}</span>
                    <span className="abbr">{t.abbr}</span>
                  </span>
                  <span className="mono">{record(t)}</span>
                  <span className="mono dim small division-cell">{t.division}</span>
                  <Heat label={t.heat} />
                </button>
              ))}
            </div>
          ))}
        </div>
      )}

      <div className="mono legend">
        {Object.entries(HEAT).map(([label, h]) => (
          <span key={label}>
            <span className={`heat ${h.tone}`}>{h.glyph}</span> {label}
          </span>
        ))}
        <span>{view === 'trends' ? 'Lines: games over .500 after each game, same scale in every division' : '# = power rank'}</span>
      </div>
    </section>
  );
}

// "East Atlantic" -> "Atlantic", "AFC North" -> "North": the conference heading already says which.
function shortName(name, conf) {
  return name.startsWith(`${conf} `) ? name.slice(conf.length + 1) : name;
}
