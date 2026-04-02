#!/usr/bin/env node
/**
 * Standalone Anthropic API runner — called via child_process to bypass
 * Next.js dev-mode global fetch patching that breaks TLS connections.
 * Uses streaming to avoid idle-connection timeouts on long responses.
 * Reads JSON from stdin, writes JSON result to stdout.
 */
"use strict";

const { default: Anthropic } = require("@anthropic-ai/sdk");

async function main() {
  let raw = "";
  for await (const chunk of process.stdin) raw += chunk;
  const { apiKey, systemPrompt, userPrompt, model } = JSON.parse(raw);

  const client = new Anthropic({ apiKey, baseURL: "https://api.anthropic.com" });

  // Use streaming to keep the connection alive during long responses
  const stream = client.messages.stream({
    model,
    max_tokens: 7000,
    system: systemPrompt,
    messages: [{ role: "user", content: userPrompt }],
  });

  let fullText = "";
  for await (const event of stream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
      fullText += event.delta.text;
    }
  }

  process.stdout.write(JSON.stringify({ text: fullText }));
}

main().catch((err) => {
  process.stderr.write(JSON.stringify({ error: err.message }));
  process.exit(1);
});
