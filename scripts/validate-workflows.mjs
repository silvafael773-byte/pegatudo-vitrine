import fs from 'node:fs/promises';
import path from 'node:path';

const workflowsDirectory = path.join(process.cwd(), 'workflows');
const files = (await fs.readdir(workflowsDirectory))
  .filter((file) => file.endsWith('.json'))
  .sort();
if (!files.length) throw new Error('Nenhum workflow JSON encontrado.');

for (const file of files) {
  const filePath = path.join(workflowsDirectory, file);
  const workflow = JSON.parse(await fs.readFile(filePath, 'utf8'));
  if (!workflow.name || !Array.isArray(workflow.nodes) || !workflow.connections) {
    throw new Error(`${file}: estrutura n8n incompleta.`);
  }
  const names = new Set();
  for (const node of workflow.nodes) {
    if (!node.name || !node.type || names.has(node.name)) {
      throw new Error(`${file}: nó sem nome/tipo ou nome duplicado.`);
    }
    names.add(node.name);
    if (node.type === 'n8n-nodes-base.code') {
      try {
        new Function(node.parameters.jsCode || '');
      } catch (error) {
        throw new Error(`${file} / ${node.name}: JavaScript inválido: ${error.message}`);
      }
    }
  }
  for (const [source, connection] of Object.entries(workflow.connections)) {
    if (!names.has(source)) throw new Error(`${file}: conexão parte de nó inexistente "${source}".`);
    for (const output of connection.main || []) {
      for (const target of output || []) {
        if (!names.has(target.node)) throw new Error(`${file}: conexão aponta para nó inexistente "${target.node}".`);
      }
    }
  }
}

const shopee = JSON.parse(await fs.readFile(path.join(workflowsDirectory, 'workflow-pegatudo-shopee-pronto.json'), 'utf8'));
const signatureCode = shopee.nodes.find((node) => node.name === 'Assinar busca Shopee (SHA-256 puro)')?.parameters.jsCode || '';
const prepareCode = shopee.nodes.find((node) => node.name === 'Preparar mensagens dos itens alterados')?.parameters.jsCode || '';
const telegram = shopee.nodes.find((node) => node.name === 'Enviar Telegram @pegatudo_ofertas');
if (!signatureCode.includes('productOfferV2') || !signatureCode.includes('shopeeOfferV2') || !signatureCode.includes('sortType: 2')) {
  throw new Error('Workflow Shopee sem busca ordenada e consulta opcional de campanhas.');
}
if (!prepareCode.includes("'',\\n    '👀 Ver na vitrine") || !prepareCode.includes('https://pegatudo-vitrine.pages.dev/go?id=')) {
  throw new Error('Workflow Shopee sem espaçamento/click URL de Telegram esperados.');
}
if (!String(telegram?.parameters?.jsonBody || '').includes('src=telegram')) {
  throw new Error('Workflow Shopee sem directUrl rastreável no corpo JSON do Telegram.');
}

console.log(`[validate:workflows] ${files.length} workflows JSON e seus nós/links passaram.`);
