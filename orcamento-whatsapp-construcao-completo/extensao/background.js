function configurarPainelLateral() {
  if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
    chrome.sidePanel
      .setPanelBehavior({ openPanelOnActionClick: true })
      .catch((erro) => console.error('[background] Erro ao configurar sidePanel:', erro));
  }
}

chrome.runtime.onInstalled.addListener(configurarPainelLateral);
chrome.runtime.onStartup.addListener(configurarPainelLateral);
configurarPainelLateral();

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.tipo !== 'CAPTURAR_WHATSAPP') return false;

  (async () => {
    try {
      if (!chrome?.tabs?.query || !chrome?.scripting?.executeScript) {
        sendResponse({ ok: false, erro: 'Recarregue a extensão em chrome://extensions/ (botão ↻) para liberar a captura do WhatsApp.' });
        return;
      }

      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id || !tab.url || !tab.url.includes('web.whatsapp.com')) {
        sendResponse({ ok: false, erro: 'Abra uma conversa no WhatsApp Web (web.whatsapp.com) para capturar a mensagem.' });
        return;
      }

      const resultados = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const selecao = window.getSelection ? window.getSelection().toString().trim() : '';
          if (selecao) return selecao;
          const main = document.querySelector('#main');
          if (!main) return '';
          const recebidas = Array.from(main.querySelectorAll('div.message-in span.selectable-text'));
          const candidatas = recebidas.length > 0 ? recebidas : Array.from(main.querySelectorAll('span.selectable-text'));
          for (let i = candidatas.length - 1; i >= 0; i -= 1) {
            const txt = (candidatas[i].innerText || candidatas[i].textContent || '').trim();
            if (txt) return txt;
          }
          return '';
        }
      });

      sendResponse({ ok: true, texto: resultados?.[0]?.result || '' });
    } catch (err) {
      sendResponse({ ok: false, erro: err.message });
    }
  })();

  return true;
});
