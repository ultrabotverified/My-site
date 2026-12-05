import { historyAPI } from '../../server/history.mjs';
import { createSupabaseHistory } from '../../server/supabase-history.mjs';

import { createGalleryAPI } from '../../server/gallery.mjs';
import { createNewsAPI } from '../../server/news.mjs';

export const config = { path: '/games/business/api/*' };

export default async function handler(request, context) {
  try {
    const { SUPABASE_URL, SUPABASE_SECRET_KEY, ADMIN_SETUP_TOKEN, ADMIN_SESSION_SECRET } = process.env;
    const HISTORY_STORE = createSupabaseHistory(SUPABASE_URL, SUPABASE_SECRET_KEY);
    const GALLERY_API = HISTORY_STORE && createGalleryAPI(HISTORY_STORE);
    const NEWS_API = HISTORY_STORE && createNewsAPI(HISTORY_STORE);
    return await historyAPI(request, { HISTORY_STORE, GALLERY_API, NEWS_API, ADMIN_SETUP_TOKEN, ADMIN_SESSION_SECRET },
      context.ip ?? 'unknown');
  } catch (error) {
    console.error('City Exchange history failure:', error.name, error.message);
    return Response.json({ error: 'This service is unavailable right now.' }, {
      status: 503, headers: { 'Cache-Control': 'no-store' },
    });
  }
}
