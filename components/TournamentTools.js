'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Field, { Said, Wrong } from './Field';
import Panel from './Panel';
import TeamLogo from './TeamLogo';
import useAct from './useAct';
import { deleteTournament, setStatus, setUpFinal } from '@/app/admin/actions';

// What to do next with this tournament: the first thing on the page.
export function NextStep({ t, stage, final }) {
  const { busy, note, error, run } = useAct();
  const [f, setF] = useState({ date: '', time: '' });
  const status = (s) => run(setStatus, { tid: t.id, status: s });
  const box = {
    teams: ['Add the teams first', 'Each team gets a name, a logo and its players.', <Link key="a" href="/admin/teams" className="btn">Add the teams</Link>],
    matches: ['Make the matches', 'Every team plays the others twice.', <Link key="a" href="/admin/schedule" className="btn">Make the matches</Link>],
    publish: ['Put it on the site', 'Everything is ready. Nobody else sees it until you do.', <button key="a" type="button" className="btn" disabled={busy} onClick={() => status('active')}>Put it on the site</button>],
    over: ['The tournament is over', 'The winner is on the home page until the next tournament starts, or until you move this one to the past tournaments.', <button key="a" type="button" className="btn navy" disabled={busy} onClick={() => status('finished')}>Move to past tournaments</button>],
  }[stage];
  return (
    <>
      <Said note={note} />
      {box && <div className="box rise"><span className="kan">{box[0]}</span><p className="p">{box[1]}</p><Wrong error={error} />{box[2]}</div>}
      {stage === 'final' && (
        <section>
          <form className="stack" onSubmit={(e) => { e.preventDefault(); run(setUpFinal, { tid: t.id, venue: final.venue, ...f }); }}>
            <h2 className="h2">Set up the final</h2>
            <p className="p">First and second in the table play it.</p>
            <div className="versus">
              {[final.home, final.away].map((x, i) => [i === 1 && <i key="v">v</i>, <span key={x.id}><TeamLogo team={x} size={72} /><b>{x.name}</b></span>])}
            </div>
            <div className="fields">
              <Field label="Date" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
              <Field label="Time" type="time" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} />
            </div>
            <Field label="Venue" value={f.venue ?? final.venue} maxLength={120} onChange={(e) => setF({ ...f, venue: e.target.value })} />
            <Wrong error={error} />
            <button className="btn" disabled={busy}>Set up the final</button>
          </form>
        </section>
      )}
    </>
  );
}

// Taking a tournament off the site and deleting it, kept small at the end of the page.
export function QuietLinks({ t, hasFinal, about }) {
  const router = useRouter();
  const { busy, note, error, run, clear } = useAct();
  const [open, setOpen] = useState('');
  const [word, setWord] = useState('');
  const shut = () => setOpen('');
  const show = (x) => { clear(); setWord(''); setOpen(x); };
  return (
    <div className="stack tight">
      <Said note={note} />
      {!open && <Wrong error={error} />}
      <div className="links">
        {t.status === 'draft' && <button type="button" className="link" disabled={busy} onClick={() => run(setStatus, { tid: t.id, status: 'active' })}>Put it on the site</button>}
        {t.status === 'finished' && <button type="button" className="link" disabled={busy} onClick={() => run(setStatus, { tid: t.id, status: hasFinal ? 'final' : 'active' })}>Show it on the home page again</button>}
        {t.status !== 'draft' && <button type="button" className="link" onClick={() => show('hide')}>Take it off the site</button>}
        <button type="button" className="link bad" onClick={() => show('delete')}>Delete tournament</button>
      </div>
      {open === 'hide' && (
        <Panel title="Take it off the site?" onClose={shut}>
          <p className="p">Nobody can see {t.name} until you put it back. Nothing is deleted.</p>
          <Wrong error={error} />
          <div className="stack close">
            <button type="button" className="btn navy" disabled={busy} onClick={() => run(setStatus, { tid: t.id, status: 'draft' }, shut)}>Take it off the site</button>
            <button type="button" className="btn line" onClick={shut}>Keep it on the site</button>
          </div>
        </Panel>
      )}
      {open === 'delete' && (
        <Panel title={`Delete ${t.name}?`} bar="var(--main)" onClose={shut}>
          <form className="stack" onSubmit={(e) => { e.preventDefault(); run(deleteTournament, { tid: t.id, word }, () => { shut(); router.push('/admin/tournaments'); }); }}>
            <p className="p">This deletes {about} for good. Players stay in the player list.</p>
            <Field label={`Type ${t.name} to delete it`} value={word} autoComplete="off" onChange={(e) => setWord(e.target.value)} />
            <Wrong error={error} />
            <div className="stack close">
              <button className="btn" disabled={busy || word.trim().toLowerCase() !== t.name.trim().toLowerCase()}>Delete for good</button>
              <button type="button" className="btn line" onClick={shut}>Keep the tournament</button>
            </div>
          </form>
        </Panel>
      )}
    </div>
  );
}
