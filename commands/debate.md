---
description: Let Claude and another AI discuss a topic for a few rounds
argument-hint: <topic> [provider, default grok]
---
Run a short discussion between you (Claude) and another AI about: $ARGUMENTS

1. If the user named a provider (grok, perplexity, openai, gemini, deepseek, mistral) use it, otherwise use "grok".
2. Use the `ask_ai` tool. Send your opening view and ask for theirs. Keep the returned `conversation_id` and pass it on every later call so the other AI remembers the discussion.
3. Do 3 rounds back and forth. Show each of their replies verbatim, labelled with the provider name.
4. End with a brief summary of where you agree and disagree.
