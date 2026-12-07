import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import sharp from 'sharp';
import { createStoryCard, getOfferById } from './generate-story-card.mjs';

test('gera card PNG vertical 1080x1920 com cupom', async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'pegatudo-card-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const output = path.join(directory, 'offer.png');
  const imageBuffer = await sharp({
    create: { width: 40, height: 40, channels: 3, background: '#ffcc33' },
  }).png().toBuffer();

  await createStoryCard({
    titulo: 'Produto de teste PegaTudo',
    marketplace: 'shopee',
    precoPor: 49.9,
    originalPrice: 99.9,
    discountPercent: 50,
    coupon: 'PEGA10',
  }, output, { imageBuffer });

  const metadata = await sharp(output).metadata();
  assert.equal(metadata.format, 'png');
  assert.equal(metadata.width, 1080);
  assert.equal(metadata.height, 1920);
});

test('localiza oferta por ID e apresenta erro quando não existe', () => {
  const data = { ofertas: [{ id: 'ML-1' }] };
  assert.equal(getOfferById(data, 'ML-1').id, 'ML-1');
  assert.throws(() => getOfferById(data, 'ausente'), /não encontrada/);
});
