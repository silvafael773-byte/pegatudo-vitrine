import links from '../../links.json';
export async function onRequestGet(context) {
  const { slug } = context.params;
  const destino = links.ofertas[slug];
  if (!destino) {
    return Response.redirect('https://pegatudo-vitrine.pages.dev', 302);
  }
  return Response.redirect(destino, 302);
}
