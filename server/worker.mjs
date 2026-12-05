const assetHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
    "img-src 'self' https://raw.githubusercontent.com; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/games/business/api/')) {
      try {
        return await historyAPI(request, env);
      } catch (cause) {
        console.error('Match history request failed', cause);
        return error('Match history is unavailable right now.', 500);
      }
    }
    if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method not allowed.', { status: 405 });
    let path = url.pathname;
    if (['/games/business/admin', '/games/business/admin/', '/games/business/admin/index.html'].includes(path)) {
      return Response.redirect(new URL('/admin/', url), 302);
    }
    if (path.endsWith('/index.html')) path = path.slice(0, -10);
    if (!path.endsWith('/') && assets[path + '/']) {
      url.pathname = path + '/';
      return Response.redirect(url, 308);
    }
    const asset = assets[path];
    if (!asset) {
      const photo = path.slice(1);
      if (photos.has(photo)) {
        return Response.redirect('https://raw.githubusercontent.com/ultrabotverified/My-site/main/' + photo, 302);
      }
      return new Response('Page not found.', { status: 404, headers: assetHeaders });
    }
    const body = request.method === 'HEAD' ? null :
      asset.binary ? Uint8Array.from(atob(asset.body), byte => byte.charCodeAt(0)) : asset.body;
    return new Response(body, {
      headers: {
        ...assetHeaders,
        'Content-Type': asset.type,
        'Cache-Control': asset.binary ? 'public, max-age=3600' : 'no-cache',
      },
    });
  },
};
