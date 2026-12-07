import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanCanonicalMlUrl, generateMlAffiliateLink } from './ml-affiliate.mjs';

test('cleanCanonicalMlUrl normaliza URLs do Mercado Livre com MLB', () => {
  const raw = 'https://produto.mercadolivre.com.br/MLB-123456789-produto-legal_JM?matt_tool=999&matt_word=abc#origin=vip';
  const expected = 'https://produto.mercadolivre.com.br/MLB-123456789';
  assert.equal(cleanCanonicalMlUrl(raw), expected);
});

test('generateMlAffiliateLink injeta matt_tool e matt_word corretamente', () => {
  const url = 'https://produto.mercadolivre.com.br/MLB-987654321';
  const affiliate = generateMlAffiliateLink(url, '87654321', 'vitrinepro');
  assert.equal(affiliate, 'https://produto.mercadolivre.com.br/MLB-987654321?matt_tool=87654321&matt_word=vitrinepro');
});
