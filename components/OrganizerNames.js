'use client';

import { useState } from 'react';

// Organizer names as a list. "Edit" opens the names for changing; Save or Cancel goes back to the list.
export default function OrganizerNames({ organizers, action }) {
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <form action={action} className="section-gap stack" onSubmit={() => setEditing(false)}>
        <div className="row">
          <strong>Organizer names</strong>
        </div>
        <div className="scorer-grid">
          {organizers.map((o) => (
            <label key={o.no}>Organizer {o.no}
              <input name="voter_name" maxLength={20} defaultValue={o.name} placeholder={`Org ${o.no}`} />
            </label>
          ))}
        </div>
        <div className="row">
          <div><button type="button" className="btn ghost" onClick={() => setEditing(false)}>Cancel</button></div>
          <div><button className="btn">Save names</button></div>
        </div>
      </form>
    );
  }

  return (
    <section className="section-gap stack">
      <div className="row">
        <strong>Organizer names</strong>
        <div><button type="button" className="btn ghost" onClick={() => setEditing(true)}>Edit names</button></div>
      </div>
      <ul className="org-list">
        {organizers.map((o) => (
          <li key={o.no}>
            <span className="muted small">Organizer {o.no}</span>
            <b>{o.name || `Org ${o.no}`}</b>
          </li>
        ))}
      </ul>
    </section>
  );
}
