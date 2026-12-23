import fs from 'node:fs';
import path from 'node:path';

const filePath = path.resolve('ofertas.json');
const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
const ofertas = Array.isArray(data.ofertas) ? data.ofertas : [];

const errors = [];
for (const o of ofertas) {
  const id = o.id || '(sem id)';
  if (!String(o.titulo || '').trim()) errors.push(`${id}: título vazio`);
  if (!(Number(o.precoPor) > 0)) errors.push(`${id}: precoPor inválido (${o.precoPor})`);
  if (!/^https:\/\/.+/.test(String(o.imagem || ''))) errors.push(`${id}: imagem inválida (${o.imagem})`);

  const link = String(o.linkAfiliado || '');
  const validAff =
    (link.includes('mercadolivre.com.br') && link.includes('matt_tool=45230315') && link.includes('matt_word=vitrine_site')) ||
    (link.includes('amazon.com.br') && link.includes('tag=pegatudo-20')) ||
    link.includes('s.shopee.com.br/');
  if (!validAff) errors.push(`${id}: linkAfiliado sem tag/domínio válido (${link})`);
}

if (errors.length > 0) {
  console.error('FALHA NA VALIDAÇÃO DE ofertas.json:\n - ' + errors.join('\n - '));
  process.exit(1);
}

console.log(`OK: ${ofertas.length} ofertas validadas com sucesso em ofertas.json.`);
