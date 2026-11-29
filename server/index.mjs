#!/usr/bin/env node
// ai-bridge: a tiny MCP server (stdio, no dependencies) that lets Claude talk
// to other AIs through their OpenAI-compatible chat APIs.
// API keys are read from environment variables or from ~/.ai-bridge/keys.env
// (written by the installer), never from tool input.

import { createInterface } from "node:readline";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

// Unset plugin options can arrive as empty or as a literal "${user_config...}".
for (const [k, v] of Object.entries(process.env)) {
  if (typeof v === "string" && (v.trim() === "" || v.includes("${"))) delete process.env[k];
}

try {
  const file = process.env.AI_BRIDGE_KEYS_FILE || join(homedir(), ".ai-bridge", "keys.env");
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && m[2] && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
} catch {
  // no keys file: fine, environment variables are used instead
}

const PROVIDERS = {
  grok: {
    label: "Grok (xAI)",
    baseUrl: "https://api.x.ai/v1",
    keyEnv: "XAI_API_KEY",
    modelEnv: "GROK_MODEL",
    defaultModel: "grok-4",
  },
  openai: {
    label: "OpenAI (ChatGPT)",
    baseUrl: "https://api.openai.com/v1",
    keyEnv: "OPENAI_API_KEY",
    modelEnv: "OPENAI_MODEL",
    defaultModel: "gpt-5",
  },
  gemini: {
    label: "Google Gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    keyEnv: "GEMINI_API_KEY",
    modelEnv: "GEMINI_MODEL",
    defaultModel: "gemini-3.8-flash",
  },
  perplexity: {
    label: "Perplexity",
    baseUrl: "https://api.perplexity.ai",
    keyEnv: "PERPLEXITY_API_KEY",
    modelEnv: "PERPLEXITY_MODEL",
    defaultModel: "sonar-pro",
  },
  deepseek: {
    label: "DeepSeek",
    baseUrl: "https://api.deepseek.com/v1",
    keyEnv: "DEEPSEEK_API_KEY",
    modelEnv: "DEEPSEEK_MODEL",
    defaultModel: "deepseek-chat",
  },
  mistral: {
    label: "Mistral",
    baseUrl: "https://api.mistral.ai/v1",
    keyEnv: "MISTRAL_API_KEY",
    modelEnv: "MISTRAL_MODEL",
    defaultModel: "mistral-large-latest",
  },
};

const TIMEOUT_MS = Number(process.env.AI_BRIDGE_TIMEOUT_MS || 120000);
const MAX_TURNS = 40; // messages kept per conversation
const conversations = new Map(); // id -> { provider, model, messages: [] }

function getProvider(name) {
  const key = String(name || "grok").toLowerCase();
  const p = PROVIDERS[key];
  if (!p) throw new Error(`Unknown provider "${name}". Available: ${Object.keys(PROVIDERS).join(", ")}`);
  const apiKey = process.env[p.keyEnv];
  if (!apiKey) {
    throw new Error(
      `${p.label} is not configured: add your API key with "/plugin configure ai-bridge@ai-bridge-market" (or set the environment variable ${p.keyEnv}), then restart Claude Code.`
    );
  }
  return { key, ...p, apiKey, model: process.env[p.modelEnv] || p.defaultModel };
}

async function callApi(p, path, body) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(p.baseUrl + path, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${p.apiKey}`, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`${p.label} API error ${res.status}: ${text.slice(0, 800)}`);
    return JSON.parse(text);
  } catch (e) {
    if (e.name === "AbortError") throw new Error(`${p.label} did not answer within ${TIMEOUT_MS / 1000}s`);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

async function askAi(args) {
  if (!args?.message) throw new Error("message is required");
  let conv = args.conversation_id ? conversations.get(args.conversation_id) : null;
  if (args.conversation_id && !conv) throw new Error(`Conversation ${args.conversation_id} not found (the server may have restarted). Start a new one.`);
  const p = getProvider(conv ? conv.provider : args.provider);
  const model = args.model || conv?.model || p.model;
  const id = args.conversation_id || randomUUID();
  if (!conv) {
    conv = { provider: p.key, model, messages: [] };
    if (args.system) conv.messages.push({ role: "system", content: String(args.system) });
  }
  const messages = [...conv.messages, { role: "user", content: String(args.message) }];
  const body = { model, messages };
  if (typeof args.temperature === "number") body.temperature = args.temperature;
  if (typeof args.max_tokens === "number") body.max_tokens = args.max_tokens;

  const data = await callApi(p, "/chat/completions", body);
  const reply = data?.choices?.[0]?.message?.content ?? "";
  messages.push({ role: "assistant", content: reply });
  const sys = messages[0]?.role === "system" ? [messages[0]] : [];
  const rest = messages.slice(sys.length);
  conv.messages = [...sys, ...rest.slice(-MAX_TURNS)];
  conv.model = model;
  conversations.set(id, conv);

  const usage = data.usage ? ` | tokens in/out: ${data.usage.prompt_tokens}/${data.usage.completion_tokens}` : "";
  return `[${p.label} · ${data.model || model} · conversation_id: ${id}${usage}]\n\n${reply}`;
}

async function askAll(args) {
  if (!args?.message) throw new Error("message is required");
  const ids = args.conversation_ids || {};
  let names = args.providers?.length
    ? args.providers.map((n) => String(n).toLowerCase())
    : Object.keys(PROVIDERS).filter((k) => process.env[PROVIDERS[k].keyEnv]);
  if (!names.length) throw new Error("No provider configured. Set at least one API key (e.g. XAI_API_KEY, PERPLEXITY_API_KEY, OPENAI_API_KEY).");
  const results = await Promise.all(
    names.map(async (name) => {
      try {
        const text = await askAi({ message: args.message, provider: name, conversation_id: ids[name], system: args.system });
        return `### ${name}\n${text}`;
      } catch (e) {
        return `### ${name}\nError: ${e.message}`;
      }
    })
  );
  return results.join("\n\n---\n\n");
}

