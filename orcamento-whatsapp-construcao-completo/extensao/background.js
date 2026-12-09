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
