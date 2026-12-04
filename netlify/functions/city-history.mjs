import { historyAPI } from '../../server/history.mjs';
import { createSupabaseHistory } from '../../server/supabase-history.mjs';

export const config = { path: '/games/business/api/*' };

export default async function handler(request, context) {
  try {
    const { SUPABASE_URL, SUPABASE_SECRET_KEY, ADMIN_SETUP_TOKEN, ADMIN_SESSION_SECRET } = process.env;
    const HISTORY_STORE = createSupabaseHistory(SUPABASE_URL, SUPABASE_SECRET_KEY);
    return await historyAPI(request, { HISTORY_STORE, ADMIN_SETUP_TOKEN, ADMIN_SESSION_SECRET }, context.ip ?? 'unknown');
  } catch (error) {
    console.error('City Exchange history failure:', error.name, error.message);
    return Response.json({ error: 'Match history is unavailable right now.' }, {
      status: 503, headers: { 'Cache-Control': 'no-store' },
    });
  }
}
