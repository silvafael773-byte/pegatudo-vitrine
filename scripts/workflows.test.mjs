import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';

const workflowPath = (name) => path.join(process.cwd(), 'workflows', name);

test('workflow de link rápido autoriza as duas origens e liga entrada, enriquecimento e publicação', async () => {
  const workflow = JSON.parse(await fs.readFile(
    workflowPath('workflow-pegatudo-clonador-link-rapido.json'),
    'utf8'
  ));
  const nodes = new Map(workflow.nodes.map((node) => [node.name, node]));
  assert.equal(workflow.active, false);
  assert.equal(nodes.get('Webhook Evolution API')?.type, 'n8n-nodes-base.webhook');
  assert.equal(nodes.get('Telegram Trigger')?.type, 'n8n-nodes-base.telegramTrigger');
  assert.ok(nodes.get('Normalizar entrada e autorizar origem')?.parameters.jsCode.includes('MONITORED_WHATSAPP_GROUPS'));
  assert.ok(nodes.get('Normalizar entrada e autorizar origem')?.parameters.jsCode.includes('MONITORED_TELEGRAM_CHAT_IDS'));
  assert.ok(nodes.get('Reescrever copy com Gemini')?.parameters.url.includes('GEMINI_API_KEY'));
  assert.ok(nodes.get('Consultar produto e converter afiliado')?.parameters.url.includes('PRODUCT_ADAPTER_URL'));
  assert.ok(nodes.get('Atualizar ofertas.json no GitHub'));
  assert.ok(nodes.get('Intervalo entre disparos (3 s)'));
});

test('workflow Shopee conserva o filtro anti-repetição por sete dias', async () => {
  const workflow = JSON.parse(await fs.readFile(
    workflowPath('workflow-pegatudo-shopee-pronto.json'),
    'utf8'
  ));
  const mergeCode = workflow.nodes.find((node) => node.name === 'Mesclar ofertas e preparar Base64').parameters.jsCode;
  assert.match(mergeCode, /const NOTIFY_COOLDOWN_MS = 7 \* 24 \* 60 \* 60 \* 1000/);
});
