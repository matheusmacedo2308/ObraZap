const assert = require('assert');
const http = require('http');
const app = require('../src/server');

function formatarBRL(valor) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(valor);
}

async function requisitar(server, metodo, caminho, corpo = null, headersExtras = {}) {
  const address = server.address();
  const url = `http://127.0.0.1:${address.port}${caminho}`;
  const opcoes = {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...headersExtras }
  };
  if (corpo) {
    opcoes.body = JSON.stringify(corpo);
  }
  const resp = await fetch(url, opcoes);
  const json = await resp.json();
  return { status: resp.status, body: json };
}

async function executarTestes() {
  process.env.USE_MOCK = 'true';
  process.env.AI_PROVIDER = 'local';
  process.env.AUTH_REQUIRED = 'false';

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    console.log('=== TESTE 1: GET /health ===');
    const health = await requisitar(server, 'GET', '/health');
    assert.strictEqual(health.status, 200);
    assert.strictEqual(health.body.status, 'ok');
    console.log('OK:', health.body);

    console.log('\n=== TESTE 2: Pedido exemplo completo + alternativas ===');
    const exemplo = await requisitar(server, 'POST', '/gerar-orcamento', {
      texto: '200 blocos, 20 sacos de cimento e 5 barras de ferro 10mm'
    });
    assert.strictEqual(exemplo.status, 200);
    assert.strictEqual(exemplo.body.sucesso, true);
    assert.strictEqual(exemplo.body.validadeDias, undefined);
    assert.strictEqual(exemplo.body.itens.length, 3);
    assert.strictEqual(exemplo.body.totalGeral, 1360.5);
    assert.strictEqual(exemplo.body.itens[2].aviso, 'estoque insuficiente: só tem 3');
    // Cimento tem 4 opções no catálogo mock (Votoran, Cauê, Mauá e Branco)
    assert.strictEqual(exemplo.body.itens[1].alternativas.length, 4);
    console.log(`Total Geral: ${formatarBRL(exemplo.body.totalGeral)} | Alternativas p/ cimento: ${exemplo.body.itens[1].alternativas.length}`);

    console.log('\n=== TESTE 2B: Busca específica ("5 sacos de cimento branco e 10 sacos de cimento maua") ===');
    const especifico = await requisitar(server, 'POST', '/gerar-orcamento', {
      texto: '5 sacos de cimento branco e 10 sacos de cimento maua'
    });
    assert.strictEqual(especifico.status, 200);
    assert.strictEqual(especifico.body.itens.length, 2);
    assert.strictEqual(especifico.body.itens[0].nome, 'Cimento Branco Estrutural 5kg');
    assert.strictEqual(especifico.body.itens[0].alternativas.length, 1);
    assert.strictEqual(especifico.body.itens[1].nome, 'Cimento Mauá CP II-F 50kg');
    assert.strictEqual(especifico.body.itens[1].alternativas.length, 1);
    console.log('OK: Busca específica retorna somente a opção exata sem ambiguidade.');

    console.log('\n=== TESTE 3: Erros de escrita, abreviações e medidas hidráulicas ===');
    const escritaDificil = await requisitar(server, 'POST', '/gerar-orcamento', {
      texto: '2 joelio 1/2 c/ roska, 10 sc de simento e 3 tijollo'
    });
    assert.strictEqual(escritaDificil.status, 200);
    assert.strictEqual(escritaDificil.body.itens.length, 3);
    assert.ok(escritaDificil.body.itens[0].nome.includes('Joelho'));
    assert.strictEqual(escritaDificil.body.itens[0].quantidadePedida, 2);
    assert.ok(escritaDificil.body.itens[1].nome.includes('Cimento'));
    assert.ok(escritaDificil.body.itens[2].nome.includes('Tijolo'));

    console.log('\n=== TESTE 4: Produto inexistente ===');
    const misto = await requisitar(server, 'POST', '/gerar-orcamento', {
      texto: 'Bom dia! preciso de 1,5 m3 de areia e 10 caixas de porcelanato espacial'
    });
    assert.strictEqual(misto.status, 200);
    assert.strictEqual(misto.body.itens[0].quantidadePedida, 1.5);
    assert.strictEqual(misto.body.itens[1].encontrado, false);
    assert.strictEqual(misto.body.itens[1].aviso, 'produto não encontrado, revise');
    assert.strictEqual(misto.body.itens[1].precoUnitario, undefined);

    console.log('\n=== TESTE 5: Autenticação por licença de loja (Multi-loja) ===');
    process.env.AUTH_REQUIRED = 'true';
    process.env.LOJAS_CONFIG_JSON = JSON.stringify([
      { id: 'loja-a', nome: 'Loja A Materiais', token: 'TOKEN-LOJA-A', ativa: true, useMock: true },
      { id: 'loja-b', nome: 'Loja B Suspensa', token: 'TOKEN-LOJA-B', ativa: false, useMock: true }
    ]);

    const semToken = await requisitar(server, 'POST', '/gerar-orcamento', { texto: '10 sacos de cimento' });
    assert.strictEqual(semToken.status, 401);

    const tokenInvalido = await requisitar(server, 'POST', '/gerar-orcamento', { texto: '10 sacos de cimento' }, { 'X-Loja-Token': 'ERRADO' });
    assert.strictEqual(tokenInvalido.status, 401);

    const lojaSuspensa = await requisitar(server, 'POST', '/gerar-orcamento', { texto: '10 sacos de cimento' }, { 'X-Loja-Token': 'TOKEN-LOJA-B' });
    assert.strictEqual(lojaSuspensa.status, 403);

    const lojaValida = await requisitar(server, 'POST', '/gerar-orcamento', { texto: '10 sacos de cimento' }, { 'X-Loja-Token': 'TOKEN-LOJA-A' });
    assert.strictEqual(lojaValida.status, 200);
    assert.strictEqual(lojaValida.body.lojaNome, 'Loja A Materiais');
    console.log('OK: Multi-loja (401 sem/inválido, 403 suspensa, 200 ativa) validado.');

    console.log('\n=== TESTE 6: Coletivos, números por extenso, conversão m²/cx e sugestões ===');
    process.env.AUTH_REQUIRED = 'false';
    delete process.env.LOJAS_CONFIG_JSON;

    const coletivos = await requisitar(server, 'POST', '/gerar-orcamento', {
      texto: 'meio milheiro de tijolo, dois sacos e meio de cimento maua e 20 m2 de porcelanato'
    });
    assert.strictEqual(coletivos.status, 200);
    assert.strictEqual(coletivos.body.itens[0].quantidadePedida, 500);
    assert.strictEqual(coletivos.body.itens[1].quantidadePedida, 2.5);
    assert.strictEqual(coletivos.body.itens[1].nome, 'Cimento Mauá CP II-F 50kg');
    assert.ok(coletivos.body.itens[2].avisoUnidade && coletivos.body.itens[2].avisoUnidade.includes('10 cx'));
    assert.ok(coletivos.body.sugestoesComplementares.some((s) => s.termoBusca === 'argamassa'));
    console.log('OK: Coletivos (500, 2.5), aviso m²->cx e sugestões complementares validados.');

    console.log('\n=== TESTE 7: Memória por loja ("Apelidos do Balcão") + rota de mídia ===');
    const aprend = await requisitar(server, 'POST', '/aprender-sinonimo', {
      termoBuscado: 'cuba 100',
      produtoId: 'MAT-011',
      produtoNome: 'Joelho 90° Soldável com Rosca 1/2" (20mm) PVC'
    });
    assert.strictEqual(aprend.status, 200);

    const usaAprendido = await requisitar(server, 'POST', '/gerar-orcamento', {
      texto: '3 cuba 100'
    });
    assert.strictEqual(usaAprendido.status, 200);
    assert.strictEqual(usaAprendido.body.itens[0].encontrado, true);
    assert.strictEqual(usaAprendido.body.itens[0].aprendidoDaLoja, true);

    const limpaMem = await requisitar(server, 'DELETE', '/memoria-sinonimos');
    assert.strictEqual(limpaMem.status, 200);

    const midiaSemKey = await requisitar(server, 'POST', '/interpretar-midia', {
      tipo: 'imagem',
      mimeType: 'image/png',
      base64: 'AA=='
    });
    assert.strictEqual(midiaSemKey.status, 400);

    console.log('\n=== TESTE 8: "um saco de argamassa" + sugestões sem falso positivo + 404 em JSON ===');
    const arg = await requisitar(server, 'POST', '/gerar-orcamento', {
      texto: 'um saco de argamassa'
    });
    assert.strictEqual(arg.status, 200);
    assert.strictEqual(arg.body.itens[0].quantidadePedida, 1);
    assert.strictEqual(arg.body.itens[0].nome, 'Argamassa AC-II Interna/Externa 20kg');
    assert.ok(arg.body.sugestoesComplementares.some((s) => s.termoBusca === 'rejunte'));
    assert.ok(!arg.body.sugestoesComplementares.some((s) => s.termoBusca === 'fita veda rosca'));

    const rota404 = await requisitar(server, 'GET', '/rota-inexistente');
    assert.strictEqual(rota404.status, 404);
    assert.ok(rota404.body.erro);
    console.log('OK: "um saco de argamassa", sugestões corretas e 404 JSON verificados.');

    console.log('\nTodos os testes passaram com sucesso!');
  } finally {
    delete process.env.LOJAS_CONFIG_JSON;
    process.env.AUTH_REQUIRED = 'false';
    await new Promise((resolve) => server.close(resolve));
  }
}

executarTestes().catch((err) => {
  console.error('FALHA NOS TESTES:', err);
  process.exit(1);
});
