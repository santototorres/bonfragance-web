const Anthropic = require('@anthropic-ai/sdk');
require('dotenv').config();

const SYSTEM_PROMPT = "You are Milu.";
const tools = [
  {
    name: 'searchProducts',
    description: 'Busca productos',
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Palabra' }
      },
      required: ['query']
    }
  }
];

async function test() {
  try {
    const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const response = await anthropic.messages.create({
      model: 'claude-3-haiku-20240307',
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: 'hola' }],
      tools,
    });
    console.log("Success:", response.content);
  } catch (err) {
    console.error("Error detected:", err.message);
  }
}

test();
