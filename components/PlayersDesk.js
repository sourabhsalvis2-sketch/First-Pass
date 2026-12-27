'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Field, { Said, Wrong } from './Field';
import Icon from './Icon';
import Panel from './Panel';
import { StaffTop } from './Staff';
import TeamLogo from './TeamLogo';
import useAct from './useAct';
import useWide from './useWide';
import { addPlayers, movePlayer, removeAllPlayers, removePlayer, renamePlayer, saveRating } from '@/app/admin/actions';

const LEVELS = [['Star', '9.5 to 10'], ['Good', '8 to 9.4'], ['Medium', '6 to 7.9'], ['Weak', '5 to 5.9']];
const some = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const fixed = (x) => (x == null ? '-' : x.toFixed(1));

// One box of the ratings table. It saves a moment after typing stops, or as soon as someone leaves it.
function RateBox({ player, rater, value, onSaved, onError }) {
  const [text, setText] = useState(value ?? '');
  const [state, setState] = useState('');
  const timer = useRef();
  const sent = useRef(value ?? '');
  const typed = useRef(value ?? '');
  useEffect(() => () => clearTimeout(timer.current), []);
  async function save() {
    clearTimeout(timer.current);
    const now = typed.current;
    if (String(now) === String(sent.current)) return;
    const n = now === '' ? null : Number(now);
    if (n !== null && !(n >= 5 && n <= 10 && Number.isInteger(n * 2))) {
      setState('wrong');
      onError(`${player.name}: ratings go from 5 to 10 in half points.`);
      return;
    }
    sent.current = now;
    let got;
    try {
      got = await saveRating({ id: player.id, no: rater.no, score: n });
    } catch {
      got = { error: `No answer from the site. ${rater.name}'s rating for ${player.name} isn't saved.` };
    }
    if (got.error) {
      sent.current = null;
      setState('wrong');
      onError(got.error);
    } else {
      setState('');
      onSaved(player.id, rater.no, n, got);
    }
  }
  return (
    <input type="number" min="5" max="10" step="0.5" inputMode="decimal" aria-label={`${rater.name}'s rating for ${player.name}`} aria-invalid={state === 'wrong' || undefined}
      className={`input rate-box${text === '' ? ' blank' : ''}${state === 'wrong' ? ' wrong' : ''}`} value={text}
      onChange={(e) => { setText(e.target.value); typed.current = e.target.value; clearTimeout(timer.current); timer.current = setTimeout(save, 900); }} onBlur={save} />
  );
}

