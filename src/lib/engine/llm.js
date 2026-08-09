import { GoogleGenerativeAI } from '@google/generative-ai';

/**
 * Execute LLM Call with Retry Logic
 */
export async function executeLLMCall(prompt, config = {}, maxAttempts = 3) {
  const apiKey = process.env.GEMINI_API_KEY || process.env.LLM_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  let lastError = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      if (apiKey) {
        const genAI = new GoogleGenerativeAI(apiKey);
        const modelName = config.model || 'gemini-1.5-flash';
        const model = genAI.getGenerativeModel({ model: modelName });
        
        const result = await model.generateContent(prompt);
        const responseText = result.response.text();

        return {
          success: true,
          text: responseText,
          provider: 'google-gemini',
          model: modelName,
          attempt_count: attempt
        };
      } else {
        // Disclosed realistic LLM simulation fallback with delay
        await new Promise(resolve => setTimeout(resolve, 800));
        
        const simulatedText = `[POSITIVE] Summary: ${prompt.substring(0, 100)}... Output generated via AI workflow engine (simulated LLM response for demonstration).`;

        return {
          success: true,
          text: simulatedText,
          provider: 'llm-stub-demonstration',
          model: config.model || 'gemini-1.5-flash-stub',
          attempt_count: attempt,
          note: 'Real Gemini API key can be set in environment variables GEMINI_API_KEY'
        };
      }
    } catch (err) {
      console.warn(`[LLM Attempt ${attempt}/${maxAttempts} Failed]:`, err.message);
      lastError = err;
      if (attempt < maxAttempts) {
        // Exponential backoff retry delay
        await new Promise(resolve => setTimeout(resolve, 500 * attempt));
      }
    }
  }

  throw new Error(`LLM Call failed after ${maxAttempts} attempts: ${lastError?.message || 'Unknown error'}`);
}
