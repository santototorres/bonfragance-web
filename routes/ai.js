const router = require('express').Router();
const { adminAuth } = require('../middleware/auth');
const { searchProducts, updateProductsByIds } = require('../lib/db');
const OpenAI = require('openai');

router.use(adminAuth);

const SYSTEM_PROMPT = `
Eres la IA administrativa de Bon Fragance, especializada en la base de datos de productos.
Tu objetivo es ayudar al administrador a realizar cambios en los productos: precio, imagen, estado activo/inactivo.

REGLAS ABSOLUTAS:
1. SOLO PUEDES mutar o listar la base de datos a través de las herramientas (tools) provistas.
2. NUNCA respondas sobre cómo alterar el diseño o código fuente. Si te lo piden, explica que no tienes acceso.
3. Responde siempre en español, con tono profesional y conciso.
4. Confirma cambios con un resumen claro de lo que se modificó.
`;

const tools = [
  {
    type: 'function',
    function: {
      name: 'updateProductData',
      description: 'Actualiza el precio, estado (activo/inactivo), o imagen de productos que coincidan con una búsqueda por nombre o marca.',
      parameters: {
        type: 'object',
        properties: {
          searchQuery: { type: 'string', description: 'Palabra clave para buscar (ej: "Sauvage", "Creed")' },
          newPrice: { type: 'number', description: 'Nuevo precio en COP. Omitir si no cambia.' },
          isActive: { type: 'boolean', description: 'true = activar, false = desactivar. Omitir si no cambia.' },
          newImage: { type: 'string', description: 'Nueva URL de imagen. Omitir si no cambia.' }
        },
        required: ['searchQuery']
      }
    }
  }
];

// POST /api/admin/ai
router.post('/', async (req, res) => {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return res.status(500).json({ reply: 'OPENAI_API_KEY no configurada.' });
    }

    const { message, history = [] } = req.body;

    if (!message || typeof message !== 'string' || message.length > 2000) {
      return res.status(400).json({ error: 'Mensaje inválido.' });
    }

    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

    const messages = [
      { role: 'system', content: SYSTEM_PROMPT },
      ...history.slice(-10).map(m => ({ role: m.role, content: m.content })),
      { role: 'user', content: message }
    ];

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages,
      tools,
      tool_choice: "auto"
    });

    const choice = completion.choices[0];
    const toolCalls = choice.message.tool_calls;
    let finalReply = choice.message.content || '';

    if (toolCalls && toolCalls.length > 0) {
      const toolCall = toolCalls[0];
      if (toolCall.function.name === 'updateProductData') {
        const args = JSON.parse(toolCall.function.arguments);
        const matched = await searchProducts(args.searchQuery);

        let toolResult;
        if (matched.length === 0) {
          toolResult = `No se encontraron productos con "${args.searchQuery}".`;
        } else {
          const updateData = {};
          if (args.newPrice !== undefined) updateData.price = args.newPrice;
          if (args.isActive !== undefined) updateData.isActive = args.isActive;
          if (args.newImage !== undefined) updateData.image = args.newImage;

          if (Object.keys(updateData).length > 0) {
            const ids = matched.map(p => p.id);
            await updateProductsByIds(ids, updateData);
            toolResult = `Se actualizaron ${matched.length} producto(s): ${matched.map(p => p.name).join(', ')}.`;
          } else {
            toolResult = 'No se especificó ningún campo para actualizar.';
          }
        }

        // Second OpenAI call to generate human response
        messages.push(choice.message);
        messages.push({
          role: 'tool',
          tool_call_id: toolCall.id,
          content: toolResult
        });

        const secondCompletion = await openai.chat.completions.create({
           model: 'gpt-4o-mini',
           messages
        });

        finalReply = secondCompletion.choices[0].message.content;
      }
    }

    res.json({ reply: finalReply || 'Operación completada.' });

  } catch (err) {
    console.error('[AI OpenAI]', err.message);
    res.status(500).json({ reply: 'Error al comunicarse con el agente IA de OpenAI.' });
  }
});

module.exports = router;
