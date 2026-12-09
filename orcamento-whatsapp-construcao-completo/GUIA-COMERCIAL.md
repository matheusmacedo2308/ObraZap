# Guia Comercial e Implantação — ObraZap Orçamentos

Este guia reúne tudo o que você precisa para **hospedar**, **empacotar**, **conectar no sistema de cada cliente** e **começar a vender**.

---

## 1. Como Publicar o Backend na Nuvem (1 única vez)

Para que o cliente nunca precise instalar Node.js:

1. Suba o projeto para um repositório privado no GitHub.
2. Crie uma conta gratuita/paga no **Render** (`render.com`) ou **Railway** (`railway.app`).
3. No Render, escolha **New → Blueprint** e aponte para `backend/render.yaml` (ou crie um Web Service apontando para a pasta `backend/`, build `npm install`, start `node src/server.js`).
4. Configure as variáveis de ambiente no painel do servidor:
   - `AUTH_REQUIRED=true` *(protege seu servidor para só clientes ativos usarem)*
   - `AI_PROVIDER=openai` *(ou `gemini`)*
   - `AI_API_KEY=sua_chave_de_ia`
   - `LOJAS_CONFIG_JSON=[...]` *(lista JSON com as lojas pagantes e os dados do ERP de cada uma)*

---

## 2. Como Cadastrar um Novo Cliente Pagante

Sempre que fechar com uma nova loja, adicione um objeto no JSON `LOJAS_CONFIG_JSON` do servidor:

```json
[
  {
    "id": "casa-silva",
    "nome": "Casa Silva Materiais",
    "token": "CSILVA-9F4K-2026",
    "ativa": true,
    "useMock": false,
    "saasTipo": "bling",
    "saasApiUrl": "https://api.bling.com.br/Api/v3",
    "saasApiKey": "token_api_do_cliente_aqui"
  }
]
```

- Se o cliente cancelar a mensalidade, basta trocar `"ativa": false` no servidor — na hora a extensão bloqueia novas consultas na loja dele.
- Tipos prontos no [saasClient.js](backend/src/services/saasClient.js): `generico`, `bling` e `tiny`.

---

## 3. Como Entregar e Instalar a Extensão no Cliente

### Opção A — Instalação rápida no balcão (para os primeiros clientes)
1. Gere o pacote executando no PowerShell:
   ```powershell
   cd C:\Users\mathe\.gemini\antigravity\scratch\orcamento-whatsapp-construcao
   powershell -ExecutionPolicy Bypass -File .\empacotar-extensao.ps1
   ```
2. Copie a pasta `extensao/` (ou extraia `dist/obrazap-extensao.zip`) no computador da loja.
3. No Chrome do cliente: `chrome://extensions` → ativar **Modo do desenvolvedor** → **Carregar sem compactação** → selecionar a pasta `extensao`.
4. Abra o ObraZap → clique em `⚙️` → preencha:
   - **URL do Servidor Backend:** link do seu servidor na nuvem (ex: `https://sua-api.onrender.com`)
   - **Chave de Licença da Loja:** `CSILVA-9F4K-2026`
   - **Regras de desconto/parcelamento** da loja → **Salvar Configurações**.

### Opção B — Publicação "Não Listada" na Chrome Web Store (para escalar)
1. Crie uma conta de desenvolvedor na **Chrome Web Store Developer Dashboard** (taxa única de US$ 5).
2. Envie o arquivo `dist/obrazap-extensao.zip`.
3. Escolha visibilidade **Não listado (Unlisted)** — assim só quem tem o link instala, sem aparecer em buscas públicas e sem aviso de modo desenvolvedor no Chrome do cliente.

---

## 4. Roteiro de Demonstração (2 minutos no balcão)

1. Peça para o vendedor/dono abrir o **WhatsApp Web** no computador da loja.
2. Abra o **ObraZap** na lateral e cole:
   `"200 blocos, 20 sacos de cimento, 5 barras de ferro 10mm e 2 joelio 1/2 c/ roska"`
3. Mostre os **4 ganhos imediatos**:
   - **Entende escrita errada e gíria de pedreiro** (`joelio 1/2 c/ roska`, `simento`, `sc`, `3/8`).
   - **Trava prejuízo na hora:** mostra em vermelho `estoque insuficiente: só tem 3` e permite trocar marca no dropdown (`Votoran` ↔ `Cauê`).
   - **Fecha a venda no PIX ou parcelado:** calcula desconto PIX/Dinheiro ou parcelamento no cartão + frete na hora.
   - **1 clique para enviar ou imprimir:** copia formatado para o WhatsApp ou imprime em **Bobina 80mm / A4 / Preto e Branco**.

---

## 5. Sugestão de Cobrança Inicial

- **Implantação / Integração com o ERP da loja:** R$ 350 a R$ 800 (pagamento único).
- **Mensalidade por loja (inclui suporte + IA):** R$ 197 a R$ 297/mês (ou R$ 147/mês nos 3 primeiros clientes piloto em troca de depoimento).
