require('dotenv').config();

const express = require('express');
const cors = require('cors');
const orcamentoRoutes = require('./routes/orcamento');
const { autenticarLoja } = require('./middleware/authLoja');

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json({ limit: '12mb' }));

app.get('/health', autenticarLoja, (req, res) => {
  const loja = req.loja;
  const useMock = loja?.useMock !== undefined
    ? Boolean(loja.useMock)
    : String(process.env.USE_MOCK || 'true').toLowerCase() === 'true';
  const aiProviderRaw = (process.env.AI_PROVIDER || 'local').trim().toLowerCase();
  const aiProvider = aiProviderRaw.replace(/^["']|["']$/g, '');
  const aiKeyLimpa = (process.env.AI_API_KEY || '').trim().replace(/^["']|["']$/g, '');
  const hasAiKey = Boolean(aiKeyLimpa) && aiProvider !== 'local';

  res.json({
    status: 'ok',
    modo: useMock ? 'mock' : 'saas',
    loja: loja?.nome || 'Loja Padrão',
    saas: useMock ? 'produtos-exemplo.json (dados mock)' : (loja?.saasTipo || 'generico'),
    midiaDisponivel: hasAiKey,
    aiProvider,
    aiKeyConfigurada: Boolean(aiKeyLimpa)
  });
});

app.use('/', orcamentoRoutes);

// Garante resposta JSON (nunca HTML "<!DOCTYPE ...") para rotas inexistentes ou payload inválido
app.use((req, res) => {
  res.status(404).json({
    erro: `Rota não encontrada no servidor: ${req.method} ${req.path}`
  });
});

app.use((err, _req, res, _next) => {
  console.error('[Backend Orçamento] Erro:', err.message);
  res.status(err.status || 500).json({
    erro: err.message || 'Erro interno no servidor.'
  });
});

if (require.main === module) {
  app.listen(PORT, () => {
    const useMock = String(process.env.USE_MOCK || 'true').toLowerCase() === 'true';
    const authReq = String(process.env.AUTH_REQUIRED || 'false').toLowerCase() === 'true';
    console.log(`[Backend Orçamento] Servidor rodando em http://localhost:${PORT}`);
    console.log(`[Backend Orçamento] Modo: ${useMock ? 'MOCK' : 'SAAS REAL'} | Autenticação por loja: ${authReq ? 'ATIVADA' : 'DESATIVADA'}`);
  });
}

module.exports = app;
