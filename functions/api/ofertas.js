import { fetchLiveOfertasData } from '../_ofertas.js';

export async function onRequestGet(context) {
  const data = await fetchLiveOfertasData(context);
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=120, s-maxage=150',
    },
  });
}
