import { AIProvider } from '../interfaces';
import OpenAI from 'openai';

export class OpenRouterProvider implements AIProvider {
  private client: OpenAI;
  private modelName: string;

  constructor(apiKey: string, modelName: string, baseUrl?: string) {
    if (!apiKey) {
      throw new Error('OpenRouter API key is missing. Enable OpenRouter Provider in settings.');
    }
    this.client = new OpenAI({
      apiKey: apiKey,
      baseURL: baseUrl || 'https://openrouter.ai/api/v1',
      defaultHeaders: {
        'HTTP-Referer': 'https://localhost:3000',
        'X-Title': 'PSD Aspect Ratio Adapter',
      },
    });
    this.modelName = modelName;
  }

  async analyzeImage(imageBase64: string, mimeType: string, prompt: string): Promise<string> {
    try {
      const response = await this.client.chat.completions.create({
        model: this.modelName,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              {
                type: 'image_url',
                image_url: {
                  url: `data:${mimeType};base64,${imageBase64}`,
                },
              },
            ],
          },
        ],
      });

      return response.choices[0]?.message?.content || '';
    } catch (error: any) {
      throw new Error(`OpenRouter analyzeImage failed: ${error.message || error}`);
    }
  }

  async generateText(prompt: string, systemPrompt?: string): Promise<string> {
    try {
      const response = await this.client.chat.completions.create({
        model: this.modelName,
        messages: [
          ...(systemPrompt ? [{ role: 'system', content: systemPrompt } as const] : []),
          { role: 'user', content: prompt },
        ],
      });

      return response.choices[0]?.message?.content || '';
    } catch (error: any) {
      throw new Error(`OpenRouter generateText failed: ${error.message || error}`);
    }
  }

  async generateImage(prompt: string): Promise<Buffer> {
    throw new Error('OpenRouter does not support image generation.');
  }

  async editImage(_imageBuffer: Buffer, _prompt: string, _size?: string): Promise<Buffer> {
    throw new Error('OpenRouter does not support image editing.');
  }
}
