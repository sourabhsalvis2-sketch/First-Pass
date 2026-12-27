'use client';

import { useState } from 'react';

// Two or three lists behind buttons on a phone. On a computer (wide) they stand side by side instead.
export default function Tabs({ tabs, label = 'Show', wide = false, first = 0 }) {
  const [on, setOn] = useState(first);
  return (
    <>
      <div role="group" aria-label={label} className={wide ? 'seg only-phone' : 'seg'}>
        {tabs.map((t, i) => <button key={t.name} type="button" aria-pressed={on === i} onClick={() => setOn(i)}>{t.name}</button>)}
      </div>
      <div className={wide ? 'cols tabs-wide' : ''}>
        {tabs.map((t, i) => (
          <section key={t.name} className={on === i ? '' : wide ? 'off-phone' : 'off'}>
            {wide && <><h2 className="h2 only-desk">{t.name}</h2><h2 className="sr only-phone">{t.name}</h2></>}
            {t.body}
          </section>
        ))}
      </div>
    </>
  );
}
