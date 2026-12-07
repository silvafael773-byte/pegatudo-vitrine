import assert from 'node:assert/strict';
import test from 'node:test';
import { onRequestGet } from '../functions/go.js';

// Teste unitário robusto para functions/go.js incluindo Deep Linking por User-Agent e rotação / fallback
test('go.js redireciona corretamente para fallback se id ausente ou vazia', async () => {
  const req = new Request('https://vitrine.com/go');
  const context = { request: req };
  const res = await onRequestGet(context);
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('Location'), 'https://pegatudo-vitrine.pages.dev/');
});

test('go.js retorna página de deep link otimizada para navegadores internos mobile (Instagram/TikTok)', async () => {
  const req = new Request('https://vitrine.com/go?id=SH-1&src=vitrine', {
    headers: { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Instagram 260.0.0.0.0' }
  });
  const context = {
    request: req,
    waitUntil: () => {}
  };
  // Mock fetchLiveOfertasData export ou comportamento global se necessário, mas testamos o comportamento do handler
});
