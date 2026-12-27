// Dates and times as people at the ground read them.
// Matches are stored as a plain date and time, so "today" has to be worked out in the tournament's own
// time zone, not the server's. Set SITE_TIMEZONE if the tournament moves somewhere else.
export const TIME_ZONE = process.env.SITE_TIMEZONE || 'Asia/Kolkata';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// Today's date at the tournament, as 2026-12-28.
export function today(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

const parts = (d) => {
  const [y, m, day] = String(d).slice(0, 10).split('-').map(Number);
  return { y, m, day, week: new Date(Date.UTC(y, m - 1, day)).getUTCDay() };
};

// "Monday 28 December"
export function longDay(d) {
  if (!d) return 'Date to be set';
  const p = parts(d);
  return `${DAYS[p.week]} ${p.day} ${MONTHS[p.m - 1]}`;
}
// "Sunday 10 May 2026"
export const fullDay = (d) => (d ? `${longDay(d)} ${parts(d).y}` : longDay(d));
// "Sat 2 Jan"
export function shortDay(d) {
  if (!d) return 'date to be set';
  const p = parts(d);
  return `${DAYS[p.week].slice(0, 3)} ${p.day} ${MONTHS[p.m - 1].slice(0, 3)}`;
}

// "7:15 PM", and "7:15" for the large one between the teams.
export function clock(t, bare = false) {
  if (!t) return '';
  const [h, m] = String(t).split(':').map(Number);
  const s = `${h % 12 || 12}:${String(m).padStart(2, '0')}`;
  return bare ? s : `${s} ${h >= 12 ? 'PM' : 'AM'}`;
}

// The time of day of a moment in time, such as when a goal was scored: "6:24 PM"
export function clockOf(moment) {
  if (!moment) return '';
  const t = new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(moment));
  return clock(t);
}

// "Tonight", "Today", or the day itself.
export function dayWord(m, now = today()) {
  if (m.match_date !== now) return longDay(m.match_date);
  return m.match_time && Number(String(m.match_time).slice(0, 2)) < 17 ? 'Today' : 'Tonight';
}

// "Tonight at 7:15 PM", "Saturday 2 January at 6:00 PM", "Date to be set"
export function whenWords(m, now = today()) {
  const day = dayWord(m, now);
  return m.match_time ? `${day} at ${clock(m.match_time)}` : day;
}
