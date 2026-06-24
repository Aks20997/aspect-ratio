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
        name: 'GPT Image 2',
        capabilities: ['image-gen'],
        description: 'Generates at arbitrary sizes, matching the target aspect ratio exactly with no cropping or stretching.'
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
