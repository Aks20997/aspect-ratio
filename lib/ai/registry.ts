export interface ModelConfig {
  id: string;
  name: string;
  capabilities: ('vision' | 'text' | 'image-gen')[];
  description: string;
}

export interface ProviderConfig {
  id: string;
  name: string;
  models: ModelConfig[];
  defaultAnalysisModel: string;
  defaultGenerationModel?: string;
}

export const PROVIDER_REGISTRY: Record<string, ProviderConfig> = {
  google: {
    id: 'google',
    name: 'Google Gemini',
    defaultAnalysisModel: 'gemini-1.5-flash',
    models: [
      {
        id: 'gemini-1.5-flash',
        name: 'Gemini 1.5 Flash',
        capabilities: ['vision', 'text'],
        description: 'Fast, cost-efficient, and powerful multimodal model.'
      },
      {
        id: 'gemini-1.5-pro',
        name: 'Gemini 1.5 Pro',
        capabilities: ['vision', 'text'],
        description: 'Highly intelligent model for complex reasoning and analysis.'
      },
      {
        id: 'gemini-2.0-flash',
        name: 'Gemini 2.0 Flash',
        capabilities: ['vision', 'text'],
        description: 'Next-generation fast and highly capable visual reasoning model.'
      },
      {
        id: 'gemini-2.5-flash',
        name: 'Gemini 2.5 Flash',
        capabilities: ['vision', 'text'],
        description: 'Advanced, high-performance multimodal model.'
      },
      {
        id: 'gemini-3-flash',
        name: 'Gemini 3.0 Flash',
        capabilities: ['vision', 'text'],
        description: 'Newest generation preview visual model.'
      },
      {
        id: 'gemini-3.5-flash',
        name: 'Gemini 3.5 Flash',
        capabilities: ['vision', 'text'],
        description: 'Flagship developer preview model.'
      },
      {
        id: 'custom',
        name: 'Custom Model ID...',
        capabilities: ['vision', 'text'],
        description: 'Type a custom Google Generative AI model name.'
      }
    ]
  },
  anthropic: {
    id: 'anthropic',
    name: 'Anthropic Claude',
    defaultAnalysisModel: 'claude-3-5-sonnet-20240620',
    models: [
      {
        id: 'claude-3-5-sonnet-20240620',
        name: 'Claude 3.5 Sonnet',
        capabilities: ['vision', 'text'],
        description: 'State-of-the-art visual understanding and reasoning model.'
      }
    ]
  },
  openai: {
    id: 'openai',
    name: 'OpenAI GPT / DALL-E',
    defaultAnalysisModel: 'gpt-4o-mini',
    defaultGenerationModel: 'dall-e-3',
    models: [
      {
        id: 'gpt-4o-mini',
        name: 'GPT-4o Mini',
        capabilities: ['vision', 'text'],
        description: 'Lightweight, fast, and cost-effective vision-capable model.'
      },
      {
        id: 'gpt-4o',
        name: 'GPT-4o',
        capabilities: ['vision', 'text'],
        description: 'Flagship high-intelligence multimodal model.'
      },
      {
        id: 'dall-e-3',
        name: 'DALL-E 3',
        capabilities: ['image-gen'],
        description: 'Premium AI image generation model.'
      }
    ]
  },
  openrouter: {
    id: 'openrouter',
    name: 'OpenRouter',
    defaultAnalysisModel: 'google/gemini-2.0-flash-exp',
    models: [
      {
        id: 'google/gemini-2.0-flash-exp',
        name: 'Gemini 2.0 Flash (via OpenRouter)',
        capabilities: ['vision', 'text'],
        description: 'Fast, state-of-the-art vision model.'
      },
      {
        id: 'anthropic/claude-3.5-sonnet',
        name: 'Claude 3.5 Sonnet (via OpenRouter)',
        capabilities: ['vision', 'text'],
        description: 'Top-tier intelligence model.'
      },
      {
        id: 'openai/gpt-4o',
        name: 'GPT-4o (via OpenRouter)',
        capabilities: ['vision', 'text'],
        description: 'Standard OpenAI flagship model.'
      }
    ]
  }
};

export const getAnalysisModels = (): { providerId: string; model: ModelConfig }[] => {
  const list: { providerId: string; model: ModelConfig }[] = [];
  Object.values(PROVIDER_REGISTRY).forEach((provider) => {
    provider.models.forEach((model) => {
      if (model.capabilities.includes('vision')) {
        list.push({ providerId: provider.id, model });
      }
    });
  });
  return list;
};

export const getGenerationModels = (): { providerId: string; model: ModelConfig }[] => {
  const list: { providerId: string; model: ModelConfig }[] = [];
  Object.values(PROVIDER_REGISTRY).forEach((provider) => {
    provider.models.forEach((model) => {
      if (model.capabilities.includes('image-gen')) {
        list.push({ providerId: provider.id, model });
      }
    });
  });
  return list;
};
