# ai-bridge — fai parlare Claude con Grok (e altre AI)

Plugin per Claude Code che aggiunge un server MCP: Claude può mandare messaggi a **Grok (xAI)** e ricevere le risposte, anche in conversazioni con memoria. Funziona anche con **Perplexity** e **GPT (OpenAI)**, più Gemini, DeepSeek e Mistral, e può farle lavorare **tutte insieme** in una tavola rotonda.

Non servono librerie da installare: basta **Node.js 18 o più recente**.

## Installazione più semplice (da dentro Claude Code)

Scrivi questi due comandi in Claude Code:

    /plugin marketplace add andreadisauro873-crypto/ai-bridge
    /plugin install ai-bridge@ai-bridge-market

Claude Code ti chiede le chiavi API: incolla quella che hai (Gemini è gratis su aistudio.google.com/apikey) e lascia vuote le altre. Poi riavvia Claude Code e prova `/ai-bridge:roundtable ciao a tutti`.

## Installazione con doppio clic

1. Estrai lo zip.
2. Doppio clic su **Installa su Windows.bat** oppure **Installa su Mac.command**.
3. Incolla la chiave quando te la chiede (Invio per saltare le altre).
4. Riapri Claude Code e scrivi `/ai-bridge:grok ciao`.

Sul Mac, se compare "sviluppatore non identificato": tasto destro sul file → Apri → Apri.
Per cambiare le chiavi più avanti: `/plugin configure ai-bridge@ai-bridge-market` dentro Claude Code.

## Installazione manuale

## 1. Prendi la chiave API di xAI

Vai su https://console.x.ai, crea una API key. Non incollarla mai in chat: va messa solo come variabile d'ambiente sul tuo computer.

## 2. Imposta la chiave sul tuo computer

**macOS / Linux** (aggiungi la riga a `~/.zshrc` o `~/.bashrc`, poi apri un nuovo terminale):

    export XAI_API_KEY="la-tua-chiave"

**Windows** (PowerShell, poi apri un nuovo terminale):

    setx XAI_API_KEY "la-tua-chiave"

Facoltativo: `GROK_MODEL` per scegliere un modello diverso (predefinito `grok-4`).
Per le altre AI: `PERPLEXITY_API_KEY` (https://www.perplexity.ai/settings/api), `OPENAI_API_KEY` (https://platform.openai.com/api-keys), `GEMINI_API_KEY`, `DEEPSEEK_API_KEY`, `MISTRAL_API_KEY`.

## 3. Installa il plugin

Metti la cartella `ai-bridge` dove vuoi, poi in un terminale:

    claude plugin marketplace add /percorso/della/cartella/ai-bridge
    claude plugin install ai-bridge@ai-bridge-market

Riavvia Claude Code. Con `/mcp` dovresti vedere `ai-bridge` connesso.

## 4. Usalo

- `/ai-bridge:grok qual è la tua opinione sulla fusione nucleare?` → chiede a Grok e mostra la risposta.
- `/ai-bridge:debate conviene imparare Rust nel 2027? grok` → Claude e Grok discutono per 3 turni.
- `/ai-bridge:roundtable come posso promuovere un piccolo negozio online?` → Claude, Grok, Perplexity e GPT rispondono, si correggono a vicenda e Claude unisce il meglio in una risposta finale.
- Oppure chiedi in modo naturale: "chiedi a Grok cosa ne pensa di questo codice".

Strumenti MCP disponibili: `ask_ai`, `ask_all_ais`, `list_ai_providers`, `list_ai_models`, `end_ai_conversation`.

## Come provarlo velocemente

1. Dopo l'installazione apri Claude Code e scrivi `/mcp`: `ai-bridge` deve risultare connesso.
2. Scrivi: "usa list_ai_providers". Vedrai quali AI hanno la chiave configurata.
3. Prova `/ai-bridge:grok ciao, presentati in una riga`.
4. Se ricevi un errore sul modello, scrivi "usa list_ai_models per grok" e imposta `GROK_MODEL` con un nome della lista.
5. Con almeno due chiavi configurate prova `/ai-bridge:roundtable`.

## Note

- Ogni messaggio a Grok usa crediti del tuo account xAI.
- La memoria delle conversazioni dura finché Claude Code resta aperto.
- I "bot" di Grok su X (Twitter) non sono raggiungibili via API: il plugin parla con i modelli Grok tramite l'API ufficiale xAI.
