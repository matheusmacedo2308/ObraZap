/**
 * Serviço para leitura de listas manuscritas (imagem) e áudios do WhatsApp.
 * Requer AI_API_KEY configurada no backend (Gemini ou OpenAI).
 */

function limparMimeType(mimeType, tipo) {
  const base = String(mimeType || '').split(';')[0].trim().toLowerCase();
  if (!base) return tipo === 'audio' ? 'audio/ogg' : 'image/jpeg';
  if (base === 'audio/opus') return 'audio/ogg';
  return base;
}

async function formatarErroIa(resp, contexto) {
  let detalhe = '';
  let codigo = '';
  try {
    const corpo = await resp.json();
    detalhe = corpo?.error?.message || corpo?.message || '';
    codigo = corpo?.error?.code || corpo?.error?.status || '';
  } catch {
    // ignora se corpo não for JSON
  }

  if (resp.status === 429) {
    if (codigo === 'insufficient_quota' || /quota|billing|credit/i.test(detalhe)) {
      return `Sem saldo/crédito na API (${contexto} 429). Adicione créditos na conta OpenAI ou use AI_PROVIDER=gemini no Render.`;
    }
    return `Limite temporário de requisições da IA atingido (${contexto} 429). Aguarde alguns segundos e tente novamente.`;
  }

  if (resp.status === 401 || resp.status === 403) {
    return `Chave AI_API_KEY inválida ou sem permissão (${contexto} ${resp.status}).`;
  }

  return `Falha no ${contexto} (${resp.status})${detalhe ? `: ${detalhe}` : '.'}`;
}

async function interpretarComGemini({ tipo, mimeType, base64 }) {
  const apiKey = (process.env.AI_API_KEY || '').trim();
  const model = process.env.AI_MODEL || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const mimeLimpo = limparMimeType(mimeType, tipo);

  const instrucao = tipo === 'audio'
    ? 'Transcreva exatamente os produtos e quantidades pedidos neste áudio de cliente de loja de material de construção. Retorne APENAS uma linha por item, ex: "20 sacos de cimento\\n200 blocos". Não inclua explicações.'
    : 'Leia esta foto de lista de materiais de construção (manuscrita ou impressa). Extraia cada item com sua quantidade, uma linha por item, ex: "20 sacos de cimento\\n200 blocos". Corrija apenas erros evidentes de grafia mantendo medidas (1/2, 10mm, 25mm). Não inclua explicações.';

  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: instrucao },
            { inlineData: { mimeType: mimeLimpo, data: base64 } }
          ]
        }
      ],
      generationConfig: { temperature: 0 }
    })
  });

  if (!resp.ok) {
    const err = new Error(await formatarErroIa(resp, `Gemini (${tipo})`));
    err.statusCode = resp.status === 429 ? 429 : 502;
    throw err;
  }

  const data = await resp.json();
  const texto = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  return texto.trim();
}

async function interpretarImagemOpenAI({ mimeType, base64 }) {
  const apiKey = (process.env.AI_API_KEY || '').trim();
  const baseUrl = (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const model = process.env.AI_MODEL || 'gpt-4o-mini';
  const mimeLimpo = limparMimeType(mimeType, 'imagem');

  const resp = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Leia esta foto de lista de materiais de construção. Retorne APENAS os itens e quantidades, um por linha (ex: "20 sacos de cimento").'
            },
            {
              type: 'image_url',
              image_url: { url: `data:${mimeLimpo};base64,${base64}` }
            }
          ]
        }
      ]
    })
  });

  if (!resp.ok) {
    const err = new Error(await formatarErroIa(resp, 'OpenAI Vision'));
    err.statusCode = resp.status === 429 ? 429 : 502;
    throw err;
  }

  const data = await resp.json();
  return String(data?.choices?.[0]?.message?.content || '').trim();
}

async function interpretarAudioOpenAI({ mimeType, base64, nomeArquivo }) {
  const apiKey = (process.env.AI_API_KEY || '').trim();
  const baseUrl = (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const mimeLimpo = limparMimeType(mimeType, 'audio');

  const buffer = Buffer.from(base64, 'base64');
  const extensao = mimeLimpo.includes('ogg') ? 'ogg'
    : (mimeLimpo.includes('mp3') || mimeLimpo.includes('mpeg') ? 'mp3'
      : (mimeLimpo.includes('wav') ? 'wav' : 'm4a'));

  const form = new FormData();
  form.append('model', process.env.AI_AUDIO_MODEL || 'whisper-1');
  form.append('language', 'pt');
  form.append('file', new Blob([buffer], { type: mimeLimpo }), nomeArquivo || `audio.${extensao}`);

  const resp = await fetch(`${baseUrl}/audio/transcriptions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form
  });

  if (!resp.ok) {
    const err = new Error(await formatarErroIa(resp, 'Whisper OpenAI'));
    err.statusCode = resp.status === 429 ? 429 : 502;
    throw err;
  }

  const data = await resp.json();
  return String(data?.text || '').trim();
}

async function extrairTextoDeMidia({ tipo, mimeType, base64, nomeArquivo }) {
  const provider = (process.env.AI_PROVIDER || 'local').toLowerCase();
  const apiKey = (process.env.AI_API_KEY || '').trim();

  if (!apiKey || provider === 'local') {
    const err = new Error('Leitura automática de foto/áudio requer AI_API_KEY (OpenAI ou Gemini) configurada no servidor backend.');
    err.statusCode = 400;
    throw err;
  }

  if (provider === 'gemini') {
    const textoExtraido = await interpretarComGemini({ tipo, mimeType, base64 });
    return { textoExtraido, provedor: 'gemini' };
  }

  if (tipo === 'audio') {
    const textoExtraido = await interpretarAudioOpenAI({ mimeType, base64, nomeArquivo });
    return { textoExtraido, provedor: 'openai-whisper' };
  }

  const textoExtraido = await interpretarImagemOpenAI({ mimeType, base64 });
  return { textoExtraido, provedor: 'openai-vision' };
}

module.exports = {
  extrairTextoDeMidia
};
