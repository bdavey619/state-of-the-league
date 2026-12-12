import { useEffect, useMemo, useRef, useState } from 'react';
import Glance from './components/Glance.jsx';
import Conference from './components/Conference.jsx';
import DivisionDetail from './components/DivisionDetail.jsx';
import Digest from './components/Digest.jsx';
import MustWatch from './components/MustWatch.jsx';
import Players from './components/Players.jsx';
import Movers from './components/Movers.jsx';
import Spotlight, { pickSpotlight } from './components/Spotlight.jsx';
import { divisionId, updatedLabel } from './format.js';

const LEAGUES = ['nfl', 'nba'];

function leagueFromHash() {
  const h = window.location.hash.replace('#', '').toLowerCase();
  return LEAGUES.includes(h) ? h : null;
}

export default function App() {
  const [league, setLeague] = useState(() => leagueFromHash() || store.get('league') || 'nfl');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [view, setView] = useState('standings');
  const [division, setDivision] = useState(() => store.get(`${league}:division`));
  const [openTeam, setOpenTeam] = useState(null);
  const panelRef = useRef(null);

  // #nfl / #nba in the address picks the league, so each one can be bookmarked.
  useEffect(() => {
    const onHash = () => {
      const l = leagueFromHash();
      if (l) setLeague(l);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    store.set('league', league);
    setData(null);
    setError(null);
    setOpenTeam(null);
    setDivision(store.get(`${league}:division`));
    // Trend lines lead on the NBA page; the NFL has no Trends view.
    setView((v) => (league === 'nba' ? (v === 'power' ? v : 'trends') : v === 'trends' ? 'standings' : v));
    let cancelled = false;
    fetch(`${import.meta.env.BASE_URL}data/${league}.json`, { cache: 'no-cache' })
      .then((r) => {
        if (r.status === 404) throw new Error('not-yet');
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(e.message));
    return () => { cancelled = true; };
  }, [league]);

  const divisions = useMemo(() => (data ? data.conferences.flatMap((c) => c.divisions) : []), [data]);
  const selectedDivision = divisions.find((d) => d.name === division) || null;
  const spotlight = useMemo(() => (data ? pickSpotlight(data.mustWatch) : null), [data]);
  const colors = useMemo(() => Object.fromEntries(divisions.flatMap((d) => d.teams.map((t) => [t.abbr, t.color]))), [divisions]);

  function pick(name, abbr = null) {
    setDivision(name);
    setOpenTeam(abbr);
    store.set(`${league}:division`, name);
    const wide = window.matchMedia('(min-width: 761px)').matches;
    const target = wide ? document.getElementById(divisionId(name)) : panelRef.current;
    requestAnimationFrame(() => target?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  const name = league.toUpperCase();
  const badge = data ? data.badge || (data.week ? `WK ${data.week}` : '') : '';
  const kicker = data ? data.kicker || `Week ${data.week} · ${data.throughLabel}` : '';

  return (
    <div className="page">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-name">State of the League</span>
            {badge && <span className="mono brand-week">{badge}</span>}
          </div>
          <nav className="league-switch" aria-label="League">
            {LEAGUES.map((l) => (
              <a
                key={l}
                className={`mono league${l === league ? ' on' : ''}`}
                href={`#${l}`}
                aria-current={l === league ? 'page' : undefined}
              >
                {l.toUpperCase()}
              </a>
            ))}
          </nav>
        </div>
      </header>

      <main id="top" className="main">
        {error === 'not-yet' && <p className="notice">{name} data is on its way. Check back after the next update.</p>}
        {error && error !== 'not-yet' && <p className="notice">Couldn’t load the latest data ({error}).</p>}
        {!data && !error && <Skeleton />}
        {data && (
          <>
            <div className="intro">
              <div className="mono kicker">{kicker} · your local time</div>
              <h1>The state of the {data.league || name}</h1>
            </div>

            <Spotlight game={spotlight} window={data.mustWatch?.window} />

            <Digest league={league} data={data} />

            {data.features?.trends && <Movers conferences={data.conferences} onPick={pick} />}

            <Glance
              conferences={data.conferences}
              view={view}
              setView={setView}
              selected={division}
              onPick={pick}
              trends={Boolean(data.features?.trends)}
            />

            <div className="desktop-only">
              <Extras data={data} colors={colors} skip={spotlight?.id} />
              {data.conferences.map((c) => (
                <Conference key={c.abbr} conf={c} />
              ))}
            </div>

            <div className="mobile-only">
              <DivisionDetail
                ref={panelRef}
                division={selectedDivision}
                openTeam={openTeam}
                setOpenTeam={setOpenTeam}
                leagueKey={league}
                hint={view === 'power' ? 'Tap a team to see its division.' : 'Tap a division to see its teams.'}
              />
              <Extras data={data} colors={colors} skip={spotlight?.id} />
            </div>

            <footer className="footer">
              <p>
                {data.formNote || 'Hot/cold reads each team’s last three weeks, weighting the latest game most and factoring in margin.'}{' '}
                Power rank: {data.powerSource}.
              </p>
              {data.mustWatch && (
                <p>
                  Watch Score (0–100) blends how good both teams are, how close the game projects, what’s at stake
                  (division leads, seeding, streaks){data.players ? ', current form and star power' : ' and current form'}.
                  80+ is a must watch.
                  {data.players && ' Dominant players are ranked by average Game Score (John Hollinger’s one-number box-score rating), minimum 60% of team games.'}
                </p>
              )}
              <p>
                Updated {updatedLabel(data.updatedAt)}. Scores and schedule from ESPN. Storylines
                {data.aiStorylines ? ' are written by Claude from those facts' : ' are written from those facts'}.
              </p>
            </footer>
          </>
        )}
      </main>
    </div>
  );
}

// Must-watch games and (NBA) dominant players: side by side on desktop, stacked on phones.
function Extras({ data, colors, skip }) {
  if (!data.mustWatch?.games?.length && !data.players?.length) return null;
  return (
    <div className="extras">
      <MustWatch watch={data.mustWatch} limit={data.players ? 3 : 4} skip={skip} />
      <Players players={data.players} colors={colors} />
    </div>
  );
}

// Placeholder shapes while the data loads, so the page doesn't flash a bare "Loading…".
function Skeleton() {
  return (
    <div className="skeleton" aria-busy="true" aria-label="Loading">
      <div className="sk sk-line" style={{ width: '55%' }} />
      <div className="sk sk-title" />
      <div className="sk sk-hero" />
      <div className="sk sk-bar" />
      <div className="sk-grid">
        {Array.from({ length: 4 }, (_, i) => <div key={i} className="sk sk-card" />)}
      </div>
    </div>
  );
}

// Remembers your league and the last division you opened in each (per browser).
const store = {
  get(key) {
    try { return localStorage.getItem(`sotl:${key}`); } catch { return null; }
  },
  set(key, v) {
    try { localStorage.setItem(`sotl:${key}`, v); } catch { /* private mode */ }
  },
};
