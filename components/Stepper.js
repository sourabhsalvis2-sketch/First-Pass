'use client';

import Icon from './Icon';

// A number with a minus and a plus.
export default function Stepper({ label, value, max = 20, onChange }) {
  return (
    <div className="step">
      <span>{label}</span>
      <button type="button" aria-label={`${label}: one less`} disabled={value <= 0} onClick={() => onChange(Math.max(0, value - 1))}><Icon name="less" size={22} /></button>
      <output aria-label={label}>{value}</output>
      <button type="button" aria-label={`${label}: one more`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}><Icon name="plus" size={22} /></button>
    </div>
  );
}
