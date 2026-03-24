import Anthropic from '@anthropic-ai/sdk';
import dotenv from 'dotenv';

dotenv.config();

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

const DEFAULT_MODEL = process.env.AI_MODEL || 'claude-sonnet-4-6';

export async function askAI(prompt, { model = DEFAULT_MODEL, maxTokens = 4096, system } = {}) {
  const messages = [{ role: 'user', content: prompt }];

  const params = {
    model,
    max_tokens: maxTokens,
    messages,
  };

  if (system) {
    params.system = system;
  }

  const response = await client.messages.create(params);
  return response.content[0].text;
}

export { client, DEFAULT_MODEL };
