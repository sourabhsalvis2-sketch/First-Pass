'use client';

import { useEffect, useRef, useState } from 'react';
import { ClubBadge } from '@/components/FootballBall';

// Team logo with the club name under it, or the football placeholder when there is no logo.
function Club({ name, logo }) {
  return (
    <div className="sched-side">
      {logo ? <img src={logo} alt="" /> : <ClubBadge />}
      <span>{name}</span>
    </div>
  );
}

// One match card, shown as a scorecard with both logos. The score is the number of goals.
// The "i" icon opens the scorers, like the main page. "+ Add goal" picks the scoring team,
// the player and an optional assist.
export default function MatchForm({ action, mid, title, meta, homeName, awayName, homeLogo, awayLogo, homeSquad, awaySquad, initial }) {
  const [goals, setGoals] = useState(() => [
    ...(initial.homeScorers || []).map((g) => ({ side: 'home', name: g.name, assist: g.assist || '' })),
    ...(initial.awayScorers || []).map((g) => ({ side: 'away', name: g.name, assist: g.assist || '' })),
  ]);
  const [side, setSide] = useState('home');
  const [player, setPlayer] = useState('');
  const [assist, setAssist] = useState('');
  const dialogRef = useRef(null);
  const formRef = useRef(null);
  const [pendingSave, setPendingSave] = useState(false);

  // There is no Save button: every added or removed goal is saved straight away.
  useEffect(() => {
    if (!pendingSave) return;
    setPendingSave(false);
    formRef.current?.requestSubmit();
  }, [pendingSave, goals]);

  const homeGoals = goals.filter((g) => g.side === 'home');
  const awayGoals = goals.filter((g) => g.side === 'away');
  const squad = side === 'home' ? homeSquad : awaySquad;
  // The assist can be any teammate except the scorer.
  const assistChoices = squad.filter((n) => n !== player);

  function openDialog() {
    setSide('home');
    setPlayer('');
    setAssist('');
    dialogRef.current?.showModal();
  }

  function closeDialog() {
    dialogRef.current?.close();
  }

  function pickSide(next) {
    setSide(next);
    setPlayer('');
    setAssist('');
  }

  function addGoal() {
    if (!player) return;
    setGoals([...goals, { side, name: player, assist }]);
    setPendingSave(true);
    closeDialog();
  }

  function removeGoal(index) {
    if (!window.confirm('Remove?')) return;
    setGoals(goals.filter((_, i) => i !== index));
    setPendingSave(true);
  }

  return (
    <form ref={formRef} action={action} className="card match stack">
      <input type="hidden" name="mid" value={mid} />
      <input type="hidden" name="home_score" value={homeGoals.length} />
      <input type="hidden" name="away_score" value={awayGoals.length} />
      {homeGoals.map((g, i) => (
        <span key={`hs${i}`}>
          <input type="hidden" name="home_scorer" value={g.name} />
          <input type="hidden" name="home_assist" value={g.assist} />
        </span>
      ))}
      {awayGoals.map((g, i) => (
        <span key={`as${i}`}>
          <input type="hidden" name="away_scorer" value={g.name} />
          <input type="hidden" name="away_assist" value={g.assist} />
        </span>
      ))}

      <div className="fixture-head">
        <strong>{title}</strong>
        <span className="muted small">{meta}</span>
      </div>

      <div className="sched-board">
        <Club name={homeName} logo={homeLogo} />
        <div className="fixture-scorerow">
          <span className="fixture-score">{homeGoals.length} – {awayGoals.length}</span>
          {goals.length > 0 && (
            <details className="fixture-info">
              <summary aria-label="Show goal scorers">i</summary>
              <div className="fixture-scorers">
                <ul>
                  {goals.map((g, i) => g.side === 'home' && (
                    <li key={i}>
                      <span>{g.name}{g.assist ? ` (assist: ${g.assist})` : ''}</span>
                      <button type="button" className="sc-del" aria-label={`Remove ${g.name} goal`} onClick={() => removeGoal(i)}>×</button>
                    </li>
                  ))}
                </ul>
                <ul>
                  {goals.map((g, i) => g.side === 'away' && (
                    <li key={i}>
                      <span>{g.name}{g.assist ? ` (assist: ${g.assist})` : ''}</span>
                      <button type="button" className="sc-del" aria-label={`Remove ${g.name} goal`} onClick={() => removeGoal(i)}>×</button>
                    </li>
                  ))}
                </ul>
              </div>
            </details>
          )}
        </div>
        <Club name={awayName} logo={awayLogo} />
      </div>

      <div className="row">
        <div><button type="button" className="btn" onClick={openDialog}>+ Add goal</button></div>
      </div>

      {/* A goalless draw has no goals to auto-save, so this saves the 0 – 0 score on purpose. */}
      <div className="row">
        <div>
          <button
            type="button"
            className="btn"
            disabled={goals.length > 0}
            title={goals.length > 0 ? 'Remove the goals first to save 0 – 0' : 'Save this match as 0 – 0'}
            onClick={() => formRef.current?.requestSubmit()}
          >
            Save 0 – 0
          </button>
        </div>
      </div>

      <dialog ref={dialogRef} className="goal-dialog">
        <div className="stack">
          <strong>Add goal</strong>
          <div className="seg" role="group" aria-label="Scoring team">
            <button type="button" className={side === 'home' ? 'active' : ''} aria-pressed={side === 'home'} onClick={() => pickSide('home')}>{homeName}</button>
            <button type="button" className={side === 'away' ? 'active' : ''} aria-pressed={side === 'away'} onClick={() => pickSide('away')}>{awayName}</button>
          </div>
          <label>Player
            <select value={player} onChange={(e) => { setPlayer(e.target.value); setAssist(''); }}>
              <option value="">Choose a player</option>
              {squad.map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>Assist (optional)
            <select value={assist} disabled={!player} onChange={(e) => setAssist(e.target.value)}>
              <option value="">No assist</option>
              {assistChoices.map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </label>
          <div className="row">
            <div><button type="button" className="btn" onClick={closeDialog}>Cancel</button></div>
            <div><button type="button" className="btn" disabled={!player} onClick={addGoal}>Add goal</button></div>
          </div>
        </div>
      </dialog>

    </form>
  );
}
