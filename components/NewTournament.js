'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Field, { Wrong } from './Field';
import Panel from './Panel';
import useAct from './useAct';
import { createTournament } from '@/app/admin/actions';

export default function NewTournament({ className = 'btn navy' }) {
  const router = useRouter();
  const { busy, error, run, clear } = useAct();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  return (
    <>
      <button type="button" className={className} onClick={() => { clear(); setOpen(true); }}>New tournament</button>
      {open && (
        <Panel title="New tournament" onClose={() => setOpen(false)}>
          <form className="stack" onSubmit={(e) => { e.preventDefault(); run(createTournament, { name }, (got) => { setOpen(false); setName(''); router.push(`/admin/tournament?t=${got.id}`); }); }}>
            <Field label="Name" value={name} maxLength={80} placeholder="Summer Cup 2027" onChange={(e) => setName(e.target.value)} />
            <p className="quiet">Nobody else sees it until you put it on the site.</p>
            <Wrong error={error} />
            <button className="btn" disabled={busy}>Create tournament</button>
          </form>
        </Panel>
      )}
    </>
  );
}
