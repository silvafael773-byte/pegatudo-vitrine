const RAW_OFERTAS_URL = 'https://raw.githubusercontent.com/silvafael773-byte/pegatudo-vitrine/main/ofertas.json';
const CACHE_TTL_SECONDS = 150;

export async function fetchLiveOfertasData(context) {
  try {
    const resp = await fetch(RAW_OFERTAS_URL, {
      cf: { cacheTtl: CACHE_TTL_SECONDS, cacheEverything: true },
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
