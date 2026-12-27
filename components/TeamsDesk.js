'use client';

import { useId, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Field, { Said, Wrong } from './Field';
import Icon from './Icon';
import Panel from './Panel';
import { StaffTop } from './Staff';
import TeamLogo from './TeamLogo';
import useAct from './useAct';
import { addTeam, addToTeam, deleteTeam, movePlayer, renameTeam, saveLogo, setSquadLock, setTeamColor } from '@/app/admin/actions';
import { TEAM_COLORS } from '@/lib/colors';

const some = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function LogoField() {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>Team logo</label>
      <small id={`${id}-hint`}>A PNG, JPG or WebP picture under 2 MB. You can add it later.</small>
      <input id={id} name="logo" type="file" accept="image/png,image/jpeg,image/webp" aria-describedby={`${id}-hint`} />
    </div>
  );
}

// Teams and their squads. A phone shows the list or one team, a computer both next to each other.
// `at` is the team that is open; `alone` says that the page is about that team.
export default function TeamsDesk({ who, tid, teams, at, alone, locked, names, canColor }) {
  const router = useRouter();
  const { busy, note, error, run, clear } = useAct();
  const [open, setOpen] = useState('');
  const [mover, setMover] = useState(null);
  const [name, setName] = useState('');
  const team = teams.find((t) => t.id === at);
  const players = teams.reduce((n, t) => n + t.squad.length, 0);
  const show = (x) => { clear(); setName(x === 'name' ? team.name : ''); setOpen(x); };
  const shut = () => setOpen('');
  const sent = (action, after) => (e) => { e.preventDefault(); run(action, new FormData(e.currentTarget), (got) => { shut(); after?.(got); }); };
  const sub = `${some(teams.length, 'team')}, ${some(players, 'player')}`;
  const add = <button type="button" className="btn" onClick={() => show('add')}>Add a team</button>;

  const lock = teams.length > 0 && (locked ? (
    <div className="box"><div className="lock-line"><Icon name="lock" /><p className="p"><strong>Squads are locked.</strong> Players can&apos;t be added, moved or removed.</p></div><button type="button" className="btn line" disabled={busy} onClick={() => run(setSquadLock, { tid, locked: false })}>Unlock squads</button></div>
  ) : (
    <div className="box"><p className="p"><strong>Squads are open.</strong> Lock them so nobody changes teams partway through.</p><button type="button" className="btn line" disabled={busy} onClick={() => run(setSquadLock, { tid, locked: true })}>Lock squads</button></div>
  ));

  return (
    <>
      <StaffTop who={who} on="/admin/tournament" back={alone ? ['/admin/teams', 'Teams'] : ['/admin/tournament', 'Tournament']}
        title={alone ? <><span className="only-phone">{team.name}</span><span className="only-desk">Teams</span></> : 'Teams'}
        sub={alone ? <><span className="only-phone">{some(team.squad.length, 'player')}</span><span className="only-desk">{sub}</span></> : sub}
        right={locked ? null : add} />
      <main className="main">
        {!open && <><Said note={note} /><Wrong error={error} /></>}
        <div className="cols" style={{ '--gap': '56px' }}>
          <div className={alone ? 'stack wide only-desk as-flex' : 'stack wide'}>
            {teams.length === 0 && <p className="p">No teams yet. Add the first one with its name and logo.</p>}
            <section>
              {teams.map((t) => (
                <Link key={t.id} href={`/admin/teams/${t.id}`} className={t.id === at ? 'item pick-team here' : 'item pick-team'} aria-current={alone && t.id === at ? 'page' : undefined}>
                  <TeamLogo team={t} size={48} /><span><strong>{t.name}</strong><small>{some(t.squad.length, 'player')}</small></span><Icon name="go" size={20} className="only-phone" />
                </Link>
              ))}
            </section>
            {!locked && <button type="button" className="btn navy only-phone" onClick={() => show('add')}>Add a team</button>}
            {lock}
          </div>
          {team && (
            <div className={alone ? 'stack wide w19' : 'stack wide w19 only-desk as-flex'}>
              <section className="team-head">
                <TeamLogo team={team} size={96} wide={112} />
                <div>
                  <h2 className="only-desk">{team.name}</h2>
                  <div className="team-links">
                    <button type="button" className="link" onClick={() => show('logo')}>Change logo</button>
                    <button type="button" className="link" onClick={() => show('name')}>Change name</button>
                    {canColor && <button type="button" className="link" onClick={() => show('color')}>Change colour</button>}
                    {!locked && <button type="button" className="link bad only-desk as-inline" onClick={() => show('gone')}>Delete team</button>}
                  </div>
                </div>
              </section>
              <section>
                <h2 className="h2">Squad</h2>
                {team.squad.length === 0 && <p className="quiet">Nobody plays for {team.name} yet.</p>}
                <ul className="squad-list">
                  {team.squad.map((p) => <li key={p.id}><span>{p.name}</span>{!locked && <button type="button" className="link" onClick={() => { show('move'); setMover(p); }}>Move<span className="sr"> {p.name}</span></button>}</li>)}
                </ul>
              </section>
              {locked ? <p className="quiet only-phone">Squads are locked. Unlock them on the Teams page to change this squad.</p> : (
                <>
                  <button type="button" className="btn navy team-add" onClick={() => show('player')}>Add a player</button>
                  <button type="button" className="link bad only-phone" onClick={() => show('gone')}>Delete team</button>
                </>
              )}
            </div>
          )}
        </div>
      </main>

      {open === 'add' && (
        <Panel title="Add a team" onClose={shut}>
          <form className="stack" onSubmit={sent(addTeam, (got) => router.push(`/admin/teams/${got.id}`))}>
            <input type="hidden" name="tid" value={tid} />
            <Field label="Team name" name="name" maxLength={60} required />
            <LogoField />
            <Wrong error={error} />
            <button className="btn" disabled={busy}>Add team</button>
          </form>
        </Panel>
      )}
      {open === 'logo' && (
        <Panel title="Change logo" onClose={shut}>
          <form className="stack" onSubmit={sent(saveLogo)}><input type="hidden" name="id" value={team.id} /><LogoField /><Wrong error={error} /><button className="btn" disabled={busy}>Save logo</button></form>
        </Panel>
      )}
      {open === 'name' && (
        <Panel title="Change name" onClose={shut}>
          <form className="stack" onSubmit={(e) => { e.preventDefault(); run(renameTeam, { id: team.id, name }, shut); }}>
            <Field label="Team name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /><Wrong error={error} /><button className="btn" disabled={busy}>Save name</button>
          </form>
        </Panel>
      )}
      {open === 'color' && (
        <Panel title="Change colour" onClose={shut}>
          <p className="p">The goal button, the goal animation and the jersey use it.</p>
          <div className="swatches">
            {TEAM_COLORS.map((c, i) => <button key={c} type="button" disabled={busy} aria-label={`Colour ${i + 1}`} aria-pressed={team.color.toLowerCase() === c.toLowerCase()} style={{ background: c }} onClick={() => run(setTeamColor, { id: team.id, color: c }, shut)} />)}
          </div>
          <form className="stack" onSubmit={(e) => { e.preventDefault(); run(setTeamColor, { id: team.id, color: new FormData(e.currentTarget).get('own') }, shut); }}>
            <Field label="Or pick your own" name="own" type="color" defaultValue={team.color} /><Wrong error={error} /><button className="btn line" disabled={busy}>Use my own colour</button>
          </form>
        </Panel>
      )}
      {open === 'player' && (
        <Panel title="Add a player" onClose={shut}>
          <form className="stack" onSubmit={(e) => { e.preventDefault(); run(addToTeam, { tid, team: team.id, name }, () => setName('')); }}>
            <Field label="Player's name" hint="Start typing. Names already in the player list show up here." value={name} maxLength={60} list="known-players" autoComplete="off" onChange={(e) => setName(e.target.value)} />
            <datalist id="known-players">{names.filter((n) => !team.squad.some((p) => p.name === n.name)).map((n) => <option key={n.name} value={n.name}>{n.team ? `Plays for ${n.team} now` : ''}</option>)}</datalist>
            {names.some((n) => n.team && n.team !== team.name && n.name.toLowerCase() === name.trim().toLowerCase()) && <p className="quiet">{names.find((n) => n.name.toLowerCase() === name.trim().toLowerCase()).name} plays for {names.find((n) => n.name.toLowerCase() === name.trim().toLowerCase()).team} now and moves over.</p>}
            <Said note={note} /><Wrong error={error} />
            <button className="btn" disabled={busy || !name.trim()}>Add to {team.name}</button>
          </form>
        </Panel>
      )}
      {open === 'move' && mover && (
        <Panel title={`Move ${mover.name}`} onClose={shut}>
          <p className="p">Pick the new team.</p>
          <Wrong error={error} />
          <div className="stack close">
            {teams.filter((t) => t.id !== team.id).map((t) => <button key={t.id} type="button" className="btn line left" disabled={busy} onClick={() => run(movePlayer, { tid, id: mover.id, to: t.id }, shut)}><TeamLogo team={t} size={30} />{t.name}</button>)}
            <button type="button" className="btn dashed" disabled={busy} onClick={() => run(movePlayer, { tid, id: mover.id, to: null }, shut)}>Leave without a team</button>
          </div>
        </Panel>
      )}
      {open === 'gone' && (
        <Panel title={`Delete ${team.name}?`} bar="var(--main)" onClose={shut}>
          <p className="p">Its matches and goals in this tournament go too. {team.squad.length ? `The ${some(team.squad.length, 'player')} stay in the player list without a team.` : ''}</p>
          <Wrong error={error} />
          <div className="stack close"><button type="button" className="btn" disabled={busy} onClick={() => run(deleteTeam, { id: team.id }, () => { shut(); router.push('/admin/teams'); })}>Delete team</button><button type="button" className="btn line" onClick={shut}>Keep the team</button></div>
        </Panel>
      )}
    </>
  );
}
