'use client';

import { useId, useState } from 'react';
import { Said, Wrong } from './Field';
import Stepper from './Stepper';
import useAct from './useAct';
import { saveRules } from '@/app/admin/actions';

// Points for a win, a draw and a loss, and the rules that everyone reads.
export default function RulesForm({ rules }) {
  const id = useId();
  const { busy, note, error, run } = useAct();
  const [f, setF] = useState({ win: rules.points_win, draw: rules.points_draw, loss: rules.points_loss, words: rules.rules_text });
  return (
    <form className="stack" style={{ gap: 24 }} onSubmit={(e) => { e.preventDefault(); run(saveRules, f); }}>
      <Said note={note} />
      <section>
        <h2 className="h2">Points for each match</h2>
        {[['win', 'Win'], ['draw', 'Draw'], ['loss', 'Loss']].map(([k, label]) => <Stepper key={k} label={label} value={f[k]} max={10} onChange={(n) => setF({ ...f, [k]: n })} />)}
        <p className="quiet" style={{ marginTop: 10 }}>The table is worked out again when you save.</p>
      </section>
      <div className="field">
        <label htmlFor={id} className="h2">Rules everyone reads</label>
        <textarea id={id} className="input" rows={5} maxLength={5000} value={f.words} onChange={(e) => setF({ ...f, words: e.target.value })} />
      </div>
      <Wrong error={error} />
      <button className="btn" disabled={busy}>Save changes</button>
    </form>
  );
}
