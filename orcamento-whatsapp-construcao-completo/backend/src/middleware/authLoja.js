const { buscarLojaPorToken, obterLojaPadrao } = require('../config/lojas');

/**
 * Middleware de autenticação por licença da loja (X-Loja-Token).
 * - Quando AUTH_REQUIRED=true: exige token válido e loja com ativa !== false.
 * - Quando AUTH_REQUIRED=false (padrão local/teste): se vier token, resolve a loja correspondente;
 *   se não vier token, usa a loja padrão do .env.
 */
function autenticarLoja(req, res, next) {
  const authRequired = String(process.env.AUTH_REQUIRED || 'false').toLowerCase() === 'true';
  const tokenHeader = req.get('X-Loja-Token') || '';
  const authBearer = req.get('Authorization') || '';
  const token = tokenHeader.trim() || (authBearer.startsWith('Bearer ') ? authBearer.slice(7).trim() : '');

  if (token) {
    const loja = buscarLojaPorToken(token);
    if (!loja) {
      return res.status(401).json({
        erro: 'Licença inválida. Verifique a Chave de Licença da Loja nas configurações da extensão.',
        codigo: 'LICENCA_INVALIDA'
      });
    }
    if (loja.ativa === false) {
      return res.status(403).json({
        erro: 'Assinatura/licença desta loja está suspensa. Entre em contato com o suporte.',
        codigo: 'LICENCA_SUSPENSA'
      });
    }
    req.loja = loja;
    return next();
  }

  if (authRequired) {
    return res.status(401).json({
      erro: 'Chave de Licença obrigatória. Informe o token da loja nas configurações (⚙️) da extensão.',
      codigo: 'LICENCA_OBRIGATORIA'
    });
  }

  req.loja = obterLojaPadrao();
  return next();
}

module.exports = {
  autenticarLoja
};
