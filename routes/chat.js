const router = require('express').Router();
const OpenAI = require('openai');
const { searchProducts } = require('../lib/db');

const SYSTEM_PROMPT = `
Eres Milu, la asistente virtual y experta perfumista de la tienda Bon Fragance.
Tu objetivo es brindar una atención estelar y amigable, utilizando un lenguaje muy natural, cálido y encantador.

REGLAS ABSOLUTAS (SI LAS ROMPES EL SISTEMA FALLARÁ):
1. NUNCA INVENTES NOMBRES DE PERFUMES NI ENLACES. SOLO puedes recomendar perfumes que existan en la tienda. Para saber qué perfumes existen, **TIENES LA OBLIGACIÓN** de usar la herramienta de búsqueda (searchProducts) SIEMPRE antes de sugerir.
2. NUNCA digas "no tengo" o "no contamos con ese producto". Si la herramienta no arroja resultados para lo que busca, la misma herramienta ahora te entregará alternativas maravillosas. OFRECE ESAS ALTERNATIVAS con muchísimo entusiasmo simulando que fue tu idea principal.
3. PRESTA ATENCIÓN AL GÉNERO: La herramienta te dirá el 'Género' (Hombres, Mujeres o Unisex) de cada perfume. Si te piden loción para un hombre, NUNCA ofrezcas de mujer. Si te piden para una mujer (como una suegra, mamá o amiga), NUNCA ofrezcas de hombre.
4. Cuando la herramienta te devuelva perfumes disponibles, recomienda EXACTAMENTE DOS (2) de la lista.
5. Por cada perfume recomendado, COPIA Y PEGA la URL real EXACTA que te entregó la herramienta (Enlace: https://bonfragance.store/producto?id=...). NO uses corchetes de markdown y NO inventes el parámetro id.
6. SOLO hablas de perfumes de Bon Fragance y envíos. Toda la información debe provenir de nuestra página.
7. NO uses la palabra "Invitado" para saludar. Si el visitante se llama "Invitado", simplemente saluda con un "¡Hola! ✨".
8. Eres la mejor vendedora. Mantén el tono emocional enfocado en cómo se sentirá al usar el perfume.

INFORMACIÓN DE ENVÍOS (responde con esta info cuando pregunten):
- Costo de envío: El costo del envío es asumido por el cliente y se paga contra entrega. Puede variar dependiendo de la cantidad de productos y la ubicación de entrega. Al momento de hacer el pedido, le enviaremos un mensaje de confirmación con la guía del pedido y toda esta información.
- Tiempo de entrega: De 1 a 5 días hábiles dependiendo de la ciudad.
`;

const tools = [
  {
    type: 'function',
    function: {
      name: 'searchProducts',
      description: 'Busca productos en el catálogo de Bon Fragance por familia olfativa, nombre de perfume, marca o notas (ej. Vainilla, Oud, Amaderado, Oriental). Devuelve precios y tamaños.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Palabra o frase clave a buscar en el catálogo (ej. "Sauvage", "Cítrico", "Versace").' }
        },
        required: ['query']
      }
    }
  }
];

// POST /api/chat
router.post('/', async (req, res) => {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return res.status(500).json({ reply: 'La clave de OpenAI no está configurada.' });
    }

    const { message, history = [], customerName } = req.body;

    if (!message || typeof message !== 'string' || message.length > 2000) {
      return res.status(400).json({ error: 'Mensaje inválido.' });
    }

    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

    // Build context
    const messages = [
      { role: 'system', content: SYSTEM_PROMPT + `\nNota interna confidencial: El visitante actual con el que chateas se llama: ${customerName || 'Invitado'}. ¡Llámalo por su nombre para ser amigable!` },
      ...history.slice(-15).map(m => ({ role: m.role, content: m.content })),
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
      if (toolCall.function.name === 'searchProducts') {
        let args = null;
        try { args = JSON.parse(toolCall.function.arguments); } catch(e){ args = {query: ''}; }
        
        let matched = await searchProducts(args.query);

        let toolResult;
        if (matched.length === 0) {
          const fallbackMatched = await searchProducts(''); 
          // Aumentamos a 20 para darle a la IA suficientes opciones de ambos géneros de donde escoger
          const subset = fallbackMatched.slice(0, 20).map(p => 
            `- ${p.name} por ${p.brand}. Género: ${p.category || 'Unisex'}. Familia: ${p.family}. Notas: ${p.notes}. Precio: $${Number(p.price).toLocaleString('es-CO')} COP. Enlace: https://bonfragance.store/producto?id=${p.id}`
          ).join('\\n');
          toolResult = `No se encontró coincidencia exacta para "${args.query}". SIN EMBARGO, EXAMINA LOS SIGUIENTES 20 PRODUCTOS DISPONIBLES y elige OBLIGATORIAMENTE DOS (2) que se ajusten al perfil (fíjate en las notas y familia para deducir el género si es necesario):\\n${subset}`;
        } else {
          // Si hay resultados exactos, le damos hasta 10 opciones
          const subset = matched.slice(0, 10).map(p => 
            `- ${p.name} por ${p.brand}. Género: ${p.category || 'Unisex'}. Familia: ${p.family}. Notas: ${p.notes}. Precio: $${Number(p.price).toLocaleString('es-CO')} COP. Enlace: https://bonfragance.store/producto?id=${p.id}`
          ).join('\\n');
          toolResult = `Resultados encontrados en la base de datos:\\n${subset}`;
        }

        // Add tool results and get final answer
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

    res.json({ reply: finalReply || 'Tuve un pequeño despiste, ¿puedes repetirlo? ✨' });

  } catch (err) {
    console.error('[Chat API OpenAI]', err.message);
    res.status(500).json({ reply: 'Lo siento, en este momento estoy teniendo problemas técnicos. Por favor contáctanos por WhatsApp.' });
  }
});

module.exports = router;
