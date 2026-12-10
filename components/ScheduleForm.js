'use client';

import { useRef } from 'react';
import { ClubBadge } from '@/components/FootballBall';

// Formats a saved date (2026-06-10) and time (14:00) for display, like the scorecard.
function fmtDate(d) {
  if (!d) return '';
  return new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function fmtTime(t) {
  if (!t) return '';
  const [hh, mm] = t.split(':').map(Number);
  const ampm = hh >= 12 ? 'PM' : 'AM';
  return `${hh % 12 || 12}:${String(mm).padStart(2, '0')} ${ampm}`;
}

// Team logo with the club name under it, or the football placeholder when there is no logo.
function Club({ name, logo }) {
  return (
    <div className="sched-side">
      {logo ? <img src={logo} alt="" /> : <ClubBadge />}
      <span>{name}</span>
    </div>
  );
}

// One fixture's schedule, shown like a scorecard with both logos. "Add / update schedule" opens a pop-up with date, time and venue.
// Scorers see the schedule read-only; only the master admin can change it (canEdit).
export default function ScheduleForm({ action, mid, title, homeName, awayName, homeLogo, awayLogo, initial, canEdit = true }) {
  const dialogRef = useRef(null);
  const hasSchedule = Boolean(initial.date || initial.time || initial.venue);

  const when = [fmtDate(initial.date), fmtTime(initial.time)].filter(Boolean).join(' · ') || 'Date and time TBA';

  function openDialog() {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    // Open the date picker straight away, so the person can set the date first.
    const dateInput = dialog.querySelector('input[name="match_date"]');
    dateInput?.focus();
    try { dateInput?.showPicker?.(); } catch { /* not every browser allows opening it this way */ }
  }

  return (
    <div className="card match stack">
      <div className="fixture-head">
        <strong>{title}</strong>
        <span className="muted small">{homeName} vs {awayName}</span>
      </div>

      <div className="sched-board">
        <Club name={homeName} logo={homeLogo} />
        <div className="sched-info">
          <span className="sched-when">{when}</span>
          <span className="sched-venue">{initial.venue || 'Venue TBA'}</span>
        </div>
        <Club name={awayName} logo={awayLogo} />
      </div>

      {canEdit && (
        <div className="row">
          <div>
            <button type="button" className="btn" onClick={openDialog}>
              {hasSchedule ? 'Update schedule' : 'Add schedule'}
            </button>
          </div>
        </div>
      )}

      {canEdit && (
      <dialog ref={dialogRef} className="goal-dialog">
        <form action={action} className="stack" onSubmit={() => dialogRef.current?.close()}>
          <input type="hidden" name="mid" value={mid} />
          <strong>Schedule</strong>
          <div className="sched-board sched-board-small">
            <Club name={homeName} logo={homeLogo} />
            <span className="muted small">vs</span>
            <Club name={awayName} logo={awayLogo} />
          </div>
          <label>Date<input name="match_date" type="date" defaultValue={initial.date} /></label>
          <label>Time<input name="match_time" type="time" defaultValue={initial.time} /></label>
          <label>Venue<input name="venue" placeholder="Ground or court" defaultValue={initial.venue} /></label>
          <div className="row">
            <div><button type="button" className="btn" onClick={() => dialogRef.current?.close()}>Cancel</button></div>
            <div><button className="btn">Save schedule</button></div>
          </div>
        </form>
      </dialog>
      )}
    </div>
  );
}
