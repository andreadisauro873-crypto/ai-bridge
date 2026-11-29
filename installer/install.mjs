// ai-bridge installer: copies the plugin to ~/.ai-bridge/plugin, installs it in
// Claude Code and saves the API keys you type (hidden) in Claude Code's secure storage.
import { cpSync, rmSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..");
const DEST = join(homedir(), ".ai-bridge", "plugin");
const PLUGIN = "ai-bridge@ai-bridge-market";
const win = process.platform === "win32";

function claude(args, input) {
  return spawnSync("claude", args, { input, encoding: "utf8", shell: win });
}

function askHidden(question) {
  return new Promise((resolve) => {
    process.stdout.write(question);
    const stdin = process.stdin;
    let value = "";
    stdin.setRawMode?.(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    const onData = (ch) => {
      for (const c of ch) {
        if (c === "\r" || c === "\n") {
          stdin.setRawMode?.(false); stdin.pause(); stdin.off("data", onData);
          process.stdout.write("\n"); return resolve(value.trim());
        }
        if (c === "\u0003") process.exit(1);
        if (c === "\u007f" || c === "\b") { if (value) { value = value.slice(0, -1); process.stdout.write("\b \b"); } continue; }
        value += c; process.stdout.write("*");
      }
    };
    stdin.on("data", onData);
  });
}

console.log("\n=== Installazione ai-bridge ===\n");
if (claude(["--version"]).status !== 0) {
  console.log("Non trovo Claude Code. Installalo da https://claude.com/claude-code e riprova.");
  process.exit(1);
}

console.log("1/3 Copio il plugin in " + DEST);
rmSync(DEST, { recursive: true, force: true });
mkdirSync(DEST, { recursive: true });
cpSync(SRC, DEST, { recursive: true, filter: (p) => !p.includes(".git") });

console.log("2/3 Installo il plugin in Claude Code");
claude(["plugin", "marketplace", "remove", "ai-bridge-market"]);
let r = claude(["plugin", "marketplace", "add", DEST]);
if (r.status !== 0) { console.log(r.stdout + r.stderr); process.exit(1); }
r = claude(["plugin", "install", PLUGIN]);
if (r.status !== 0) { console.log(r.stdout + r.stderr); process.exit(1); }

console.log("3/3 Chiavi API (si incollano qui, non si vedono mentre scrivi). Premi Invio per saltarne una.\n");
const keys = {
  gemini_api_key: await askHidden("  Chiave Gemini, gratis (aistudio.google.com/apikey): "),
  xai_api_key: await askHidden("  Chiave Grok (console.x.ai): "),
  perplexity_api_key: await askHidden("  Chiave Perplexity (perplexity.ai/settings/api): "),
  openai_api_key: await askHidden("  Chiave OpenAI/GPT (platform.openai.com/api-keys): "),
};
const filled = Object.fromEntries(Object.entries(keys).filter(([, v]) => v));
if (Object.keys(filled).length) {
  r = claude(["plugin", "configure", PLUGIN, "--values-stdin"], JSON.stringify(filled));
  if (r.status !== 0) console.log("Non sono riuscito a salvare le chiavi: " + r.stdout + r.stderr);
}

console.log("\nFatto! Chiudi e riapri Claude Code, poi prova:  /ai-bridge:roundtable come posso imparare a programmare?");
console.log("Per cambiare le chiavi in futuro: /plugin configure " + PLUGIN + "\n");
