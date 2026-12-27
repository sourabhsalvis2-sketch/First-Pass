'use client';

import { useState } from 'react';
import { StaffTop } from './Staff';
import TeamLogo from './TeamLogo';
import { saveRating } from '@/app/admin/actions';

const SCALE = [['Star', [9.5, 10]], ['Good', [8, 8.5, 9]], ['Medium', [6, 6.5, 7, 7.5]], ['Weak', [5, 5.5]]];

// Rating players one at a time: a press on a number saves it and brings the next player without one.
export default function RateDesk({ who, players, raters, first, back }) {
  // Opens on the first person who still has players to rate.
  const [as, setAs] = useState(() => (raters.find((r) => !first && players.some((p) => p.scores[r.no] == null)) || raters[0]).no);
  const [all, setAll] = useState(() => Object.fromEntries(raters.map((r) => [r.no, Object.fromEntries(players.map((p) => [p.id, p.scores[r.no] ?? null]))])));
  const blank = (no, from = -1, list = all[no]) => players.findIndex((p, i) => i > from && list[p.id] == null);
  const [at, setAt] = useState(() => { const i = players.findIndex((p) => String(p.id) === String(first)); return i >= 0 ? i : Math.max(0, blank(as)); });
  const [said, setSaid] = useState('');
  const [wrong, setWrong] = useState('');
  const [moves, setMoves] = useState(0);
  const [busy, setBusy] = useState(false);
  const me = players[at];
  const mine = all[as];
  const done = players.filter((p) => mine[p.id] != null).length;

  async function rate(score) {
    setWrong('');
    setBusy(true);
    let got;
    try {
      got = await saveRating({ id: me.id, no: as, score });
    } catch {
      got = { error: 'No answer from the site, so that wasn\'t saved. Check your signal and try again.' };
    }
    setBusy(false);
    if (got.error) {
      setSaid('');
      setWrong(got.error);
      return;
    }
    const list = { ...mine, [me.id]: score };
    setAll({ ...all, [as]: list });
    setSaid(score === null ? `Cleared: ${me.name}` : `Saved: ${me.name}, ${score}`);
    if (score === null) return;
    const next = blank(as, at, list);
    setAt(next >= 0 ? next : (at + 1) % players.length);
    setMoves(moves + 1);
  }
  const step = (by) => { setAt((at + by + players.length) % players.length); setSaid(''); setWrong(''); setMoves(moves + 1); };

  return (
    <>
      <StaffTop who={who} on="/admin/players" back={back} title="Rate players" sub={`${done} of ${players.length} rated`}
        hero={<div className="progress" role="progressbar" aria-label="Players rated" aria-valuemin={0} aria-valuemax={players.length} aria-valuenow={done}><span style={{ width: `${Math.round((done / players.length) * 100)}%` }} /></div>} />
      <main className="main rate-main">
        {raters.length > 1 && (
          <div role="group" aria-label="Rating as" className="seg many">
            {raters.map((r) => <button key={r.no} type="button" aria-pressed={as === r.no} onClick={() => { setAs(r.no); setAt(Math.max(0, blank(r.no))); setSaid(''); setWrong(''); }}>{r.name}</button>)}
          </div>
        )}
        <div key={`${as}-${at}-${moves}`} className={moves ? 'rate-who from-right' : 'rate-who'}>
          <TeamLogo team={me.team} size={64} />
          <div><h2>{me.name}</h2><span>{me.team?.name || 'No team'}</span></div>
        </div>
        <div className="scale">
          {SCALE.map(([name, list]) => (
            <div key={name}><span>{name}</span>{list.map((n) => <button key={n} type="button" disabled={busy} aria-pressed={mine[me.id] === n} onClick={() => rate(n)}>{n}</button>)}</div>
          ))}
        </div>
        {wrong ? <p className="alert" role="alert">{wrong}</p> : <p className="rate-said" role="status">{said || (done === players.length ? 'Everyone is rated. Tap a number to change one.' : 'Tap a number. It saves and moves on.')}</p>}
        <div className="btns">
          <button type="button" className="btn line" onClick={() => step(-1)}>Go back</button>
          <button type="button" className="btn line" onClick={() => step(1)}>Skip</button>
        </div>
        {mine[me.id] != null && <button type="button" className="link" disabled={busy} onClick={() => rate(null)}>Clear this rating</button>}
      </main>
    </>
  );
}
