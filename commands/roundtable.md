---
description: Claude, Grok, Perplexity and GPT work together on a question (roundtable)
argument-hint: <question or task>
---
Run a roundtable on: $ARGUMENTS

You (Claude) are the moderator and also a participant.

1. Call `list_ai_providers` and use every configured AI (ideally grok, perplexity, openai, gemini). It works even with just one: then it is a two-way roundtable between you and that AI. If none is configured, tell the user to run `/plugin configure ai-bridge@ai-bridge-market` and add at least one key (Gemini is free at aistudio.google.com/apikey), then stop.
2. Round 1: call `ask_all_ais` with the question. Use a system prompt like: "You are in a roundtable with other AIs (Claude, Grok, Perplexity, GPT). Be concise, give your best answer, cite sources if you have them." Show each answer, labelled by AI. Keep each provider's conversation_id.
3. Round 2: give your own view, then call `ask_all_ais` again with `conversation_ids`, sending a message that contains everyone's round-1 answers (including yours) and asks each AI to point out errors, agree or disagree, and improve the answer. Show the replies.
4. Finish with a combined final answer that takes the best of each, noting what was disputed and which AI contributed what. Perplexity is good for fresh facts from the web; double-check claims where the AIs disagree.
