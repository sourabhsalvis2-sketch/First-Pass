'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { refreshPublicRatings, saveOneRating } from '@/app/admin/actions';
import { RATING_OPTIONS } from '@/lib/tiers';

// "Rate a player" pop-up. Pick an organizer, a player and a rating, then Save.
// The pop-up stays open after each save, so several ratings can be entered one by one.
// Close ends it and refreshes the table.
export default function RatingPopup({ players, organizers, lockedVoter }) {
  const dialogRef = useRef(null);
  const router = useRouter();
  const [voter, setVoter] = useState(String(lockedVoter ?? organizers[0]?.no ?? ''));
  const [player, setPlayer] = useState('');
  const [score, setScore] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const shownVoter = organizers.find((o) => String(o.no) === String(voter));

  async function save() {
    setMessage('');
    setError('');
    setBusy(true);
    let result;
    try {
      result = await saveOneRating({ voter_no: Number(voter), player_id: player, score });
    } catch (err) {
      // A thrown server error would otherwise leave no message at all.
      setBusy(false);
      setError(`Could not save the rating: ${err?.message || 'server error'}`);
      return;
    }
    setBusy(false);
    if (!result?.ok) {
      setError(result?.message || 'Could not save the rating.');
      return;
    }
    const who = players.find((p) => p.id === player)?.name || 'the player';
    setMessage(`Rating saved for ${who} by ${shownVoter?.name || `Org ${voter}`}.`);
    setPlayer('');
    setScore('');
  }

  async function close() {
    dialogRef.current?.close();
    try {
      await refreshPublicRatings();
    } catch {
      // Not fatal: the ratings are already saved, only the public pages may be a little behind.
    }
    // Show the Player list tab so the new ratings are visible straight away.
    router.push('/admin?v=ratings&rv=list');
    router.refresh();
  }

  return (
    <>
      <button type="button" className="btn" onClick={() => { setMessage(''); setError(''); dialogRef.current?.showModal(); }}>
        Rate a player
      </button>

      <dialog ref={dialogRef} className="goal-dialog">
        <div className="stack">
          <strong>Rate a player</strong>

          {lockedVoter ? (
            <p className="muted small">Organizer: {shownVoter?.name || `Org ${lockedVoter}`}</p>
          ) : (
            <label>Organizer
              <select value={voter} onChange={(e) => setVoter(e.target.value)}>
                {organizers.map((o) => (
                  <option key={o.no} value={String(o.no)}>{o.name}</option>
                ))}
              </select>
            </label>
          )}

          <label>Player
            <select value={player} onChange={(e) => setPlayer(e.target.value)}>
              <option value="">Choose a player</option>
              {players.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </label>

          <label>Rating
            <select value={score} onChange={(e) => setScore(e.target.value)}>
              <option value="">—</option>
              {RATING_OPTIONS.map((v) => (
                <option key={v} value={String(v)}>{v}</option>
              ))}
            </select>
          </label>

          <div className="row">
            <div><button type="button" className="btn" disabled={busy || !player} onClick={save}>Save rating</button></div>
          </div>

          {message && <p className="rate-msg">{message}</p>}
          {error && <p className="rate-err">{error}</p>}

          <div className="row">
            <div><button type="button" className="btn ghost" onClick={close}>Close</button></div>
          </div>
        </div>
      </dialog>
    </>
  );
}
