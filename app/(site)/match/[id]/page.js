import { cache } from 'react';
import { notFound } from 'next/navigation';
import Icon from '@/components/Icon';
import KeepFresh from '@/components/KeepFresh';
import MatchHero from '@/components/MatchHero';
import TeamLogo from '@/components/TeamLogo';
import { BottomNav, Calm, MatchRow, Playing, Squads, Top } from '@/components/ui';
import { db } from '@/lib/supabase';
import { byKickoff, pensLine, scoreOf, stateOf } from '@/lib/matches';
import { whatsappLink } from '@/lib/share';
import { clock, clockOf, longDay, whenWords } from '@/lib/time';
import { latestGoal, loadTournament, namesOf, pickTournament, scorerName, stampOf } from '@/lib/tournament';

export const dynamic = 'force-dynamic';

const load = cache(async (id) => {
  const { data: found } = await db().from('matches').select('id, tournament_id').eq('id', id).maybeSingle();
  if (!found) return null;
  const { t, isDefault } = await pickTournament(found.tournament_id);
  if (!t) return null;
  const data = await loadTournament(t);
  const m = data.matches.find((x) => x.id === found.id);
  const home = m && data.teamById.get(m.home_team_id);
  const away = m && data.teamById.get(m.away_team_id);
  if (!home || !away) return null;
  return { ...data, tid: isDefault ? null : t.id, m, home, away };
});

export async function generateMetadata({ params }) {
  const d = await load(params.id);
  if (!d) return {};
  const s = scoreOf(d.m, d.goals);
  const title = s ? `${d.home.name} ${s.home}–${s.away} ${d.away.name}` : `${d.home.name} v ${d.away.name}`;
  return { title, openGraph: { title, description: d.t.name } };
}

export default async function MatchPage({ params }) {
  const d = await load(params.id);
  if (!d) notFound();
  const { t, tid, m, home, away, teamById, matches, goals } = d;
  const state = stateOf(m);
  const score = scoreOf(m, goals);
  const mine = goals.filter((g) => g.match_id === m.id);

  const { data: roster } = await db().from('team_players').select('team_id, players(name)').in('team_id', [home.id, away.id]);
  const squads = new Map([home, away].map((x) => [x.id, (roster || []).filter((r) => r.team_id === x.id).map((r) => r.players?.name).filter(Boolean).sort((a, b) => a.localeCompare(b))]));

  // The score after each goal. Older results can have goals without a scorer; then the count isn't known.
  const known = state !== 'done' || mine.length === score.home + score.away;
  let h = 0;
  let a = 0;
  const list = mine.map((g) => {
    const side = g.team_id === home.id ? 'home' : 'away';
    if (side === 'home') h += 1; else a += 1;
    return { key: g.goal_key, side, at: known ? `${h}–${a}` : '', who: scorerName(g), own: g.own_goal, assist: g.assist?.name };
  });

  const before = matches.filter((x) => x.id !== m.id && stateOf(x) === 'done' && [x.home_team_id, x.away_team_id].every((id) => id === home.id || id === away.id)).sort(byKickoff).pop();
  const since = m.match_time ? clock(m.match_time) : clockOf(m.started_at);
  const pens = pensLine(m, home.name, away.name);
  const share = whatsappLink({ tournament: t.name, home, away, match: m, score, pens, names: score ? namesOf(m, goals) : null, when: state === 'next' ? [whenWords(m), m.venue].filter(Boolean).join(', ') : '' });
  const button = <a className="btn navy" href={share} target="_blank" rel="noopener noreferrer"><Icon name="share" size={22} />Share this {state === 'done' ? 'result' : 'match'} on WhatsApp</a>;

  const hero = (
    <>
      <div className="state">
        {state === 'playing' && <><Playing /><span>{[m.venue, since && `since ${since}`].filter(Boolean).join(', ')}</span></>}
        {state === 'next' && <><Calm>{whenWords(m)}</Calm><span>{m.venue}</span></>}
        {state === 'done' && <><Calm>Finished</Calm><span>{[m.venue, m.match_date && longDay(m.match_date)].filter(Boolean).join(', ')}</span></>}
        {m.stage === 'final' && <strong>Final</strong>}
      </div>
      <MatchHero as="h1" large enter home={home} away={away} score={score} kick={clock(m.match_time, true)} pens={pens} latest={state === 'playing' ? latestGoal(m, goals) : null} />
    </>
  );

  return (
    <div className="page">
      <Top name={t.name} on="/" tid={tid} back={[tid ? `/?t=${tid}` : '/', 'All matches']} hero={hero} />
      <main className="main">
        <div className="cols stack wide" style={{ '--gap': '64px' }}>
          {state === 'next' ? (
            <div className="stack wide next-left">
              {button}
              {before && (
                <section>
                  <h2 className="h2">Last time they met</h2>
                  <h3 className="day" style={{ paddingTop: 8 }}>{longDay(before.match_date)}</h3>
                  <MatchRow m={before} teamById={teamById} goals={goals} />
                </section>
              )}
            </div>
          ) : (
            <section className="w17">
              <h2 className="h2">Goals</h2>
              {list.length === 0 && <p className="quiet">{score.home + score.away > 0 ? 'No scorers were saved for this match.' : state === 'playing' ? 'No goals yet.' : 'No goals in this match.'}</p>}
              <ol className="goals sides">
                {list.map((g) => (
                  <li key={g.key} className={g.side}>
                    {known && <span className="at">{g.at}</span>}
                    <TeamLogo team={g.side === 'home' ? home : away} size={30} wide={34} />
                    <span className="who">{g.who}{!g.own && <small>Assist: {g.assist || '-'}</small>}</span>
                  </li>
                ))}
              </ol>
              {!known && list.length > 0 && <p className="quiet" style={{ paddingTop: 10 }}>Not every goal of this match has its scorer saved.</p>}
            </section>
          )}
          {state !== 'next' && <div className="only-phone">{button}</div>}
          <div className={state === 'next' ? 'stack w14' : 'stack'}>
            <section className="stack"><h2 className="h2">Squads</h2><Squads home={home} away={away} squads={squads} /></section>
            {state !== 'next' && <div className="only-desk">{button}</div>}
          </div>
        </div>
      </main>
      <BottomNav on="/" tid={tid} />
      {t.status !== 'finished' && <KeepFresh tid={t.id} stamp={stampOf(t, matches, goals)} playing={state === 'playing'} />}
    </div>
  );
}
