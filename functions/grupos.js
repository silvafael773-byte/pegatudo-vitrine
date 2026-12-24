import links from '../links.json';
export async function onRequestGet() {
  const grupoAtivo = links.grupos.ativo || 'https://pegatudo-vitrine.pages.dev';
  return Response.redirect(grupoAtivo, 302);
}
