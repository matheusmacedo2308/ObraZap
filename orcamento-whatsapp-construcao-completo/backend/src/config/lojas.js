const fs = require('fs');
const path = require('path');

const LOJAS_FILE = path.join(__dirname, '..', '..', 'lojas.json');

/**
 * Carrega a configuração das lojas autorizadas.
 * Prioridade:
 * 1. Variável de ambiente LOJAS_CONFIG_JSON (ideal para Render/Railway/Docker)
 * 2. Arquivo backend/lojas.json (se existir)
 * 3. Loja padrão construída a partir de SAAS_* e LOJA_ACCESS_TOKEN do .env
 */
function carregarLojas() {
  const jsonEnv = (process.env.LOJAS_CONFIG_JSON || '').trim();
  if (jsonEnv) {
    try {
      const parsed = JSON.parse(jsonEnv);
      if (Array.isArray(parsed)) return parsed;
    } catch (err) {
      console.error('[lojas] Erro ao ler LOJAS_CONFIG_JSON:', err.message);
    }
  }

  if (fs.existsSync(LOJAS_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(LOJAS_FILE, 'utf-8'));
      if (Array.isArray(parsed)) return parsed;
    } catch (err) {
      console.error('[lojas] Erro ao ler lojas.json:', err.message);
    }
  }

  return [
    {
      id: 'loja-padrao',
      nome: process.env.SAAS_NAME || 'Loja Padrão',
      token: (process.env.LOJA_ACCESS_TOKEN || '').trim(),
      ativa: true,
      useMock: String(process.env.USE_MOCK || 'true').toLowerCase() === 'true',
      saasTipo: (process.env.SAAS_TIPO || 'generico').toLowerCase(),
      saasApiUrl: (process.env.SAAS_API_URL || '').trim(),
      saasApiKey: (process.env.SAAS_API_KEY || '').trim(),
      saasAuthHeader: process.env.SAAS_AUTH_HEADER || 'Authorization',
      saasAuthPrefix: process.env.SAAS_AUTH_PREFIX !== undefined ? process.env.SAAS_AUTH_PREFIX : 'Bearer'
    }
  ];
}

function buscarLojaPorToken(token) {
  const lojas = carregarLojas();
  const tokenLimpo = String(token || '').trim();
  if (!tokenLimpo) return null;
  return lojas.find((l) => l.token && l.token === tokenLimpo) || null;
}

function obterLojaPadrao() {
  const lojas = carregarLojas();
  return lojas[0] || null;
}

module.exports = {
  carregarLojas,
  buscarLojaPorToken,
  obterLojaPadrao
};
