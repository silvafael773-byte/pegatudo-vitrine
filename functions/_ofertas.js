const RAW_OFERTAS_URL = 'https://raw.githubusercontent.com/silvafael773-byte/pegatudo-vitrine/main/ofertas.json';
const CACHE_TTL_SECONDS = 150;

export async function fetchLiveOfertasData(context, options = {}) {
  const bypassCache = Boolean(options?.bypassCache);
  try {
    const fetchUrl = bypassCache ? `${RAW_OFERTAS_URL}?t=${Date.now()}` : RAW_OFERTAS_URL;
    const resp = await fetch(fetchUrl, {
      ...(bypassCache ? { cache: 'no-store' } : {}),
      cf: { cacheTtl: bypassCache ? 0 : CACHE_TTL_SECONDS, cacheEverything: !bypassCache },
      headers: { Accept: 'application/json' },
    });
    if (resp.ok) {
      return await resp.json();
    }
  } catch (_) {}

  try {
    const assetUrl = new URL('/ofertas.json', context.request.url);
    const fallbackResp = await context.env.ASSETS.fetch(assetUrl);
    if (fallbackResp.ok) {
      return await fallbackResp.json();
    }
  } catch (_) {}

  return { config: {}, ofertas: [] };
}
