import { redirect } from 'next/navigation';
import ScheduleDesk from '@/components/ScheduleDesk';
import { StaffNav } from '@/components/Staff';
import { staffPage } from '@/lib/admin';
import { byDay, byKickoff, isDone, shortName, stateOf } from '@/lib/matches';
import { missingPairs } from '@/lib/pairs';
import { clock, dayWord } from '@/lib/time';
import { loadTournament } from '@/lib/tournament';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Schedule' };

export default async function SchedulePage({ searchParams }) {
  const { isMaster, rates, t } = await staffPage(searchParams, { master: true });
  if (!t) redirect('/admin/tournaments');
  const { teams, teamById, matches } = await loadTournament(t);
  const side = (id) => { const x = teamById.get(id); return { id, name: x?.name || 'To be decided', short: shortName(x?.name || ''), logo_url: x?.logo_url || null, color: x?.color, ink: x?.ink }; };
  const left = matches.filter((m) => stateOf(m) === 'next').sort(byKickoff);
  const venues = [...new Set(left.map((m) => m.venue || ''))];
  const byName = [...teams].sort((a, b) => a.name.localeCompare(b.name));
  const missing = missingPairs(byName, matches);
  const count = (id) => missing.filter((p) => p.includes(id)).length;
  // The team without matches is the one that misses all of its pairs.
  const without = byName.filter((x) => count(x.id) === (teams.length - 1) * 2).map((x) => x.name);
  const who = { isMaster, rates, tname: t.name };
  return (
    <div className="page">
      <ScheduleDesk who={who} tid={t.id} total={matches.length} finished={matches.filter(isDone).length} finalSet={matches.some((m) => m.stage === 'final')}
        teams={byName.map((x) => side(x.id))} missing={{ n: missing.length, teams: without.length ? without : byName.filter((x) => count(x.id)).map((x) => x.name) }}
        venue={venues.length === 1 ? venues[0] : ''}
        days={byDay(left).map(({ day, list }) => ({ day, words: dayWord(list[0]), list: list.map((m) => ({ id: m.id, home: side(m.home_team_id), away: side(m.away_team_id), final: m.stage === 'final', date: m.match_date || '', time: m.match_time ? String(m.match_time).slice(0, 5) : '', clock: clock(m.match_time), venue: m.venue || '' })) }))} />
      <StaffNav who={who} on="/admin/tournament" />
    </div>
  );
}