export default function PlayersDesk({ who, tid, players: first, raters, teams, locked }) {
  const wide = useWide();
  const { busy, note, error, run, clear } = useAct();
  const [saved, setSaved] = useState({}); // ratings given on this page: { player: { scores, average, level } }
  const [find, setFind] = useState('');
  const [by, setBy] = useState('team');
  const [open, setOpen] = useState('');
  const [one, setOne] = useState(null);
  const [text, setText] = useState('');
  const [bad, setBad] = useState('');
  const players = first.map((p) => (saved[p.id] ? { ...p, ...saved[p.id], scores: { ...p.scores, ...saved[p.id].scores } } : p));
  const free = players.filter((p) => !p.team).length;
  const sub = !players.length ? 'No players yet' : `${some(players.length, 'player')}${!teams.length ? '' : free === 0 ? ', all in a team' : `, ${free} without a team`}`;
  const word = find.trim().toLowerCase();
  const found = players.filter((p) => wide || !word || p.name.toLowerCase().includes(word) || p.team?.name.toLowerCase().includes(word));
  const shut = () => setOpen('');
  const show = (x, p = null) => { clear(); setOne(p); setText(x === 'rename' ? p.name : ''); setOpen(x); };
  const person = one && players.find((p) => p.id === one.id);
  const left = raters.map((r) => ({ ...r, n: players.filter((p) => p.scores[r.no] == null).length })).filter((r) => r.n > 0 && r.n < players.length);

  const row = (p) => (
    <li key={p.id}>
      <button type="button" className="player" onClick={() => show('one', p)}>
        <TeamLogo team={p.team} size={32} />
        <span className="who">{p.name}<small>{p.team?.name || 'No team'}</small></span>
        <span className="avg"><b>{fixed(p.average)}</b><small>{p.level || 'Not rated'}</small></span>
      </button>
    </li>
  );
  const levels = [...LEVELS.map(([name, range]) => ({ name, range, list: found.filter((p) => p.level === name) })), { name: 'Not rated yet', range: '', list: found.filter((p) => !p.level) }].filter((l) => l.list.length);

  return (
    <>
      <StaffTop who={who} on="/admin/players" title="Players" sub={sub} right={<button type="button" className="btn" onClick={() => show('add')}>Add players</button>} />
      <main className="main tight">
        {!open && <><Said note={note} /><Wrong error={error || bad} /></>}
        <div className="btns only-phone">
          <Link href="/admin/ratings" className="btn navy">Rate players</Link>
          <button type="button" className="btn line" onClick={() => show('add')}>Add players</button>
        </div>
        {players.length > 0 && (
          <div className="find only-phone">
            <label htmlFor="find" className="sr">Find a player or team</label>
            <Icon name="search" />
            <input id="find" type="search" className="input" placeholder="Find a player or team" value={find} onChange={(e) => setFind(e.target.value)} />
          </div>
        )}
        {players.length === 0 && <p className="p">Add the players first. You can paste a whole list of names.</p>}

        {!wide && players.length > 0 && (
          <div className="only-phone stack">
            <div role="group" aria-label="Sort by" className="seg">
              <button type="button" aria-pressed={by === 'team'} onClick={() => setBy('team')}>By team</button>
              <button type="button" aria-pressed={by === 'level'} onClick={() => setBy('level')}>By level</button>
            </div>
            {by === 'team' ? <ul>{found.map(row)}</ul> : levels.map((l) => (
              <section key={l.name}><h2 className="level"><span>{l.name}</span><small>{l.range}</small></h2><ul>{l.list.map(row)}</ul></section>
            ))}
          </div>
        )}

        {wide && players.length > 0 && (
          <div className="only-desk">
            <div className="rate-notes">
              <p>Ratings go from 5 to 10 in half points and save as you type. {left.map((r) => <strong key={r.no}>{r.name} still has {some(r.n, 'player')} to rate</strong>)}</p>
              <p className="quiet">Star from 9.5, Good from 8, Medium from 6, Weak below 6</p>
            </div>
            <div className="scroll-x">
              <table className="t ratings">
                <thead><tr><th scope="col">Player</th><th scope="col">Team</th>{raters.map((r) => <th key={r.no} scope="col">{r.name}</th>)}<th scope="col">Average</th><th scope="col">Level</th><th scope="col"><span className="sr">Edit</span></th></tr></thead>
                <tbody>
                  {found.map((p, i) => (
                    <tr key={p.id} className={found[i + 1] && found[i + 1].team?.id !== p.team?.id ? 'last' : ''}>
                      <th scope="row">{p.name}</th>
                      <td>{p.team ? <span className="v-line"><TeamLogo team={p.team} size={28} /><span>{p.team.name}</span></span> : <span className="quiet">No team</span>}</td>
                      {raters.map((r) => (
                        <td key={r.no}><RateBox player={p} rater={r} value={p.scores[r.no]} onError={setBad}
                          onSaved={(id, no, score, got) => { setBad(''); setSaved((x) => ({ ...x, [id]: { average: got.average, level: got.level || '', scores: { ...x[id]?.scores, [no]: score } } })); }} /></td>
                      ))}
                      <td className="big">{fixed(p.average)}</td>
                      <td>{p.level || '-'}</td>
                      <td><button type="button" className="link" onClick={() => show('one', p)}>Edit<span className="sr"> {p.name}</span></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        {players.length > 0 && found.length === 0 && <p className="p">No player or team by that name.</p>}
        {players.length > 0 && <button type="button" className="link bad" onClick={() => show('wipe')}>Remove all players</button>}
      </main>

      {open === 'add' && (
        <Panel title="Add players" onClose={shut}>
          <form className="stack" onSubmit={(e) => { e.preventDefault(); run(addPlayers, { names: text }, shut); }}>
            <Field label="Names" hint="One name on each line. You can paste a whole list." area rows={5} value={text} onChange={(e) => setText(e.target.value)} />
            <Wrong error={error} />
            <button className="btn" disabled={busy || !text.trim()}>Add players</button>
          </form>
        </Panel>
      )}
      {open === 'one' && person && (
        <Panel title={person.name} onClose={shut}>
          <div className="one-line"><TeamLogo team={person.team} size={40} /><span>{person.team?.name || 'No team'}</span><b>{fixed(person.average)}</b></div>
          <div>{raters.map((r) => <div key={r.no} className="score-line"><span>{r.name}</span><strong>{person.scores[r.no] ?? '-'}</strong></div>)}</div>
          <div className="stack close">
            <Link href={`/admin/ratings?p=${person.id}`} className="btn navy">Change a rating</Link>
            <div className="links between">
              <button type="button" className="link" onClick={() => show('rename', person)}>Change name</button>
              {teams.length > 0 && !locked && <button type="button" className="link" onClick={() => show('move', person)}>{person.team ? 'Move to another team' : 'Put in a team'}</button>}
              <button type="button" className="link bad" onClick={() => show('gone', person)}>Remove player</button>
            </div>
          </div>
        </Panel>
      )}
      {open === 'rename' && person && (
        <Panel title="Change name" onClose={shut}>
          <form className="stack" onSubmit={(e) => { e.preventDefault(); run(renamePlayer, { id: person.id, name: text }, shut); }}>
            <Field label="Name" value={text} maxLength={60} onChange={(e) => setText(e.target.value)} /><Wrong error={error} /><button className="btn" disabled={busy}>Save name</button>
          </form>
        </Panel>
      )}
      {open === 'move' && person && (
        <Panel title={`Move ${person.name}`} onClose={shut}>
          <p className="p">Pick the new team.</p><Wrong error={error} />
          <div className="stack close">
            {teams.filter((t) => t.id !== person.team?.id).map((t) => <button key={t.id} type="button" className="btn line left" disabled={busy} onClick={() => run(movePlayer, { tid, id: person.id, to: t.id }, shut)}><TeamLogo team={t} size={30} />{t.name}</button>)}
            {person.team && <button type="button" className="btn dashed" disabled={busy} onClick={() => run(movePlayer, { tid, id: person.id, to: null }, shut)}>Leave without a team</button>}
          </div>
        </Panel>
      )}
      {open === 'gone' && person && (
        <Panel title={`Remove ${person.name}?`} bar="var(--main)" onClose={shut}>
          <p className="p">Their goals, assists, ratings and place in a squad go too, in every tournament. You can&apos;t undo this.</p><Wrong error={error} />
          <div className="stack close"><button type="button" className="btn" disabled={busy} onClick={() => run(removePlayer, { id: person.id }, shut)}>Remove player</button><button type="button" className="btn line" onClick={shut}>Keep this player</button></div>
        </Panel>
      )}
      {open === 'wipe' && (
        <Panel title={`Remove all ${some(players.length, 'player')}?`} bar="var(--main)" onClose={shut}>
          <form className="stack" onSubmit={(e) => { e.preventDefault(); run(removeAllPlayers, { word: text }, shut); }}>
            <p className="p">Their goals, assists, ratings and places in a squad go too. You can&apos;t undo this.</p>
            <Field label="Type REMOVE ALL to go ahead" value={text} autoComplete="off" onChange={(e) => setText(e.target.value)} />
            <Wrong error={error} />
            <div className="stack close"><button className="btn" disabled={busy || text.trim() !== 'REMOVE ALL'}>Remove all players</button><button type="button" className="btn line" onClick={shut}>Keep the players</button></div>
          </form>
        </Panel>
      )}
    </>
  );
}
