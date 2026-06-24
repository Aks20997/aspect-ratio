import { AIProvider } from './interfaces';
import { OpenAIProvider } from './providers/openai';

/**
 * Returns an AI provider for the given id.
 *
 * This build is OpenAI-only (analysis on GPT-5, generation on GPT Image 2), so
 * the Google / Anthropic / OpenRouter providers are intentionally NOT imported
 * here — that keeps their SDKs (and transitive deps like `semver`) out of the
 * serverless bundle. The provider files still exist under ./providers; re-add the
 * imports and cases here if multi-provider support is ever needed again.
 */
export function getAIProvider(
  providerId: string,
  modelName: string,
  headers: { get: (name: string) => string | null }
): AIProvider {
  const pId = providerId.toLowerCase();
  if (pId === 'openai') {
    // Prefer the server-side env var (OPENAI_API_KEY / OPENAI_API_BASE); fall back
    // to a per-request header only if a client still sends one.
    const apiKey = headers.get('x-openai-key') || process.env.OPENAI_API_KEY || '';
    const baseUrl =
      headers.get('x-openai-base') || process.env.OPENAI_API_BASE || undefined;
    return new OpenAIProvider(apiKey, modelName, baseUrl);
  }
  throw new Error(`Unsupported AI provider: ${providerId} (this build is OpenAI-only)`);
}

// Simulated update: feat: abstract AI provider interface and factory

// Simulated update: feat: abstract AI provider interface and factory
