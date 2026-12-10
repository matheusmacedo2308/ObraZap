# ObraZap — Guia Simples de Instalação, SaaS e Controle de Clientes

Este guia explica de forma simples e passo a passo como instalar a extensão, conectar ao sistema (SaaS/ERP) da loja e gerenciar clientes ativos ou cancelados usando o JSON.

---

## Parte 1 — Como Instalar a Extensão no Chrome (Passo a Passo Simples)

Você só precisa levar para o computador da loja a pasta **`extensao`** (ou extrair o arquivo `dist/obrazap-extensao.zip`).

1. Copie a pasta **`extensao`** para um local fixo no computador (ex: `Documentos\ObraZap\extensao`).
2. Abra o **Google Chrome** e digite na barra de endereço:
   ```text
   chrome://extensions
   ```
   Aperte **Enter**.
3. No canto superior direito, ligue a chave **Modo do desenvolvedor**.
4. Clique em **Carregar sem compactação** (canto superior esquerdo).
5. Selecione a pasta **`extensao`** (a que contém o arquivo `manifest.json`) e clique em **Selecionar pasta**.
6. Clique no ícone de **quebra-cabeça (Extensões)** no canto superior direito do Chrome e clique no **alfinete** ao lado de **ObraZap** para fixar o ícone.

### Como testar sem servidor (Modo Demonstração):
- Abra o WhatsApp Web no Chrome e clique no ícone do **ObraZap**.
- Ele abre o painel lateral e já entra em **`● Demo Offline (Pronto sem Node.js)`** com 24 produtos de exemplo para demonstração, leitura de coletivos (`meio milheiro`, `dúzia`), sugestões de venda casada e aprendizado de preferências no balcão.

### Recursos Inteligentes (sem precisar de chave de IA paga):
- **Modo Híbrido (`AI_MODE=hybrid`):** pedidos normais e erros comuns são processados localmente em milissegundos com custo zero; se quiser, você pode opcionalmente configurar uma `AI_API_KEY` (OpenAI ou Gemini) no servidor apenas para frases muito longas.
- **Captura direta no WhatsApp Web:** clique em **Capturar WhatsApp** para puxar a última mensagem recebida ou o texto selecionado na conversa aberta.
- **Memória por Loja:** sempre que o vendedor escolhe uma marca ou variação, a loja aprende e prioriza aquela escolha nos próximos orçamentos.
- **Edição rápida e Histórico:** edite quantidade e preço unitário direto na tabela e reabra qualquer um dos últimos 20 orçamentos salvos.

---

## Parte 2 — Como Conectar o Sistema (SaaS/ERP) da Loja na Extensão

Por segurança, **a senha/chave do SaaS da loja nunca fica dentro da extensão do navegador**. O caminho funciona assim:

```text
Extensão no Chrome (PC da loja)
        │  envia só o pedido + Token da Loja
        ▼
Seu Servidor Backend (na nuvem, ex: Render)
        │  usa a chave secreta do SaaS protegida lá dentro
        ▼
Sistema / SaaS da Loja (somente leitura de nome, preço e estoque)
```

### Passo A — Pegar os dados do sistema da loja
Peça ao dono da loja (ou ao suporte do sistema dele — Bling, Tiny, sistema próprio, etc.):
1. **Qual sistema ele usa** (ex: Bling, Tiny ou API própria).
2. **URL da API** (ex: `https://api.bling.com.br/Api/v3` ou a URL do SaaS dele).
3. **Chave / Token de leitura** da API desse sistema.

### Passo B — Subir o Backend na nuvem (você faz 1 única vez)
1. Suba a pasta `backend/` no **Render** (`render.com` usando `backend/render.yaml`) ou **Railway** (`railway.app`).
2. Nas variáveis de ambiente do servidor na nuvem, configure:
   - `AUTH_REQUIRED=true` *(obriga todas as lojas a usarem uma Chave de Licença sua)*
   - `AI_PROVIDER=openai` *(ou `gemini`)*
   - `AI_API_KEY=sua_chave_de_ia`
   - `LOJAS_CONFIG_JSON=` *(veja a Parte 3 abaixo)*
3. O Render/Railway vai te dar um endereço fixo, por exemplo:
   `https://obrazap-api.onrender.com`

### Passo C — Conectar a Extensão da loja ao seu servidor
No Chrome da loja, abra o **ObraZap**, clique na engrenagem **⚙️** no topo direito e preencha:
1. **Modo de Operação:** `Automático` ou `Somente Servidor da Loja`
2. **Nome da Loja:** nome que vai aparecer no PDF e no WhatsApp do cliente
3. **URL do Servidor Backend:** `https://obrazap-api.onrender.com`
4. **Chave de Licença da Loja (Token):** a senha única que você criou para aquela loja (ex: `LOJA-SILVA-2026`)
5. Configure as regras de **Desconto PIX / Dinheiro / Cartão e Parcelas** da loja e clique em **Salvar Configurações**.

