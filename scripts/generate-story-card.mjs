import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = process.cwd();
const OFFERS_FILE = path.join(ROOT, 'ofertas.json');
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const IMAGE_TIMEOUT_MS = 10000;

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapTitle(title, maxChars = 32, maxLines = 2) {
  const words = String(title || 'Oferta PegaTudo').trim().split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (candidate.length > maxChars && line) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines) break;
    } else {
      line = candidate;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].replace(/[.…]+$/, '')}…`;
  }
  return lines;
}

function formatPrice(value) {
  const price = Number(value);
  if (!Number.isFinite(price) || price <= 0) return '';
  return price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function getOfferById(data, id) {
  if (!data || !Array.isArray(data.ofertas)) {
    throw new Error('ofertas.json precisa conter um array "ofertas".');
  }
  const offer = data.ofertas.find((entry) => entry && String(entry.id) === String(id));
  if (!offer) throw new Error(`Oferta "${id}" não encontrada em ofertas.json.`);
  return offer;
}

async function fetchProductImage(imageUrl) {
  let parsed;
  try {
    parsed = new URL(String(imageUrl || ''));
  } catch {
    throw new Error('A oferta não contém uma URL de imagem válida.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('A imagem do produto precisa usar HTTPS.');
  }

  const response = await fetch(parsed, {
    redirect: 'error',
    signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Falha ao carregar imagem do produto: HTTP ${response.status}.`);
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.toLowerCase().startsWith('image/')) {
    throw new Error(`URL da oferta não retornou uma imagem (content-type: ${contentType || 'ausente'}).`);
  }
  const declaredLength = Number(response.headers.get('content-length') || 0);
  if (declaredLength > MAX_IMAGE_BYTES) throw new Error('A imagem do produto excede 8 MB.');
  const buffer = Buffer.from(await response.arrayBuffer());
  if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) throw new Error('A imagem do produto é vazia ou excede 8 MB.');
  return buffer;
}

