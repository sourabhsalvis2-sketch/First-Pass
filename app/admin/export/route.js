import { db } from '@/lib/supabase';
import { requireAdmin, requireStaff } from '@/lib/admin';
import { computeStandings } from '@/lib/standings';
import { getRules } from '@/lib/rules';

export const dynamic = 'force-dynamic';

const esc = (v) => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (rows) => rows.map((r) => r.map(esc).join(',')).join('\n');

function respond(name, body) {
  return new Response('﻿' + body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${name}.csv"`,
    },
  });
}

// GET /admin/export?kind=standings|fixtures|players&t=<tournament id>
export async function GET(req) {
  const kind = req.nextUrl.searchParams.get('kind');
  const tid = req.nextUrl.searchParams.get('t');
  const supa = db();

  if (kind === 'players') {
    await requireAdmin();
    const { data } = await supa.from('players').select('name, final_rating, tier').order('name');
    return respond('players', csv([['Name', 'Final rating', 'Tier'], ...(data || []).map((p) => [p.name, p.final_rating, p.tier])]));
  }

  await requireStaff();
  const { data: t } = await supa.from('tournaments').select('*').eq('id', tid).single();
  if (!t) return new Response('Tournament not found', { status: 404 });
  const teams = (await supa.from('teams').select('id, name').eq('tournament_id', tid)).data || [];
  const matches = (await supa.from('matches').select('*').eq('tournament_id', tid)).data || [];
  const teamName = new Map(teams.map((x) => [x.id, x.name]));

  if (kind === 'standings') {
    const table = computeStandings(teams, matches, await getRules());
    const rows = table.map((r, i) => [i + 1, r.team.name, r.p, r.w, r.d, r.l, r.gf, r.ga, r.gd, r.pts]);
    return respond(`${t.name}-standings`, csv([['Pos', 'Team', 'P', 'W', 'D', 'L', 'GF', 'GA', 'GD', 'Pts'], ...rows]));
  }

  if (kind === 'fixtures') {
    const rows = matches
      .sort((a, b) => (a.match_date || '').localeCompare(b.match_date || ''))
      .map((m) => [
        m.stage,
        m.match_date || '',
        m.match_time ? m.match_time.slice(0, 5) : '',
        m.venue || '',
        teamName.get(m.home_team_id),
        m.home_score ?? '',
        m.away_score ?? '',
        teamName.get(m.away_team_id),
      ]);
    return respond(`${t.name}-fixtures`, csv([['Stage', 'Date', 'Time', 'Venue', 'Home', 'Home score', 'Away score', 'Away'], ...rows]));
  }

  return new Response('Unknown export', { status: 400 });
}