async function listModels(args) {
  const p = getProvider(args?.provider);
  const data = await callApi(p, "/models");
  const ids = (data.data || data.models || []).map((m) => m.id || m.name).filter(Boolean);
  return `${p.label} models (current default: ${p.model}):\n` + ids.map((i) => `- ${i}`).join("\n");
}

function listProviders() {
  return Object.entries(PROVIDERS)
    .map(([k, p]) => {
      const ok = process.env[p.keyEnv] ? "configured" : `NOT configured (set ${p.keyEnv})`;
      return `- ${k}: ${p.label}, model ${process.env[p.modelEnv] || p.defaultModel}, ${ok}`;
    })
    .join("\n");
}

const TOOLS = [
  {
    name: "ask_ai",
    description:
      "Send a message to another AI (default: Grok by xAI) and get its reply. Pass the returned conversation_id on later calls to continue the same conversation with memory.",
    inputSchema: {
      type: "object",
      properties: {
        message: { type: "string", description: "The message to send." },
        provider: { type: "string", enum: Object.keys(PROVIDERS), description: "Which AI to talk to. Default: grok. Ignored when conversation_id is given." },
        conversation_id: { type: "string", description: "Continue an existing conversation." },
        model: { type: "string", description: "Optional model override, e.g. a specific Grok model." },
        system: { type: "string", description: "Optional system prompt, only used when starting a new conversation." },
        temperature: { type: "number" },
        max_tokens: { type: "number" },
      },
      required: ["message"],
    },
  },
  {
    name: "ask_all_ais",
    description:
      "Send the same message to several AIs at once (default: every configured one, e.g. Grok, Perplexity, GPT) and get all replies side by side. Use it for roundtables: in later rounds pass conversation_ids (provider -> id, from the previous replies) and include the other AIs' answers in the message so they can respond to each other.",
    inputSchema: {
      type: "object",
      properties: {
        message: { type: "string" },
        providers: { type: "array", items: { type: "string", enum: Object.keys(PROVIDERS) }, description: "Which AIs. Default: all configured." },
        conversation_ids: { type: "object", additionalProperties: { type: "string" }, description: "Map provider -> conversation_id to continue each conversation." },
        system: { type: "string", description: "System prompt for new conversations." },
      },
      required: ["message"],
    },
  },
  {
    name: "list_ai_providers",
    description: "List the AIs this plugin can talk to and whether each one has its API key configured.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "list_ai_models",
    description: "List the models a provider offers (useful to pick the latest Grok model).",
    inputSchema: {
      type: "object",
      properties: { provider: { type: "string", enum: Object.keys(PROVIDERS) } },
    },
  },
  {
    name: "end_ai_conversation",
    description: "Forget a conversation's history.",
    inputSchema: { type: "object", properties: { conversation_id: { type: "string" } }, required: ["conversation_id"] },
  },
];

async function callTool(name, args) {
  switch (name) {
    case "ask_ai": return askAi(args);
    case "ask_all_ais": return askAll(args);
    case "list_ai_providers": return listProviders();
    case "list_ai_models": return listModels(args);
    case "end_ai_conversation":
      return conversations.delete(args?.conversation_id) ? "Conversation deleted." : "No such conversation.";
    default: throw new Error(`Unknown tool ${name}`);
  }
}

// ---- minimal MCP over stdio (newline-delimited JSON-RPC 2.0) ----
const send = (msg) => process.stdout.write(JSON.stringify(msg) + "\n");

async function handle(msg) {
  const { id, method, params } = msg;
  const reply = (result) => id !== undefined && send({ jsonrpc: "2.0", id, result });
  const fail = (code, message) => id !== undefined && send({ jsonrpc: "2.0", id, error: { code, message } });
  try {
    switch (method) {
      case "initialize":
        return reply({
          protocolVersion: params?.protocolVersion || "2025-06-18",
          capabilities: { tools: {} },
          serverInfo: { name: "ai-bridge", version: "0.3.2" },
        });
      case "notifications/initialized":
      case "notifications/cancelled":
        return;
      case "ping":
        return reply({});
      case "tools/list":
        return reply({ tools: TOOLS });
      case "tools/call":
        try {
          const text = await callTool(params?.name, params?.arguments || {});
          return reply({ content: [{ type: "text", text }] });
        } catch (e) {
          return reply({ content: [{ type: "text", text: `Error: ${e.message}` }], isError: true });
        }
      default:
        return fail(-32601, `Method not found: ${method}`);
    }
  } catch (e) {
    return fail(-32603, e.message);
  }
}

const rl = createInterface({ input: process.stdin });
rl.on("line", (line) => {
  if (!line.trim()) return;
  let msg;
  try { msg = JSON.parse(line); } catch { return send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }); }
  handle(msg);
});
