import { AIProvider } from '../interfaces';
import Anthropic from '@anthropic-ai/sdk';

export class AnthropicProvider implements AIProvider {
  private client: Anthropic;
  private modelName: string;

  constructor(apiKey: string, modelName: string, baseUrl?: string) {
    if (!apiKey) {
      throw new Error('Anthropic API key is missing. Enable Anthropic Provider in settings.');
    }
    this.client = new Anthropic({
      apiKey: apiKey,
      ...(baseUrl ? { baseURL: baseUrl } : {}),
    });
    this.modelName = modelName;
  }

  async analyzeImage(imageBase64: string, mimeType: string, prompt: string): Promise<string> {
    try {
      // Anthropic requires exact image format. We map it to supported types.
      let mediaType: 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp' = 'image/png';
      if (mimeType.includes('jpeg') || mimeType.includes('jpg')) {
        mediaType = 'image/jpeg';
      } else if (mimeType.includes('gif')) {
        mediaType = 'image/gif';
      } else if (mimeType.includes('webp')) {
        mediaType = 'image/webp';
      }

      const response = await this.client.messages.create({
        model: this.modelName,
        max_tokens: 2048,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: mediaType,
                  data: imageBase64,
                },
              },
              {
                type: 'text',
                text: prompt,
              },
            ],
          },
        ],
      });

      const firstContent = response.content[0];
      if (firstContent && firstContent.type === 'text') {
        return firstContent.text;
      }
      throw new Error('Anthropic returned a non-text response content block.');
    } catch (error: any) {
      throw new Error(`Anthropic analyzeImage failed: ${error.message || error}`);
    }
  }

  async generateText(prompt: string, systemPrompt?: string): Promise<string> {
    try {
      const response = await this.client.messages.create({
        model: this.modelName,
        max_tokens: 2048,
        ...(systemPrompt ? { system: systemPrompt } : {}),
        messages: [
          {
            role: 'user',
            content: prompt,
          },
        ],
      });

      const firstContent = response.content[0];
      if (firstContent && firstContent.type === 'text') {
        return firstContent.text;
      }
      throw new Error('Anthropic returned a non-text response content block.');
    } catch (error: any) {
      throw new Error(`Anthropic generateText failed: ${error.message || error}`);
    }
  }

  async generateImage(prompt: string): Promise<Buffer> {
    throw new Error('Anthropic does not support image generation.');
  }

  async editImage(_imageBuffer: Buffer, _prompt: string, _size?: string): Promise<Buffer> {
    throw new Error('Anthropic does not support image editing.');
  }
}
