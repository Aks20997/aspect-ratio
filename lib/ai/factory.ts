import { AIProvider } from './interfaces';
import { GoogleProvider } from './providers/google';
import { AnthropicProvider } from './providers/anthropic';
import { OpenAIProvider } from './providers/openai';
import { OpenRouterProvider } from './providers/openrouter';

export function getAIProvider(
  providerId: string,
  modelName: string,
  headers: { get: (name: string) => string | null }
): AIProvider {
  const pId = providerId.toLowerCase();
  switch (pId) {
    case 'google': {
      const apiKey = headers.get('x-google-key') || '';
      return new GoogleProvider(apiKey, modelName);
    }
    case 'anthropic': {
      const apiKey = headers.get('x-anthropic-key') || '';
      const baseUrl = headers.get('x-anthropic-base') || undefined;
      return new AnthropicProvider(apiKey, modelName, baseUrl);
    }
    case 'openai': {
      const apiKey = headers.get('x-openai-key') || '';
      const baseUrl = headers.get('x-openai-base') || undefined;
      return new OpenAIProvider(apiKey, modelName, baseUrl);
    }
    case 'openrouter': {
      const apiKey = headers.get('x-openrouter-key') || '';
      const baseUrl = headers.get('x-openrouter-base') || undefined;
      return new OpenRouterProvider(apiKey, modelName, baseUrl);
    }
    default:
      throw new Error(`Unsupported AI provider: ${providerId}`);
  }
}

// Simulated update: feat: abstract AI provider interface and factory

// Simulated update: feat: abstract AI provider interface and factory
