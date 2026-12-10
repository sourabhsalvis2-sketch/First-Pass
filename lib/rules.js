import { db } from '@/lib/supabase';
import { DEFAULT_RULES } from '@/lib/standings';

// League rules are global (one set for every tournament), stored in rule_settings row id=1.
export async function getRules() {
  const { data } = await db().from('rule_settings').select('*').eq('id', 1).maybeSingle();
  return {
    points_win: data?.points_win ?? DEFAULT_RULES.points_win,
    points_draw: data?.points_draw ?? DEFAULT_RULES.points_draw,
    points_loss: data?.points_loss ?? DEFAULT_RULES.points_loss,
    tiebreakers: data?.tiebreakers?.length ? data.tiebreakers : DEFAULT_RULES.tiebreakers,
    rules_text: data?.rules_text || '',
  };
}
