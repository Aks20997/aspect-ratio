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
  openai: {
    id: 'openai',
    name: 'OpenAI GPT / GPT Image',
    defaultAnalysisModel: 'gpt-5',
    defaultGenerationModel: 'gpt-image-2',
    models: [
      {
        id: 'gpt-5',
        name: 'GPT-5',
        capabilities: ['vision', 'text'],
        description: 'Next-generation frontier language and vision model.'
      },
      {
        id: 'gpt-image-2',
        name: 'GPT Image 2 (exact ratio)',
        capabilities: ['image-gen'],
        description: 'Generates at arbitrary sizes, so it matches the target aspect ratio almost exactly with no stretching and only a few pixels of edge crop.'
      },
      {
        id: 'gpt-image-1.5',
        name: 'GPT Image 1.5 (high fidelity)',
        capabilities: ['image-gen'],
        description: 'Preserves source text, logos and colors with high input fidelity. Renders at fixed canvas sizes (1024/1536), so reaching an exact target ratio may crop more of the edges.'
      }
    ]
  }
};

export const getAnalysisModels = (): { providerId: string; model: ModelConfig }[] => {
  const list: { providerId: string; model: ModelConfig }[] = [];
  PROVIDER_REGISTRY.openai.models.forEach((model) => {
    if (model.capabilities.includes('vision')) {
      list.push({ providerId: 'openai', model });
    }
  });
  return list;
};

export const getGenerationModels = (): { providerId: string; model: ModelConfig }[] => {
  const list: { providerId: string; model: ModelConfig }[] = [];
  PROVIDER_REGISTRY.openai.models.forEach((model) => {
    if (model.capabilities.includes('image-gen')) {
      list.push({ providerId: 'openai', model });
    }
  });
  return list;
};
