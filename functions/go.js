export async function onRequest(context) {
  const urlObj = new URL(context.request.url);
  const searchParams = urlObj.searchParams;

  const rawDestination = searchParams.get('url') || searchParams.get('destino') || searchParams.get('to') || '';
  const title = searchParams.get('titulo') || searchParams.get('title') || 'Oferta Especial';
  const store = searchParams.get('loja') || searchParams.get('store') || 'PegaTudo';
  const price = searchParams.get('preco') || searchParams.get('price') || '';

  function isValidHttpUrl(string) {
    try {
      const parsed = new URL(string);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch (_) {
      return false;
    }
  }

  const fallbackUrl = 'https://pegatudo-vitrine.pages.dev/';

  if (!isValidHttpUrl(rawDestination)) {
    return Response.redirect(fallbackUrl, 302);
  }

  const destination = rawDestination;

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  const safeDestination = escapeHtml(destination);
  const safeTitle = escapeHtml(title);
  const safeStore = escapeHtml(store);
  const safePrice = price ? escapeHtml(price) : '';

  const html = `<!DOCTYPE html>
<html lang="pt-BR" class="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Redirecionando para ${safeTitle} - PegaTudo</title>
  <meta http-equiv="refresh" content="2;url=${safeDestination}">
  <meta name="robots" content="noindex, nofollow">
  <script src="https://cdn.tailwindcss.com"></script>
  <script>
    tailwind.config = {
      darkMode: 'class',
      theme: {
        extend: {
          colors: {
            brand: {
              DEFAULT: '#f97316',
              dark: '#ea580c',
              light: '#fb923c'
            }
          }
        }
      }
    }
  </script>
</head>
<body class="bg-[#0b1120] text-slate-100 min-h-screen flex items-center justify-center p-4 antialiased font-sans">
  <div class="max-w-md w-full bg-slate-900/80 backdrop-blur-md border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl text-center space-y-6">
    
    <!-- Verified Badge -->
    <div class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-medium tracking-wide">
      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"></path>
      </svg>
      Link Verificado • PegaTudo
    </div>

    <!-- Store & Title -->
    <div class="space-y-2">
      <div class="inline-block px-2.5 py-1 rounded bg-slate-800 text-slate-300 text-xs font-semibold tracking-wider uppercase">
        ${safeStore}
      </div>
      <h1 class="text-xl sm:text-2xl font-bold text-white leading-tight line-clamp-2">
        ${safeTitle}
      </h1>
      ${safePrice ? `<div class="text-2xl font-extrabold text-[#f97316] pt-1">${safePrice}</div>` : ''}
    </div>

    <!-- Spinner & Redirect Info -->
    <div class="space-y-3 py-2">
      <div class="flex justify-center items-center">
        <div class="animate-spin rounded-full h-10 w-10 border-2 border-[#f97316] border-t-transparent"></div>
      </div>
      <p class="text-xs text-slate-400">
        Você está sendo redirecionado para a loja parceira em instantes...
      </p>
    </div>

    <!-- Manual Action Button -->
    <div class="space-y-4 pt-2">
      <a href="${safeDestination}" rel="noopener noreferrer" class="w-full inline-flex justify-center items-center gap-2 bg-[#f97316] hover:bg-[#ea580c] text-white font-semibold py-3 px-6 rounded-xl transition-all duration-200 shadow-lg shadow-orange-500/20 hover:shadow-orange-500/40 active:scale-[0.98]">
        Abrir oferta agora ->
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path>
        </svg>
      </a>
      <p class="text-[11px] text-slate-500 leading-relaxed">
        Aviso: Os preços e a disponibilidade dos produtos estão sujeitos a alteração pela loja parceira a qualquer momento.
      </p>
    </div>

  </div>

  <script>
    setTimeout(function() {
      window.location.replace("${safeDestination}");
    }, 1200);
  </script>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store'
    }
  });
}

