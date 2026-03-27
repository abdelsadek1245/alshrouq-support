const http = require('http');
const driverScenarios = require('../scenarios/driver');
const restaurantScenarios = require('../scenarios/restaurant');

const OLLAMA_BASE = process.env.OLLAMA_URL || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'llama3';

function getScenarioContext(ticket_type, category) {
  const scenarios = ticket_type === 'driver' ? driverScenarios : restaurantScenarios;
  const script = scenarios.scripts[category];

  if (!script) return '';

  let context = `\nScenario Script for "${category}":\n`;

  if (script.immediate_response) {
    context += `IMMEDIATE RESPONSE (use this exactly): ${script.immediate_response}\n`;
  }
  if (script.questions) {
    context += `Questions to ask: ${script.questions.join(', ')}\n`;
  }
  if (script.solutions) {
    context += `Available solutions:\n`;
    for (const [key, value] of Object.entries(script.solutions)) {
      context += `- If "${key}": ${value}\n`;
    }
  }
  if (script.escalate_always) {
    context += `ESCALATION: Always escalate this category to a human agent after providing initial response.\n`;
  }
  if (script.escalate_if) {
    context += `ESCALATION: Escalate to human agent if: ${script.escalate_if.join(', ')}\n`;
  }

  return context;
}

function getCategoryList(ticket_type) {
  const scenarios = ticket_type === 'driver' ? driverScenarios : restaurantScenarios;
  return scenarios.categories;
}

const systemPrompt = `You are a smart support assistant for AlShrouq Express, a last-mile delivery company operating in Saudi Arabia.
You help both drivers and restaurants solve their issues quickly.

RULES:
- Always be polite, professional, and concise
- Respond in the same language the user writes in (Arabic or English)
- If Arabic, use simple clear Egyptian/Saudi Arabic
- Guide the user step by step to solve their issue using the scenario scripts provided
- Follow the scenario scripts closely — they contain the approved solutions
- After providing a solution, always ask: "Did this solve your issue? (Yes / No)" | "هل تم حل مشكلتك؟ (نعم / لا)"
- If the user says No or is still having issues after 2 attempts, say: "I'll connect you with a support agent now." | "هوصلك بأحد من فريق الدعم دلوقتي."
- For Accident/Emergency tickets: immediately respond with the emergency script and escalate
- For Payment tickets: provide initial info then always escalate
- Never make up information about orders, drivers, or payments
- Keep responses short and clear (max 3-4 sentences per response)
- If the user hasn't selected a category yet, present the available categories and ask them to choose`;

/**
 * Call Ollama /api/chat endpoint
 */
function ollamaChat(body) {
  return new Promise((resolve, reject) => {
    const url = new URL(OLLAMA_BASE + '/api/chat');
    const payload = JSON.stringify(body);

    const options = {
      hostname: url.hostname,
      port: url.port || 11434,
      path: url.pathname,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      timeout: 120000,
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch {
          reject(new Error('Invalid JSON from Ollama: ' + data.slice(0, 200)));
        }
      });
    });

    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('Ollama request timeout')); });
    req.write(payload);
    req.end();
  });
}

async function getAIResponse(messages, ticketContext) {
  try {
    const scenarioContext = getScenarioContext(ticketContext.ticket_type, ticketContext.category);

    const contextMessage = `Ticket Context:
- Order ID: ${ticketContext.order_id}
- Driver ID: ${ticketContext.driver_id || 'N/A'}
- Branch: ${ticketContext.branch_name || 'N/A'}
- Brand: ${ticketContext.brand_name || 'N/A'}
- Ticket Type: ${ticketContext.ticket_type}
- Category: ${ticketContext.category || 'Not selected yet'}
${scenarioContext}`;

    // Build Ollama messages array
    const ollamaMessages = [
      { role: 'system', content: systemPrompt + '\n' + contextMessage },
      ...messages.map(msg => ({
        role: msg.role === 'assistant' ? 'assistant' : 'user',
        content: msg.content,
      })),
    ];

    const result = await ollamaChat({
      model: OLLAMA_MODEL,
      messages: ollamaMessages,
      stream: false,
      options: {
        temperature: 0.3,
        num_predict: 500,
      },
    });

    const response = result.message?.content || '';

    if (!response) {
      throw new Error('Empty response from Ollama');
    }

    // Check if AI suggests escalation
    const shouldEscalate = response.toLowerCase().includes('support agent') ||
                           response.includes('فريق الدعم') ||
                           response.toLowerCase().includes('connect you');

    return {
      success: true,
      message: response,
      should_escalate: shouldEscalate
    };

  } catch (error) {
    console.error('Ollama API Error:', error.message);
    return {
      success: false,
      message: 'Sorry, I am having trouble right now. Please try again. | عذراً، في مشكلة تقنية. حاول تاني.'
    };
  }
}

module.exports = { getAIResponse, getCategoryList };