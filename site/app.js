// Chiede a GitHub l'ultima release di AI Lab: mette nei pulsanti il collegamento diretto all'installer
// e scrive versione, nome e peso del file. Se la richiesta non riesce, la pagina resta com'è:
// i pulsanti portano alla pagina delle release.
(async () => {
  const BASE = 'https://github.com/RobyFerro/AI-Lab/releases/download/';
  try {
    const risposta = await fetch('https://api.github.com/repos/RobyFerro/AI-Lab/releases/latest', {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!risposta.ok) return;
    const rilascio = await risposta.json();
    const installer = (rilascio.assets || []).find(
      (a) => /^AI-Lab-Setup-[\w.-]+\.exe$/.test(a.name) && String(a.browser_download_url).startsWith(BASE),
    );
    if (!installer) return;
    const versione = String(rilascio.tag_name || '').replace(/^v/, '');
    const peso = Math.round(installer.size / 1e6);
    for (const a of document.querySelectorAll('[data-scarica]')) a.href = installer.browser_download_url;
    for (const e of document.querySelectorAll('[data-installer]')) e.textContent = installer.name;
    if (/^\d+\.\d+\.\d+$/.test(versione)) {
      for (const e of document.querySelectorAll('[data-versione]')) {
        e.textContent = `Version ${versione} for 64-bit Windows, ${peso} MB. Free and open source.`;
      }
    }
  } catch {
    // Senza rete o con GitHub che non risponde restano i collegamenti alla pagina delle release.
  }
})();