function buildArtwork(offer) {
  const title = wrapTitle(offer.titulo);
  const coupon = String(offer.coupon || offer.cupom || '').trim();
  const price = Number(offer.precoPor || 0);
  const originalPrice = Number(offer.originalPrice || offer.precoDe || offer.preco_original || 0);
  const discount = Number(
    offer.discountPercent ||
    (originalPrice > price && price > 0 ? Math.round((1 - price / originalPrice) * 100) : 0)
  );
  const titleText = title.map((line, index) =>
    `<text x="84" y="${1270 + index * 64}" class="title">${escapeXml(line)}</text>`
  ).join('');
  const oldPriceText = originalPrice > price && price > 0
    ? `<text x="86" y="1460" class="old">De ${escapeXml(formatPrice(originalPrice))}</text>`
    : '';
  const discountText = discount > 0
    ? `<rect x="775" y="1494" width="220" height="76" rx="38" fill="#ffcc33"/><text x="885" y="1545" class="discount" text-anchor="middle">-${discount}% OFF</text>`
    : '';
  const priceText = price > 0
    ? `<text x="84" y="${oldPriceText ? 1558 : 1518}" class="price">${escapeXml(formatPrice(price))}</text>`
    : '<text x="84" y="1518" class="price">Confira a oferta</text>';
  const couponText = coupon
    ? `<rect x="76" y="1640" width="928" height="128" rx="28" fill="#fff3c4"/><text x="112" y="1693" class="coupon-label">CUPOM OFICIAL</text><text x="112" y="1741" class="coupon-code">${escapeXml(coupon)}</text><text x="966" y="1724" class="copy" text-anchor="end">COPIAR</text>`
    : '';
  const ctaY = coupon ? 1778 : 1665;

  return Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#0b1c3a"/>
          <stop offset="1" stop-color="#123f81"/>
        </linearGradient>
        <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#ffbf24"/>
          <stop offset="1" stop-color="#ffdf70"/>
        </linearGradient>
        <style>
          .brand { font: 900 46px Arial,sans-serif; fill: #fff; letter-spacing: 1px; }
          .tagline { font: 600 22px Arial,sans-serif; fill: #c9dcff; }
          .eyebrow { font: 800 24px Arial,sans-serif; fill: #10254a; letter-spacing: 2px; }
          .title { font: 800 44px Arial,sans-serif; fill: #132546; }
          .old { font: 600 30px Arial,sans-serif; fill: #69758b; text-decoration: line-through; }
          .price { font: 900 66px Arial,sans-serif; fill: #0c3470; }
          .discount { font: 900 30px Arial,sans-serif; fill: #132546; }
          .coupon-label { font: 800 20px Arial,sans-serif; fill: #775300; letter-spacing: 2px; }
          .coupon-code { font: 900 35px Arial,sans-serif; fill: #10254a; }
          .copy { font: 800 20px Arial,sans-serif; fill: #775300; }
          .cta { font: 900 32px Arial,sans-serif; fill: #132546; letter-spacing: 1px; }
          .footer { font: 600 20px Arial,sans-serif; fill: #d3e2ff; }
        </style>
      </defs>
      <rect width="1080" height="1920" fill="url(#bg)"/>
      <circle cx="1020" cy="210" r="220" fill="#ffffff" opacity=".045"/>
      <circle cx="15" cy="1000" r="260" fill="#ffcb3d" opacity=".07"/>
      <rect x="44" y="54" width="86" height="86" rx="24" fill="url(#accent)"/>
      <text x="87" y="112" text-anchor="middle" font-family="Arial,sans-serif" font-size="54" font-weight="900" fill="#10254a">P</text>
      <text x="154" y="98" class="brand">PEGA TUDO</text>
      <text x="156" y="132" class="tagline">OFERTAS QUE VALEM A PENA</text>
      <rect x="76" y="202" width="928" height="70" rx="35" fill="url(#accent)"/>
      <text x="540" y="249" text-anchor="middle" class="eyebrow">ACHADO DO DIA</text>
      <rect x="70" y="318" width="940" height="880" rx="42" fill="#ffffff"/>
      <rect x="98" y="346" width="884" height="824" rx="30" fill="#f7f9fc"/>
      <text x="84" y="1250" class="eyebrow">${escapeXml(String(offer.marketplace || offer.loja || 'OFERTA').toUpperCase())}</text>
      ${titleText}
      ${oldPriceText}
      ${priceText}
      ${discountText}
      ${couponText}
      <rect x="76" y="${ctaY}" width="928" height="94" rx="47" fill="url(#accent)"/>
      <text x="540" y="${ctaY + 60}" class="cta" text-anchor="middle">APROVEITE AGORA</text>
      <text x="540" y="1884" class="footer" text-anchor="middle">PegaTudo Ofertas  •  pegatudo-vitrine.pages.dev</text>
    </svg>
  `);
}

export async function createStoryCard(offer, outputPath, options = {}) {
  if (!offer || typeof offer !== 'object') throw new Error('Informe os dados de uma oferta.');
  const image = options.imageBuffer || await fetchProductImage(offer.imagem);
  const productImage = await sharp(image)
    .rotate()
    .resize(800, 760, { fit: 'contain', background: '#ffffff' })
    .png()
    .toBuffer();
  const output = path.resolve(outputPath);
  await sharp(buildArtwork(offer))
    .composite([{ input: productImage, left: 140, top: 378 }])
    .png()
    .toFile(output);
  return output;
}

async function main() {
  const args = process.argv.slice(2);
  const valueAfter = (flag) => {
    const index = args.indexOf(flag);
    return index >= 0 ? args[index + 1] : '';
  };
  const id = valueAfter('--id');
  if (!id) throw new Error('Uso: npm run story-card -- --id <ID> [--output <arquivo.png>]');
  const data = JSON.parse(await fs.readFile(OFFERS_FILE, 'utf8'));
  const offer = getOfferById(data, id);
  const output = valueAfter('--output') || path.join(ROOT, `story-${String(id).replace(/[^a-zA-Z0-9_-]/g, '_')}.png`);
  const savedPath = await createStoryCard(offer, output);
  console.log(`Card 1080x1920 criado: ${savedPath}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(`[story-card] ${error.message}`);
    process.exitCode = 1;
  });
}
