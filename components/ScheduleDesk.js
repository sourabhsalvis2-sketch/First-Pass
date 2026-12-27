'use client';

import { useState } from 'react';
import Link from 'next/link';
import Field, { Said, Wrong } from './Field';
import Pair from './Pair';
import Panel from './Panel';
import { StaffTop } from './Staff';
import TeamLogo from './TeamLogo';
import useAct from './useAct';
import { makeMatches, saveSchedule, setVenueForAll } from '@/app/admin/actions';

const some = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// The dates, times and venues of the matches that are left. On a phone one match at a time in a panel,
// on a computer all of them in a table with one Save.
export default function ScheduleDesk({ who, tid, days, venue, teams, missing, finished, total, finalSet }) {
  const { busy, note, error, run, clear } = useAct();
  const left = days.flatMap((d) => d.list);
  const [edits, setEdits] = useState({}); // what was typed and isn't saved yet, by match
  const [open, setOpen] = useState(null); // 'venue' or a match
  const [place, setPlace] = useState(venue);
  const now = (m) => ({ date: m.date, time: m.time, venue: m.venue, ...edits[m.id] });
  const moved = left.filter((m) => ['date', 'time', 'venue'].some((k) => now(m)[k] !== m[k]));
  const set = (m, k) => (e) => setEdits({ ...edits, [m.id]: { ...edits[m.id], [k]: e.target.value } });
  const shut = () => { setOpen(null); setEdits({}); };
  const name = (m) => `${m.home.name} v ${m.away.name}`;
  const save = (list) => run(saveSchedule, { tid, rows: list.map((m) => ({ id: m.id, ...now(m) })) }, shut);
  const sub = !total ? 'No matches yet' : left.length ? `${some(left.length, 'match', 'matches')} left to play` : 'Every match is played';
  const names = missing.teams.length <= 2 ? missing.teams.join(' and ') : 'Some teams';

  return (
    <>
      <StaffTop who={who} on="/admin/tournament" back={['/admin/tournament', 'Tournament']} title="Schedule" sub={sub}
        right={left.length ? <button type="button" className="btn" disabled={busy || !moved.length} onClick={() => save(moved)}>Save changes</button> : null} />
      <main className="main snug">
        {!open && <><Said note={note} /><Wrong error={error} /></>}

        {!finalSet && missing.n > 0 && (
          <form className={total ? 'box' : 'make'} onSubmit={(e) => { e.preventDefault(); run(makeMatches, { tid, venue: place }); }}>
            {!total && <div className="make-logos">{teams.map((t) => <TeamLogo key={t.id} team={t} size={60} />)}</div>}
            <h2 className={total ? 'kan' : 'h2'}>{total ? `${names} ${missing.teams.length === 1 ? 'has' : 'have'} ${some(missing.n, 'match', 'matches')} missing` : `Make all ${missing.n} matches at once`}</h2>
            <p className="p">{total ? 'A team was added after the matches were made. Every team plays the others twice.' : `Every team plays the others twice. ${teams.length === 4 ? 'Four' : teams.length} teams make ${missing.n} matches. The top two then play the final.`}</p>
            <Field label="Venue" hint="You can change it for a single match later." value={place} maxLength={120} onChange={(e) => setPlace(e.target.value)} />
            <button className="btn" disabled={busy}>Make the {some(missing.n, 'match', 'matches')}</button>
            {!total && <p className="quiet">Dates and times come next, one match at a time.</p>}
          </form>
        )}
        {!total && !missing.n && <><p className="p">Matches are made from the teams. Add at least two teams first.</p><Link href="/admin/teams" className="btn navy desk-fit">Add the teams</Link></>}

        {left.length > 0 && (
          <>
            <div className="venue-line">
              <span>{venue ? <><strong>{venue}</strong><span className="only-phone as-inline"> for every match</span><span className="only-desk as-inline"> is the venue for every match</span></> : 'The matches have different venues'}</span>
              <button type="button" className="link" onClick={() => { clear(); setPlace(venue); setOpen('venue'); }}><span className="only-phone">Change</span><span className="only-desk">Change it for all {left.length}</span></button>
            </div>
            <h2 className="sr">Matches left to play</h2>
            <div className="only-phone">
              {days.map((d) => (
                <div key={d.day}>
                  <h3 className="day">{d.words}</h3>
                  {d.list.map((m) => (
                    <div key={m.id} className="row">
                      <Link href={`/admin/match/${m.id}`} className="grow-in" aria-label={`${name(m)}, open the match`}><Pair home={m.home} away={m.away} more={m.final ? 'Final' : ''} /></Link>
                      <div className="when-edit"><span>{m.clock || 'No time'}</span><button type="button" className="link" onClick={() => { clear(); setEdits({}); setOpen(m); }}>Change<span className="sr"> {name(m)}</span></button></div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
            <table className="t sched only-desk as-table">
              <thead><tr><th scope="col" style={{ width: '40%' }}>Match</th><th scope="col" style={{ width: '20%' }}>Date</th><th scope="col" style={{ width: '16%' }}>Time</th><th scope="col">Venue</th></tr></thead>
              <tbody>
                {left.map((m) => (
                  <tr key={m.id}>
                    <th scope="row"><div className="v-line"><span><TeamLogo team={m.home} size={30} />{m.home.name}</span><i>v</i><span><TeamLogo team={m.away} size={30} />{m.away.name}</span>{m.final && <b className="calm">Final</b>}</div></th>
                    <td><input className="input" type="date" aria-label={`Date, ${name(m)}`} value={now(m).date} onChange={set(m, 'date')} /></td>
                    <td><input className="input" type="time" aria-label={`Time, ${name(m)}`} value={now(m).time} onChange={set(m, 'time')} /></td>
                    <td><input className="input" aria-label={`Venue, ${name(m)}`} value={now(m).venue} maxLength={120} onChange={set(m, 'venue')} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {moved.length > 0 && !open && <p className="p only-desk"><strong>{moved.length === 1 ? '1 match has' : `${moved.length} matches have`} changes that aren&apos;t saved yet.</strong></p>}
          </>
        )}
        {finished > 0 && <Link href="/admin/matches" className="link">See the {some(finished, 'finished match', 'finished matches')}</Link>}
      </main>

      {open === 'venue' && (
        <Panel title="Venue for every match" onClose={() => setOpen(null)}>
          <form className="stack" onSubmit={(e) => { e.preventDefault(); run(setVenueForAll, { tid, venue: place }, () => { setOpen(null); setEdits(Object.fromEntries(Object.entries(edits).map(([id, x]) => [id, { ...x, venue: place.trim() }]))); }); }}>
            <Field label="Venue" value={place} maxLength={120} onChange={(e) => setPlace(e.target.value)} />
            <p className="quiet">This changes the {some(left.length, 'match', 'matches')} left to play, not the finished ones.</p>
            <Wrong error={error} />
            <button className="btn" disabled={busy}>Save venue</button>
          </form>
        </Panel>
      )}
      {open && open !== 'venue' && (
        <Panel title={open.final ? 'Final' : `${open.home.short} v ${open.away.short}`} onClose={shut}>
          <form className="stack" onSubmit={(e) => { e.preventDefault(); save([open]); }}>
            <div className="fields"><Field label="Date" type="date" value={now(open).date} onChange={set(open, 'date')} /><Field label="Time" type="time" value={now(open).time} onChange={set(open, 'time')} /></div>
            <Field label="Venue" value={now(open).venue} maxLength={120} onChange={set(open, 'venue')} />
            <Wrong error={error} />
            <button className="btn" disabled={busy}>Save match</button>
          </form>
        </Panel>
      )}
    </>
  );
}
