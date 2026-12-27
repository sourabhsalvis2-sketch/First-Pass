'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Cheer, { CHEER_MS } from './Cheer';
import Icon from './Icon';
import Panel, { Ask } from './Panel';
import Squads from './Squads';
import { StaffNav, StaffTop } from './Staff';
import Stepper from './Stepper';
import TeamLogo from './TeamLogo';
import useWide from './useWide';
import { rememberCheer, wantsCalm } from '@/lib/cheered';
import { goalData, newKey, post, readUnsent, writeUnsent } from '@/lib/unsent';

const OTHER = { home: 'away', away: 'home' };
const some = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const QUESTION = { who: ['Who ', 'scored', '?'], own: ['Whose ', 'own goal', '?'], assist: ['Who got the ', 'assist', '?'] };

// The match page for scorers and the admin: before, during and after a match, on a phone and on a computer.
// `first` is the match as the server saw it. After that the page keeps itself up to date.
export default function MatchDesk({ first, who, back }) {
  const router = useRouter();
  const wide = useWide();
  const [snap, setSnap] = useState(first);
  const [queue, setQueue] = useState([]); // goals on this phone that the site hasn't confirmed yet
  const [net, setNet] = useState(''); // '', offline, signed-out or trouble
  const [ask, setAsk] = useState(null); // the open question: { step, side, who, key, own, at }
  const [fix, setFix] = useState(null); // while correcting a finished score: { base, goals, bare }
  const [tab, setTab] = useState('goals');
  const [note, setNote] = useState('');
  const [wrong, setWrong] = useState('');
  const [busy, setBusy] = useState(false);
  const [glow, setGlow] = useState('');
  const [cheer, setCheer] = useState(null);
  const [pop, setPop] = useState({ side: '', n: 0 });
  const [pens, setPens] = useState({ home: 0, away: 0 });
  const [info, setInfo] = useState(null);

  const id = first.id;
  const live = useRef({ queue: [], sending: '', turn: 0, state: first.state });
  const { state, home, away, final } = snap;
  const side = { home, away };
  const playing = state === 'playing';
  const done = state === 'done';
  const mine = playing && Boolean(snap.scorer?.mine);
  const adding = mine || Boolean(fix);
  live.current.state = state;

  // ---------- sending ----------
  const keep = useCallback((list) => {
    live.current.queue = list;
    writeUnsent(id, list);
    setQueue(list);
  }, [id]);

  const take = useCallback((res) => {
    live.current.turn += 1;
    if (res.snap) setSnap(res.snap);
  }, []);

  // Sends the goals on this phone one at a time, oldest first. A goal only leaves the phone when the site has it.
  const pump = useCallback(async () => {
    const me = live.current;
    if (me.sending) return;
    for (;;) {
      const goal = me.queue.find((g) => !g.bad);
      if (!goal) break;
      me.sending = goal.key;
      // eslint-disable-next-line no-await-in-loop
      const res = await post(id, 'add', goalData(goal));
      me.sending = '';
      if (res.off) {
        setNet(res.off);
        setNote('');
        return;
      }
      if (res.ok) {
        keep(me.queue.filter((g) => g.key !== goal.key));
        setNet('');
        take(res);
        setNote(res.code === 'added' ? `Saved. ${res.snap.score.home}–${res.snap.score.away}, ${goal.who}` : '');
      } else if (['update', 'error'].includes(res.code)) {
        // The site itself can't save right now. The goal stays first in line.
        take(res);
        setNote('');
        setNet('trouble');
        setWrong(res.message);
        return;
      } else {
        // The site said no to this one goal. It stays on the screen with the reason.
        take(res);
        keep(me.queue.map((g) => (g.key === goal.key ? { ...g, bad: res.message } : g)));
      }
    }
    setNet('');
  }, [id, keep, take]);

  // One other step, like a change or the end of the match. Tells whether it was saved.
  async function step(action, data, said) {
    setBusy(true);
    setWrong('');
    const res = await post(id, action, data);
    setBusy(false);
    if (res.off) {
      setWrong({ offline: 'No signal. That wasn\'t saved. Try again when you\'re back online.', 'signed-out': 'You\'re signed out, so that wasn\'t saved. Sign in again.', trouble: 'The site didn\'t answer, so that wasn\'t saved. Try again.' }[res.off]);
      if (res.off === 'signed-out') setNet('signed-out');
      return null;
    }
    take(res);
    if (!res.ok) {
      setWrong(res.message || 'That wasn\'t saved. Try again.');
      return null;
    }
    setNote(said || '');
    return res;
  }

  // Goals left on this phone from before, and a look at the site every few seconds.
  useEffect(() => {
    keep(readUnsent(id));
    let timer;
    let gone = false;
    async function look() {
      clearTimeout(timer);
      if (!document.hidden) {
        if (live.current.queue.some((g) => !g.bad)) {
          await pump();
        } else {
          const turn = live.current.turn;
          try {
            const res = await fetch(`/admin/score?match=${encodeURIComponent(id)}`);
            if (res.status === 401) setNet('signed-out');
            else if (res.ok) {
              const got = await res.json();
              // An answer that left before a newer save is out of date, so it is dropped.
              if (!gone && got.snap && turn === live.current.turn && !live.current.sending) setSnap(got.snap);
              setNet('');
            }
          } catch {
            if (!gone) setNet('offline');
          }
        }
      }
      if (!gone) timer = setTimeout(look, live.current.state === 'playing' ? 5000 : 20000);
    }
    const now = () => { if (!document.hidden) look(); };
    if (live.current.queue.length) look();
    else timer = setTimeout(look, 5000);
    window.addEventListener('online', now);
    document.addEventListener('visibilitychange', now);
    return () => {
      gone = true;
      clearTimeout(timer);
      window.removeEventListener('online', now);
      document.removeEventListener('visibilitychange', now);
    };
  }, [id, keep, pump]);

  // ---------- the goals on the screen ----------
  const rows = useMemo(() => {
    const bareRows = (bare) => ['home', 'away'].flatMap((s) => Array.from({ length: bare[s] }, (_, i) => ({ key: `bare-${s}-${i}`, side: s, bare: true, who: 'No scorer saved' })));
    if (fix) return [...bareRows(fix.bare), ...fix.goals];
    const sent = new Set(snap.goals.map((g) => g.key));
    const unsent = playing ? queue.filter((g) => !sent.has(g.key)).map((g) => ({ key: g.key, side: g.team === home.id ? 'home' : 'away', playerId: g.player, who: g.who, assistId: g.assist || null, assist: g.assistWho || '', own: g.own, unsent: true, bad: g.bad })) : [];
    return [...bareRows(snap.bare), ...snap.goals, ...unsent];
  }, [fix, snap, queue, playing, home.id]);
  const count = { home: rows.filter((g) => g.side === 'home').length, away: rows.filter((g) => g.side === 'away').length };
  const known = !rows.some((g) => g.bare);
  let h = 0;
  let a = 0;
  const shown = rows.map((g) => {
    if (g.side === 'home') h += 1; else a += 1;
    return { ...g, at: known ? `${h}–${a}` : '' };
  }).reverse();
  const level = count.home === count.away;
  const unsent = queue.filter((g) => !snap.goals.some((x) => x.key === g.key));
  const waiting = unsent.filter((g) => !g.bad);
  const byMe = snap.late.filter((g) => g.byMe);

  const result = (c = count, p = snap.pens) => {
    if (c.home === c.away) {
      if (final && p && p.home !== p.away) return `${p.home > p.away ? home.name : away.name} win ${Math.max(p.home, p.away)}–${Math.min(p.home, p.away)} on penalties.`;
      return final ? 'The final ended level.' : `A draw. Each team gets ${some(snap.points.draw, 'point')}.`;
    }
    const winner = c.home > c.away ? home.name : away.name;
    return final ? `${winner} win the final.` : `${winner} win and get ${some(snap.points.win, 'point')}.`;
  };

  // ---------- goals ----------
  const shut = () => setAsk(null);
  const nameOf = (s, player) => side[s].squad.find((p) => p.id === player)?.name || '';

  function celebrate(s, name) {
    if (wantsCalm()) return;
    setCheer({ side: s, who: name });
    setTimeout(() => {
      setCheer(null);
      setPop((x) => ({ side: s, n: x.n + 1 }));
    }, CHEER_MS);
  }

  function addGoal({ side: s, player, own, at }, assist = '') {
    const name = nameOf(own ? OTHER[s] : s, player);
    const key = newKey();
    shut();
    setGlow(key);
    if (fix) {
      setFix({ ...fix, goals: [...fix.goals, { key, side: s, playerId: player, who: name, assistId: assist || null, assist: nameOf(s, assist), own: Boolean(own) }] });
      return;
    }
    const goal = { key, team: side[s].id, player, who: name, assist: assist || '', assistWho: nameOf(s, assist), own: Boolean(own), at };
    rememberCheer(key);
    celebrate(s, own ? `Own goal, ${name}` : name);
    setNote(`Saving ${count.home + (s === 'home' ? 1 : 0)}–${count.away + (s === 'away' ? 1 : 0)}, ${name}`);
    setWrong('');
    keep([...live.current.queue, goal]);
    pump();
  }

  // Changes the scorer or the assist of a goal that is already in the list.
  async function changeGoal(g, next, said) {
    shut();
    const now = { playerId: g.playerId, assistId: g.assistId, own: Boolean(g.own), ...next };
    if (now.own || now.assistId === now.playerId) now.assistId = null;
    const words = { who: nameOf(now.own ? OTHER[g.side] : g.side, now.playerId) || g.who, assist: now.assistId ? nameOf(g.side, now.assistId) || g.assist : '' };
    if (fix) {
      if (g.bare) setFix({ ...fix, bare: { ...fix.bare, [g.side]: fix.bare[g.side] - 1 }, goals: [...fix.goals, { key: newKey(), side: g.side, ...now, ...words }] });
      else setFix({ ...fix, goals: fix.goals.map((x) => (x.key === g.key ? { ...x, ...now, ...words } : x)) });
      return;
    }
    if (g.bare) {
      const goals = [...snap.goals, { key: newKey(), side: g.side, ...now, ...words }];
      await step('correct', correction({ base: snap.goals.map((x) => x.key), goals, bare: { ...snap.bare, [g.side]: snap.bare[g.side] - 1 } }), said);
      return;
    }
    if (g.unsent && live.current.sending !== g.key && live.current.queue.some((x) => x.key === g.key)) {
      keep(live.current.queue.map((x) => (x.key === g.key ? { ...x, player: now.playerId, who: words.who, assist: now.assistId || '', assistWho: words.assist, own: now.own, bad: undefined } : x)));
      setNote(said);
      pump();
      return;
    }
    await step('change', { key: g.key, player: now.playerId, assist: now.assistId || '', own: now.own }, said);
  }

  async function takeBack(g) {
    shut();
    const without = (list) => list.filter((x) => x.key !== g.key);
    const less = (bare) => (g.bare ? { ...bare, [g.side]: bare[g.side] - 1 } : bare);
    if (fix) setFix({ ...fix, goals: without(fix.goals), bare: less(fix.bare) });
    else if (done) {
      setNote('');
      setFix({ base: snap.goals.map((x) => x.key), goals: without(snap.goals), bare: less(snap.bare) });
    } else if (g.unsent && live.current.sending !== g.key && live.current.queue.some((x) => x.key === g.key)) {
      keep(without(live.current.queue));
      setNote('Goal taken back');
    } else await step('remove', { key: g.key }, 'Goal taken back');
  }

  async function undo() {
    const last = rows[rows.length - 1];
    if (last) {
      await takeBack(last);
      setNote((x) => (x === 'Goal taken back' ? 'Took back the last goal' : x));
    } else await step('unstart', {}, 'The match is back to not started');
  }

  const openGoal = (g) => { setWrong(''); setAsk({ step: g.bare ? 'who' : g.own ? 'own' : 'assist', side: g.side, who: g.playerId, key: g.key }); };
  const editing = ask?.key ? rows.find((g) => g.key === ask.key) : null;

  function pick(player) {
    const { step: at, side: s } = ask;
    const name = nameOf(at === 'own' ? OTHER[s] : s, player);
    if (at === 'own') return editing ? changeGoal(editing, { playerId: player, own: true, assistId: null }, `Saved. Own goal, ${name}`) : addGoal({ ...ask, player, own: true });
    if (at === 'assist') return editing ? changeGoal(editing, { assistId: player }, `Saved. ${name} got the assist`) : addGoal({ ...ask, player: ask.who }, player);
    if (editing) return changeGoal(editing, { playerId: player, own: false }, `Saved. ${name} scored`);
    setAsk({ ...ask, step: 'assist', who: player });
    return undefined;
  }
  const noAssist = () => (editing ? changeGoal(editing, { assistId: null }, 'Saved. The assist is empty') : addGoal({ ...ask, player: ask.who }));
  const choices = (s, step_) => (step_ === 'own' ? side[OTHER[s]].squad : side[s].squad.filter((p) => step_ !== 'assist' || p.id !== (ask?.who ?? editing?.playerId)));

  // ---------- correcting a finished score ----------
  const correction = (f, shootOut = fix ? pens : snap.pens || pens) => ({
    base: f.base, unnamed_home: f.bare.home, unnamed_away: f.bare.away, pens_home: shootOut.home, pens_away: shootOut.away,
    goals: f.goals.map((g) => ({ key: g.key, team: side[g.side].id, player: g.playerId, assist: g.assistId || '', own: Boolean(g.own) })),
  });
  const changed = fix && (JSON.stringify([fix.goals, fix.bare]) !== JSON.stringify([snap.goals, snap.bare]) || (final && level && (pens.home !== (snap.pens?.home ?? 0) || pens.away !== (snap.pens?.away ?? 0))));
  function startFix() {
    setNote('');
    setWrong('');
    setPens(snap.pens || { home: 0, away: 0 });
    setFix({ base: snap.goals.map((g) => g.key), goals: snap.goals, bare: snap.bare });
    setTab('goals');
  }
  async function saveFix() {
    const res = await step('correct', correction(fix), `Corrected. Everyone sees ${count.home}–${count.away} now`);
    if (res) {
      setFix(null);
      setGlow('');
    }
  }

  // ---------- start, take over, end, reopen ----------
  async function start() {
    const res = await step('start', {}, 'Match started. No goals yet');
    if (res?.code === 'taken') setNote('');
  }
  async function end(shootOut) {
    const res = await step('end', { home: count.home, away: count.away, ...(shootOut ? { pens_home: pens.home, pens_away: pens.away } : {}) }, 'Final score saved');
    if (!res) return;
    shut();
    if (final) router.push(`/?t=${snap.tid}`);
  }
  function askToEnd() {
    setWrong('');
    if (final && level) {
      setPens({ home: 0, away: 0 });
      setAsk({ step: 'pens' });
    } else setAsk({ step: 'end' });
  }
  const openInfo = () => { setWrong(''); setInfo({ date: snap.date, time: snap.clock, venue: snap.venue }); setAsk({ step: 'info' }); };

  // ---------- pieces ----------
  const names = (s, step_) => choices(s, step_).map((p) => <button key={p.id} type="button" onClick={() => pick(p.id)}>{p.name}</button>);
  const extra = (s, step_) => (
    <>
      {step_ === 'who' && <button type="button" className="all dashed" onClick={() => setAsk({ ...ask, step: 'own' })}>Own goal</button>}
      {step_ === 'assist' && (editing?.assistId
        ? <button type="button" className="all dashed" onClick={noAssist}>Leave the assist empty</button>
        : <button type="button" className="all navy" onClick={editing ? shut : noAssist}>Add it later</button>)}
      {editing && step_ !== 'who' && <button type="button" className="dashed" onClick={() => setAsk({ ...ask, step: 'who' })}>Change scorer</button>}
      {editing && <button type="button" className={step_ === 'who' ? 'all dashed bad' : 'dashed bad'} onClick={() => takeBack(editing)}>Take back goal</button>}
    </>
  );
  const about = ask && (ask.step === 'assist' ? `Goal by ${editing?.who || nameOf(ask.side, ask.who)}` : editing && !editing.bare ? `Was ${editing.who}` : '');
  const inPad = ask && ['who', 'own', 'assist'].includes(ask.step);
  const words = ask?.step === 'who' ? ['Who ', 'scored', ` for ${side[ask.side]?.short}?`] : QUESTION[ask?.step];

  const pad = (s) => {
    const turn = inPad && ask.side === s;
    const step_ = turn ? ask.step : 'who';
    return (
      <section className="pad" style={{ '--team': side[s].color, '--ink': side[s].ink }}>
        <div className="pad-head">
          <TeamLogo team={side[s]} size={54} tile />
          <div><span>{side[s].name}</span><h2>{turn ? <Ask words={QUESTION[step_]} /> : adding ? 'Who scored?' : 'Squad'}</h2></div>
        </div>
        {adding || turn ? (
          <div className="names">
            {(turn ? choices(s, step_) : side[s].squad).map((p) => (
              <button key={p.id} type="button" onClick={() => (turn ? pick(p.id) : (setWrong(''), setAsk({ step: 'assist', side: s, who: p.id, at: Date.now() })))}>{p.name}</button>
            ))}
            {turn ? extra(s, step_) : <button type="button" className="all dashed" onClick={() => setAsk({ step: 'own', side: s, at: Date.now() })}>Own goal</button>}
            {turn && <button type="button" className="all dashed" onClick={shut}>Cancel</button>}
          </div>
        ) : <ul className="pad-list">{side[s].squad.map((p) => <li key={p.id}>{p.name}</li>)}</ul>}
        {side[s].squad.length === 0 && <p className="quiet pad-none">No players in this squad yet.</p>}
      </section>
    );
  };

  const goalLine = (g) => (
    <>
      <span className="at">{g.at}</span>
      <TeamLogo team={side[g.side]} size={30} />
      <span className="who">{g.who}{g.own ? ' (own goal)' : ''}{g.bad ? <small className="bad">{g.bad}</small> : !g.own && !g.bare && <small>Assist: {g.assist || '-'}</small>}</span>
    </>
  );
  const canPress = snap.ready && (mine || done);
  const goalList = shown.length > 0 && (
    <ol className="goal-rows">
      {shown.map((g) => (
        <li key={g.key} className={g.key === glow ? 'new-row' : ''}>
          {canPress ? (
            <button type="button" className={ask?.key === g.key ? 'goal-row on' : 'goal-row'} onClick={() => openGoal(g)}>
              {goalLine(g)}
              {g.bad ? <span className="cue strong bad">Not saved</span> : g.unsent && net ? <span className="cue strong">Not sent yet</span>
                : g.bare ? <span className="cue strong">Add scorer<Icon name="go" size={18} /></span>
                  : !g.own && !g.assist && !fix && done ? <span className="cue strong">Add assist<Icon name="go" size={18} /></span>
                    : <span className="cue">Change<Icon name="go" size={18} /></span>}
            </button>
          ) : <div className="goal-row">{goalLine(g)}</div>}
        </li>
      ))}
    </ol>
  );

  const penRows = (
    <div>
      {['home', 'away'].map((s) => <div key={s} className="step-row"><TeamLogo team={side[s]} size={44} /><Stepper label={side[s].name} value={pens[s]} onChange={(n) => setPens({ ...pens, [s]: n })} /></div>)}
    </div>
  );
  const penSays = pens.home === pens.away
    ? <div className="box"><p className="p">A shoot-out can&apos;t end level. One team needs more.</p></div>
    : <div className="box high"><span className="kan">{result({ home: 0, away: 0 }, pens).replace(/\.$/, '')}</span></div>;

  const missing = done && !fix ? snap.goals.filter((g) => !g.assist && !g.own).length : 0;
  const bareCount = snap.bare.home + snap.bare.away;
  const lateSender = [...new Set(snap.late.map((g) => g.sentBy))].join(' and ');
  const said = note || (mine && rows.length && !unsent.length ? 'All goals saved' : mine && !rows.length ? 'Match started. No goals yet' : '');

  const middle = ask?.step === 'pens' ? (
    <div className="stack">
      <div><h2 className="h2">Decide it on penalties</h2><p className="p">A final needs a winner. Enter the shoot-out score.</p></div>
      {penRows}
      {penSays}
      {wrong && <p className="alert" role="alert">{wrong}</p>}
      {pens.home !== pens.away && <button type="button" className="btn" disabled={busy} onClick={() => end(true)}>Save and name the winner</button>}
      <button type="button" className="link center" onClick={shut}>Go back and keep playing</button>
    </div>
  ) : (
    <>
      {!snap.ready && <div className="box high"><span className="kan">Scores can&apos;t be saved yet</span><p className="p">The site&apos;s database still needs its one-time update. Nothing you do here is lost, because nothing can be started before that.</p></div>}

      {state === 'next' && snap.ready && (
        <div className="box">
          <span className="kan">{snap.time ? `Starts at ${snap.time}` : 'Not started yet'}</span>
          <p className="p">Start it at kick-off. You&apos;ll be the scorer until someone takes over.</p>
          <button type="button" className="btn" disabled={busy} onClick={start}>Start match</button>
        </div>
      )}

      {fix && <div><h2 className="h2 big">Correct the score</h2><p className="p">The match stays finished. Everyone sees the change when you save.</p></div>}

      {playing && !mine && (
        <>
          <section className={byMe.length ? 'box high watch' : 'box watch'}>
            <div className="watch-head"><Icon name="pencil" size={30} /><div>
              <h2 className="kan">{snap.scorer.name} is scoring{byMe.length ? ' now' : ''}</h2>
              <p className="p">{byMe.length ? `${snap.scorer.name} took over while your phone was offline. Your ${byMe.length === 1 ? 'late goal' : `${byMe.length} late goals`} went to ${snap.scorer.name} to check.` : 'New goals show here by themselves.'}</p>
            </div></div>
            <button type="button" className="btn navy" disabled={busy} onClick={() => { setWrong(''); setAsk({ step: 'take' }); }}>Take over</button>
          </section>
          {byMe.length > 0 && (
            <section>
              <h2 className="h2 small">Waiting for {snap.scorer.name}</h2>
              <ul>{byMe.map((g) => <li key={g.key} className="late-line"><TeamLogo team={side[g.side]} size={36} /><div><b>{g.who}{g.own ? ' (own goal)' : ''}</b><small>{side[g.side].name}, {g.at}</small></div></li>)}</ul>
            </section>
          )}
          {byMe.length > 0 && rows.length > 0 && <h2 className="h2 small">Counted so far</h2>}
        </>
      )}

      {mine && (
        <div className="goal-pads only-phone">
          {['home', 'away'].map((s) => (
            <button key={s} type="button" className="goal-pad" style={{ '--team': side[s].color, '--ink': side[s].ink }} onClick={() => { setWrong(''); setAsk({ step: 'who', side: s, at: Date.now() }); }}>
              <TeamLogo team={side[s]} size={44} tile /><span className="goal-word">Goal</span><b>{side[s].name}</b>
            </button>
          ))}
        </div>
      )}

      {playing && net && (waiting.length > 0 || net === 'signed-out') && (
        <div className="box high watch" role="status">
          <div className="watch-head"><Icon name={net === 'offline' ? 'offline' : 'warn'} size={30} /><div>
            <h2 className="kan">{{ offline: 'No signal.', 'signed-out': 'You\'re signed out.', trouble: 'The site couldn\'t save.' }[net]} {waiting.length > 0 && `${some(waiting.length, 'goal')} ${waiting.length === 1 ? 'isn\'t' : 'aren\'t'} sent yet.`}</h2>
            <p className="p">{{
              offline: `${waiting.length === 1 ? 'It\'s' : 'They\'re'} kept on this phone and ${waiting.length === 1 ? 'sends itself' : 'send themselves'} when you're back online. You can go on scoring. If someone takes over first, they check ${waiting.length === 1 ? 'this goal' : 'these goals'}.`,
              'signed-out': waiting.length ? `${waiting.length === 1 ? 'It\'s' : 'They\'re'} kept on this phone. Sign in again and ${waiting.length === 1 ? 'it sends itself' : 'they send themselves'}.` : 'Sign in again to go on scoring.',
              trouble: wrong || `${waiting.length === 1 ? 'It\'s' : 'They\'re'} kept on this phone.`,
            }[net]}</p>
          </div></div>
          {net === 'signed-out' && <a className="btn navy" href={`/admin/login?next=${encodeURIComponent(`/admin/match/${id}`)}`}>Sign in again</a>}
          {net !== 'signed-out' && waiting.length > 0 && <button type="button" className="btn line" onClick={() => pump()}>Try again now</button>}
        </div>
      )}

      {(mine || done) && !fix && snap.late.length > 0 && (
        <section className="late rise">
          <div className="late-head"><h2 className="kan">{some(snap.late.length, 'late goal')} to check</h2><p>{byMe.length === snap.late.length ? `${byMe.length === 1 ? 'It was' : 'They were'} on your phone while it was offline.` : `${lateSender} added ${snap.late.length === 1 ? 'it' : 'them'} while offline.`} {snap.late.length === 1 ? 'Is it' : 'Are they'} in the list already?</p></div>
          <ul>
            {snap.late.map((g) => (
              <li key={g.key}>
                <div className="late-line"><TeamLogo team={side[g.side]} size={36} /><div><b>{g.who}{g.own ? ' (own goal)' : ''}</b><small>{side[g.side].name}, {g.at}</small></div></div>
                {g.same && <p className="p"><strong>{g.same}</strong></p>}
                <div className="btns">
                  <button type="button" className={g.same ? 'btn line' : 'btn navy'} disabled={busy} onClick={async () => { if (await step('late-add', { key: g.key }, `Added. ${g.who}`)) setGlow(g.key); }}>Add goal</button>
                  <button type="button" className={g.same ? 'btn navy' : 'btn line'} disabled={busy} onClick={() => step('late-skip', { key: g.key }, `Not added again. Still ${count.home}–${count.away}`)}>Already counted</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {done && !fix && (
        <>
          <div className="box high ended rise"><span className="kan">Match ended</span><p className="p">{result(snap.score)}</p></div>
          {final && !snap.pens && snap.score.home === snap.score.away && <p className="quiet">This final has no winner yet. Press Correct this score and enter the penalties.</p>}
          {bareCount > 0 && <p className="quiet">{some(bareCount, 'goal')} of this match {bareCount === 1 ? 'has' : 'have'} no scorer saved. Press {bareCount === 1 ? 'it' : 'one'} to add the player.</p>}
          {missing > 0 && <p className="quiet">{missing === 1 ? '1 assist is empty. Add it if you know it.' : `${missing} assists are empty. Add them if you know them.`}</p>}
        </>
      )}

      {said && !fix && (
        <div className="said" role="status"><span>{said}</span>{mine && snap.ready && <button type="button" className="link" disabled={busy} onClick={undo}>Undo</button>}</div>
      )}
      {wrong && net !== 'trouble' && !ask && <p className="alert" role="alert">{wrong}</p>}

      {goalList}
      {playing && !mine && rows.length === 0 && <p className="quiet">No goals yet.</p>}

      {fix && (
        <div className="btns only-phone">
          {['home', 'away'].map((s) => <button key={s} type="button" className="btn line" onClick={() => setAsk({ step: 'who', side: s, at: Date.now() })}><TeamLogo team={side[s]} size={30} />Add a goal</button>)}
        </div>
      )}

      {mine && snap.late.length === 0 && unsent.length === 0 && <button type="button" className="btn line" disabled={busy} onClick={askToEnd}>End match at {count.home}–{count.away}</button>}
      {mine && snap.late.length > 0 && <p className="quiet">You can end the match once the late goals are checked.</p>}
      {mine && snap.late.length === 0 && unsent.length > 0 && net && <p className="quiet">You can end the match once every goal is saved.</p>}
      {done && !fix && snap.ready && (
        <div className="stack tight">
          <button type="button" className="btn line" onClick={startFix}>Correct this score</button>
          <button type="button" className="link center" onClick={() => { setWrong(''); setAsk({ step: 'reopen' }); }}>Reopen the match</button>
        </div>
      )}
      {fix && (
        <>
          {final && level && <div className="stack"><p className="p"><strong>The final is level, so it needs the shoot-out score.</strong></p>{penRows}{penSays}</div>}
          {changed && (
            <>
              <p className="p"><strong>{count.home === snap.score.home && count.away === snap.score.away ? 'The score stays ' : `It was ${snap.score.home}–${snap.score.away}, now `}{count.home}–{count.away}. {result(count, pens)}</strong></p>
              <button type="button" className="btn" disabled={busy || (final && level && pens.home === pens.away)} onClick={saveFix}>Save {count.home}–{count.away}</button>
            </>
          )}
          <button type="button" className="btn line" onClick={() => { setFix(null); setWrong(''); setNote('Nothing changed'); }}>Cancel</button>
        </>
      )}
    </>
  );

  // ---------- the page ----------
  const num = (s) => <span key={`${s}${pop.side === s ? pop.n : 0}`} className={pop.side === s ? 'pop' : ''}>{count[s]}</span>;
  const badge = playing ? <span className="live">Playing now</span> : <span className="calm">{done ? 'Finished' : 'Not started'}</span>;
  const place = [snap.day, snap.venue].filter(Boolean).join(', ');
  const squads = new Map([[home.id, home.squad.map((p) => p.name)], [away.id, away.squad.map((p) => p.name)]]);
  const teamsLink = who.isMaster && <Link href="/admin/teams" className="link">Change teams and squads</Link>;

  const hero = (
    <>
      <div className="state only-desk as-flex">{badge}{final && <strong>Final</strong>}</div>
      <h1 className="duo">
        <span className="duo-side"><TeamLogo team={home} size={64} wide={84} tile /><span><b>{home.name}</b></span></span>
        {state === 'next' ? <span className="duo-mid kick">{snap.kick || 'v'}</span> : <span className="duo-mid" aria-live="polite">{num('home')}–{num('away')}</span>}
        <span className="duo-side"><TeamLogo team={away} size={64} wide={84} tile /><span><b>{away.name}</b></span></span>
      </h1>
      <p className="sub place only-phone">{final ? 'Final, ' : ''}{place}</p>
    </>
  );

  return (
    <div className="page">
      <StaffTop who={who} on="/admin" back={back} aside={badge} hero={hero}>
        {cheer && <Cheer team={side[cheer.side]} who={cheer.who} />}
      </StaffTop>
      <section className="facts only-desk" aria-label="About this match">
        <div>
          <span className="fact"><Icon name="day" size={22} />{snap.day}{snap.time && `, ${snap.time}`}</span>
          <span className="fact"><Icon name="pin" size={22} />{snap.venue || 'Venue to be set'}</span>
          <button type="button" className="link" onClick={openInfo}>Change</button>
          <span className="push" />
          <Link href={`/match/${id}`} className="link">Public page</Link>
          <a href={snap.share} className="link" target="_blank" rel="noopener noreferrer">Share on WhatsApp</a>
          {who.isMaster && <Link href="/admin/teams" className="link">Squads</Link>}
          <Link href={snap.next.href} className="link">{snap.next.short}</Link>
        </div>
      </section>
      <main className={ask?.step === 'pens' ? 'main desk-main pens-main' : 'main desk-main'}>
        {!fix && ask?.step !== 'pens' && (
          <div role="group" aria-label="Show" className="seg only-phone">
            {[['goals', 'Goals'], ['squads', 'Squads'], ['info', 'Match info']].map(([k, label]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)}>{label}</button>)}
          </div>
        )}
        <div className="desk-cols">
          {ask?.step !== 'pens' && <div className="only-desk pad-col">{pad('home')}</div>}
          <div className={tab === 'goals' ? 'stack mid-col' : 'stack mid-col off-phone-flex'}>{middle}</div>
          {ask?.step !== 'pens' && <div className="only-desk pad-col">{pad('away')}</div>}
        </div>
        {tab === 'squads' && <div className="only-phone"><Squads home={home} away={away} squads={squads} />{teamsLink}</div>}
        {tab === 'info' && (
          <div className="only-phone"><div className="stack">
            <div>
              {[['day', 'Date', snap.day], ['clock', 'Time', snap.time || 'To be set'], ['pin', 'Venue', snap.venue || 'To be set'], ...(playing ? [['pencil', 'Scorer', snap.scorer.mine ? 'You' : snap.scorer.name]] : [])].map(([icon, label, value]) => (
                <div key={label} className="fact-row"><Icon name={icon} size={26} /><div><small>{label}</small><b>{value}</b></div></div>
              ))}
            </div>
            <button type="button" className="btn line" onClick={openInfo}>Change date, time or venue</button>
            <div>
              <Link href={`/match/${id}`} className="item"><Icon name="out" size={26} /><span><strong>See the public page</strong></span><Icon name="go" size={20} /></Link>
              <a href={snap.share} target="_blank" rel="noopener noreferrer" className="item"><Icon name="share" size={26} /><span><strong>Share on WhatsApp</strong></span><Icon name="go" size={20} /></a>
            </div>
          </div></div>
        )}
        {!fix && ask?.step !== 'pens' && <div className="only-phone bottom-item"><Link href={snap.next.href} className="item ruled"><span><strong>{snap.next.title}</strong><small>{snap.next.sub}</small></span><Icon name="go" size={20} /></Link></div>}
      </main>
      <StaffNav who={who} on="/admin" />

      {inPad && !wide && (
        <Panel key={ask.step} ask title={<Ask words={words} />} about={about} bar={side[ask.side].color} onClose={() => { if (ask.step === 'assist' && !editing && !fix) setNote('Nothing added'); shut(); }}>
          <div className="names">{names(ask.side, ask.step)}{extra(ask.side, ask.step)}</div>
          {choices(ask.side, ask.step).length === 0 && <p className="quiet">No players to pick. Add them to the squad first.</p>}
        </Panel>
      )}
      {ask?.step === 'end' && (
        <Panel title={`End at ${count.home}–${count.away}?`} bar="var(--main)" onClose={shut}>
          <p className="p">{result()} You can open it again if this is wrong.</p>
          {wrong && <p className="alert" role="alert">{wrong}</p>}
          <div className="stack close"><button type="button" className="btn" disabled={busy} onClick={() => end(false)}>End match</button><button type="button" className="btn line" onClick={shut}>Keep playing</button></div>
        </Panel>
      )}
      {ask?.step === 'reopen' && (
        <Panel title="Reopen this match?" bar="var(--main)" onClose={shut}>
          <p className="p">Everyone sees it as Playing now again, and the table leaves it out until you end it. To fix a goal, correct the score instead.</p>
          {wrong && <p className="alert" role="alert">{wrong}</p>}
          <div className="stack close"><button type="button" className="btn" disabled={busy} onClick={async () => { if (await step('reopen', {}, 'Match open again')) shut(); }}>Reopen the match</button><button type="button" className="btn line" onClick={shut}>Keep it finished</button></div>
        </Panel>
      )}
      {ask?.step === 'take' && snap.scorer && (
        <Panel title={`Take over from ${snap.scorer.name}?`} onClose={shut}>
          <p className="p">{snap.scorer.name}&apos;s screen switches to watching and shows that you&apos;re scoring. The goals so far stay.</p>
          <p className="p">{byMe.length ? 'Your late goals come back to you to check.' : `If ${snap.scorer.name} has goals that weren't sent, you check them first.`}</p>
          {wrong && <p className="alert" role="alert">{wrong}</p>}
          <div className="stack close"><button type="button" className="btn" disabled={busy} onClick={async () => { if (await step('take', {}, 'You are the scorer now')) shut(); }}>Take over</button><button type="button" className="btn line" onClick={shut}>Keep watching</button></div>
        </Panel>
      )}
      {ask?.step === 'info' && (
        <Panel title="Change the match" onClose={shut}>
          <form className="stack" onSubmit={async (e) => { e.preventDefault(); if (await step('info', info, 'Saved. Everyone sees it now')) shut(); }}>
            <div className="fields">
              <div className="field"><label htmlFor="m-date">Date</label><input id="m-date" className="input" type="date" value={info.date} onChange={(e) => setInfo({ ...info, date: e.target.value })} /></div>
              <div className="field"><label htmlFor="m-time">Time</label><input id="m-time" className="input" type="time" value={info.time} onChange={(e) => setInfo({ ...info, time: e.target.value })} /></div>
            </div>
            <div className="field"><label htmlFor="m-venue">Venue</label><input id="m-venue" className="input" value={info.venue} maxLength={120} onChange={(e) => setInfo({ ...info, venue: e.target.value })} /></div>
            {wrong && <p className="alert" role="alert">{wrong}</p>}
            <button className="btn" disabled={busy}>Save match</button>
          </form>
        </Panel>
      )}
    </div>
  );
}
