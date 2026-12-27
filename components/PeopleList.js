'use client';

import { useState } from 'react';
import Field, { Said, Wrong } from './Field';
import Panel from './Panel';
import useAct from './useAct';
import { addPerson, giveSignIn, removePerson, removeSignIn, renamePerson, resetPassword, setRatesAs } from '@/app/admin/actions';

const HINT = 'At least 8 characters. They can change it after signing in.';

// Who rates players and who can sign in to add scores. `people` holds one row per person:
// { no, name, account, user }, where no is their column of ratings and account their sign-in.
export default function PeopleList({ people, organizers, first }) {
  const { busy, note, error, run, clear } = useAct();
  const [open, setOpen] = useState('');
  const [who, setWho] = useState(null);
  const [f, setF] = useState({});
  const [sure, setSure] = useState(false);
  const show = (x, p = null) => { clear(); setWho(p); setSure(false); setF({ name: x === 'add' ? '' : p?.name || '', user: '', pass: '', rates: true, as: p?.no ?? '' }); setOpen(x); };
  const shut = () => setOpen('');
  const put = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const what = (p) => (p.no && p.account ? 'Adds scores and rates players' : p.no ? 'Rates players' : 'Adds scores');

  return (
    <div className="stack" style={{ gap: 18 }}>
      {!open && <><Said note={note} /><Wrong error={error} /></>}
      <div>
        {first && <div className="person"><div><strong>You, the main admin</strong><small>Can change everything</small></div></div>}
        {people.map((p) => (
          <div key={`${p.no}-${p.account}`} className="person">
            <div><strong>{p.name}</strong><small>{what(p)}</small><small>{p.user ? `Signs in as ${p.user}` : 'No sign-in yet'}</small></div>
            <div className="acts">
              {!p.account && <button type="button" className="link" onClick={() => show('give', p)}>Give a sign-in<span className="sr"> to {p.name}</span></button>}
              <button type="button" className="link" onClick={() => show('change', p)}>Change<span className="sr"> {p.name}</span></button>
            </div>
          </div>
        ))}
      </div>
      <button type="button" className="btn navy desk-line" onClick={() => show('add')}>Add a person</button>

      {open === 'add' && (
        <Panel title="Add a person" onClose={shut}>
          <form className="stack" onSubmit={(e) => { e.preventDefault(); run(addPerson, { name: f.name, rates: f.rates, username: f.user, password: f.pass }, shut); }}>
            <Field label="Name" value={f.name} maxLength={20} autoComplete="off" onChange={put('name')} />
            <label className="check"><input type="checkbox" checked={f.rates} onChange={(e) => setF({ ...f, rates: e.target.checked })} /><span>They rate players too</span></label>
            <Field label="Username" hint={f.rates ? 'Leave this empty if they only rate players on paper.' : 'They sign in with it to add scores.'} value={f.user} maxLength={30} autoCapitalize="none" autoComplete="off" spellCheck={false} onChange={put('user')} />
            {f.user && <Field label="Starting password" hint={HINT} value={f.pass} autoComplete="off" onChange={put('pass')} />}
            <Wrong error={error} />
            <button className="btn" disabled={busy}>Add person</button>
          </form>
        </Panel>
      )}
      {open === 'give' && who && (
        <Panel title={`Sign-in for ${who.name}`} onClose={shut}>
          <form className="stack" onSubmit={(e) => { e.preventDefault(); run(giveSignIn, { no: who.no, username: f.user, password: f.pass }, shut); }}>
            <Field label="Username" value={f.user} maxLength={30} autoCapitalize="none" autoComplete="off" spellCheck={false} onChange={put('user')} />
            <Field label="Starting password" hint={HINT} value={f.pass} autoComplete="off" onChange={put('pass')} />
            <Wrong error={error} />
            <button className="btn" disabled={busy}>Create sign-in</button>
          </form>
        </Panel>
      )}
      {open === 'change' && who && (
        <Panel title={who.name} onClose={shut}>
          {who.account && (
            <form className="stack" onSubmit={(e) => { e.preventDefault(); run(resetPassword, { account: who.account, password: f.pass }, shut); }}>
              <Field label="New password" hint={HINT} value={f.pass} autoComplete="off" onChange={put('pass')} />
              <button className="btn navy" disabled={busy || !f.pass}>Save new password</button>
            </form>
          )}
          {who.no && (
            <form className="stack" onSubmit={(e) => { e.preventDefault(); run(renamePerson, { no: who.no, name: f.name }, shut); }}>
              <Field label="Name" value={f.name} maxLength={20} autoComplete="off" onChange={put('name')} />
              <button className="btn line" disabled={busy || f.name.trim() === who.name}>Save name</button>
            </form>
          )}
          {who.account && (
            <div className="field">
              <label htmlFor="rates-as">Rates players as</label>
              <select id="rates-as" className="input" value={f.as} disabled={busy} onChange={(e) => { const no = e.target.value === '' ? null : Number(e.target.value); setF({ ...f, as: e.target.value }); run(setRatesAs, { account: who.account, no }, shut); }}>
                <option value="">Nobody, only adds scores</option>
                {organizers.map((o) => <option key={o.no} value={o.no}>{o.name}</option>)}
              </select>
            </div>
          )}
          <Wrong error={error} />
          {!sure ? (
            <div className="links between">
              {who.account && who.no && <button type="button" className="link" disabled={busy} onClick={() => run(removeSignIn, { account: who.account }, shut)}>Take away the sign-in</button>}
              <button type="button" className="link bad" onClick={() => setSure(true)}>Remove this person</button>
            </div>
          ) : (
            <div className="stack">
              <p className="p"><strong>Remove {who.name}?</strong> {who.no ? 'Their ratings go too, and every average is worked out again. ' : ''}{who.account ? 'They can\'t sign in any more. ' : ''}You can&apos;t undo this.</p>
              <div className="stack close">
                <button type="button" className="btn" disabled={busy} onClick={() => (who.no ? run(removePerson, { no: who.no }, shut) : run(removeSignIn, { account: who.account }, shut))}>Remove {who.name}</button>
                <button type="button" className="btn line" onClick={() => setSure(false)}>Keep {who.name}</button>
              </div>
            </div>
          )}
        </Panel>
      )}
    </div>
  );
}
