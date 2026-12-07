export async function unshortenUrl(url) {
  if (!url || typeof url !== 'string') return '';
  let current = url.trim();
  const shortDomains = ['meli.la', 'mercadolivre.com/sec', 'bit.ly', 'amzn.to', 'a.co', 's.shopee.com.br'];
  const isShort = shortDomains.some(d => current.includes(d));
  if (!isShort) return current;

  try {
    const res = await fetch(current, { method: 'HEAD', redirect: 'follow' });
    if (res.url) return res.url;
  } catch {
    try {
      const resGet = await fetch(current, { method: 'GET', redirect: 'follow' });
      if (resGet.url) return resGet.url;
    } catch {}
  }
  return current;
}

export function cleanCanonicalMlUrl(url) {
  if (!url || typeof url !== 'string') return '';
  let clean = url.split('#')[0].split('?')[0];
  const mlbMatch = clean.match(/(MLB-?\d+)/i);
  if (mlbMatch) {
    const digits = mlbMatch[1].replace(/\D/g, '');
    return `https://produto.mercadolivre.com.br/MLB-${digits}`;
  }
  const itemMatch = clean.match(/\/p\/(MLB\d+)/i);
  if (itemMatch) {
    return `https://www.mercadolivre.com.br/p/${itemMatch[1].toUpperCase()}`;
  }
  return clean;
}

export function generateMlAffiliateLink(canonicalUrl, mattTool = '12345678', mattWord = 'pegatudo') {
  if (!canonicalUrl) return '';
  const clean = cleanCanonicalMlUrl(canonicalUrl);
  const separator = clean.includes('?') ? '&' : '?';
  return `${clean}${separator}matt_tool=${encodeURIComponent(mattTool)}&matt_word=${encodeURIComponent(mattWord)}`;
}