Pronto! Quando o dono mudar qualquer preço, nome ou quantidade no sistema dele, a extensão já puxa atualizado automaticamente no próximo clique em **Gerar Orçamento**.

---

## Parte 3 — Como Funciona o JSON de Lojas e Como Bloquear Quem Cancelar (`"ativa": false`)

O servidor usa uma lista em **JSON** (chamada `LOJAS_CONFIG_JSON` nas variáveis de ambiente da nuvem, ou no arquivo `backend/lojas.json` se rodar local).

Cada loja pagante é um bloco `{ ... }` dentro dos colchetes `[ ... ]`.

### Exemplo com 2 clientes ativos:

```json
[
  {
    "id": "casa-silva",
    "nome": "Casa Silva Materiais",
    "token": "SILVA-2026-XYZ",
    "ativa": true,
    "useMock": false,
    "saasTipo": "bling",
    "saasApiUrl": "https://api.bling.com.br/Api/v3",
    "saasApiKey": "chave_bling_da_casa_silva"
  },
  {
    "id": "deposito-central",
    "nome": "Depósito Central",
    "token": "CENTRAL-2026-ABC",
    "ativa": true,
    "useMock": false,
    "saasTipo": "generico",
    "saasApiUrl": "https://api.sistemacentral.com.br/v1",
    "saasApiKey": "chave_api_do_deposito_central"
  }
]
```

### O que significa cada campo:
- `"id"`: apelido interno sem espaços para você identificar a loja.
- `"nome"`: nome da loja.
- `"token"`: a **Chave de Licença** que você entrega para o cliente colocar nas configurações (`⚙️`) da extensão.
- `"ativa"`: **`true`** = loja liberada para usar | **`false`** = loja bloqueada.
- `"useMock"`: deixe **`false`** para usar o estoque real da loja (`true` usa apenas dados falsos de teste).
- `"saasTipo"`: tipo do sistema da loja (`"generico"`, `"bling"` ou `"tiny"`).
- `"saasApiUrl"` e `"saasApiKey"`: endereço e chave secreta da API do sistema daquela loja.

---

### Como bloquear quando o cliente cancelar a mensalidade (`false`)

Suponha que o cliente **Depósito Central** cancelou a assinatura.
Você **não precisa ir no computador dele** e **não precisa apagar a conta** — basta abrir `LOJAS_CONFIG_JSON` no painel do seu servidor (Render/Railway) e mudar `"ativa": true` para `"ativa": false`:

```json
  {
    "id": "deposito-central",
    "nome": "Depósito Central",
    "token": "CENTRAL-2026-ABC",
    "ativa": false,
    "useMock": false,
    "saasTipo": "generico",
    "saasApiUrl": "https://api.sistemacentral.com.br/v1",
    "saasApiKey": "chave_api_do_deposito_central"
  }
```

Salve a alteração no servidor:
- No mesmo instante, se alguém nessa loja tentar gerar orçamento, o sistema retorna erro `403` com a mensagem:
  **"Assinatura/licença desta loja está suspensa. Entre em contato com o suporte."**
- E a Casa Silva (que está com `"ativa": true`) continua funcionando normalmente!
- Se o Depósito Central pagar de novo depois, você só volta `"ativa": true` e volta a funcionar na hora.

### Cuidados ao editar o JSON (para não dar erro):
1. Todo texto fica entre aspas duplas `"..."`, **exceto** `true` e `false` (que ficam sem aspas).
2. Cada linha dentro do `{ ... }` tem vírgula `,` no final, **menos a última linha** antes de fechar `}`.
3. Entre uma loja e outra tem vírgula `}, {`, **menos depois da última loja** antes do `]`.

---

## Arquivos Principais do Projeto

- [README-PROMPT-SLIDES.md](README-PROMPT-SLIDES.md) — Prompt pronto para gerar slides de apresentação do app.
- [GUIA-COMERCIAL.md](GUIA-COMERCIAL.md) — Roteiro de venda no balcão, precificação e publicação na Chrome Web Store.
- [empacotar-extensao.ps1](empacotar-extensao.ps1) — Gera o arquivo `dist/obrazap-extensao.zip` pronto para distribuir.
- [backend/test/test-orcamento.js](backend/test/test-orcamento.js) — Testes automatizados do backend.
