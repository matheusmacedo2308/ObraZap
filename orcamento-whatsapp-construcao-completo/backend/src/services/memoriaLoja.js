const fs = require('fs');
const path = require('path');

const MEMORIA_PATH = path.join(__dirname, '..', 'data', 'memoria-lojas.json');

function normalizarChave(termo) {
  return String(termo || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9./\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function lerArquivoMemoria() {
  if (!fs.existsSync(MEMORIA_PATH)) return {};
  try {
    return JSON.parse(fs.readFileSync(MEMORIA_PATH, 'utf-8')) || {};
  } catch {
    return {};
  }
}

function salvarArquivoMemoria(dados) {
  fs.mkdirSync(path.dirname(MEMORIA_PATH), { recursive: true });
  fs.writeFileSync(MEMORIA_PATH, JSON.stringify(dados, null, 2), 'utf-8');
}

function registrarPreferenciaLoja(lojaId, termoBuscado, produto) {
  const idLoja = String(lojaId || 'loja-padrao');
  const chave = normalizarChave(termoBuscado);
  if (!chave || !produto?.nome) return null;

  const tudo = lerArquivoMemoria();
  if (!tudo[idLoja]) tudo[idLoja] = {};

  tudo[idLoja][chave] = {
    termoOriginal: String(termoBuscado).trim(),
    produtoId: produto.id ?? null,
    produtoNome: String(produto.nome),
    atualizadoEm: new Date().toISOString()
  };

  salvarArquivoMemoria(tudo);
  return tudo[idLoja][chave];
}

function obterPreferenciaLoja(lojaId, termoBuscado) {
  const idLoja = String(lojaId || 'loja-padrao');
  const chave = normalizarChave(termoBuscado);
  if (!chave) return null;

  const tudo = lerArquivoMemoria();
  return tudo[idLoja]?.[chave] || null;
}

function listarPreferenciasLoja(lojaId) {
  const idLoja = String(lojaId || 'loja-padrao');
  const tudo = lerArquivoMemoria();
  return tudo[idLoja] || {};
}

function limparPreferenciasLoja(lojaId) {
  const idLoja = String(lojaId || 'loja-padrao');
  const tudo = lerArquivoMemoria();
  delete tudo[idLoja];
  salvarArquivoMemoria(tudo);
}

module.exports = {
  registrarPreferenciaLoja,
  obterPreferenciaLoja,
  listarPreferenciasLoja,
  limparPreferenciasLoja,
  normalizarChave
};
