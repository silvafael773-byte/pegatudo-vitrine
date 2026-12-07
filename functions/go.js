import { fetchLiveOfertasData } from './_ofertas.js';

const N8N_CLICK_WEBHOOK = 'http://163-176-38-216.sslip.io:5678/webhook/pegatudo-click';
const FALLBACK_URL = 'https://pegatudo-vitrine.pages.dev/';

function isValidHttpUrl(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url.trim());
}

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const ofertaId = (url.searchParams.get('id') || '').trim();
  const requestedSource = (url.searchParams.get('src') || 'vitrine').trim();
  const allowedSources = new Set(['vitrine', 'whatsapp', 'telegram', 'stories']);
  const origem = allowedSources.has(requestedSource) ? requestedSource : 'vitrine';

  if (!ofertaId) {
    return Response.redirect(FALLBACK_URL, 302);
  }

  let oferta = null;
  try {
    const data = await fetchLiveOfertasData(context);
    const lista = Array.isArray(data?.ofertas) ? data.ofertas : [];
    oferta = lista.find((o) => o && String(o.id) === ofertaId) || null;
    if (!oferta) {
      const freshData = await fetchLiveOfertasData(context, { bypassCache: true });
      const freshLista = Array.isArray(freshData?.ofertas) ? freshData.ofertas : [];
      oferta = freshLista.find((o) => o && String(o.id) === ofertaId) || null;
    }
  } catch (_) {}

  const rawTargetUrl = oferta?.linkAfiliado || oferta?.offerLink;
  const targetUrl = oferta && isValidHttpUrl(rawTargetUrl)
    ? rawTargetUrl.trim()
    : `${FALLBACK_URL}?oferta=${encodeURIComponent(ofertaId)}`;

  const payload = {
    id: ofertaId,
    loja: String(oferta?.loja || 'DESCONHECIDA'),
    categoria: String(oferta?.categoria || 'OUTROS'),
    origem,
  };

  if (typeof context.waitUntil === 'function') {
    context.waitUntil(
      fetch(N8N_CLICK_WEBHOOK, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).catch(() => {})
    );
  }

  return Response.redirect(targetUrl, 302);
}
