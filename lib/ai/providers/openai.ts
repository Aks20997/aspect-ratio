import { AIProvider } from '../interfaces';
import OpenAI from 'openai';

export class OpenAIProvider implements AIProvider {
  private client: OpenAI;
  private modelName: string;

  constructor(apiKey: string, modelName: string, baseUrl?: string) {
    if (!apiKey) {
      throw new Error('OpenAI API key is missing. Enable OpenAI Provider in settings.');
    }
    this.client = new OpenAI({
      apiKey: apiKey,
      ...(baseUrl ? { baseURL: baseUrl } : {}),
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
      throw new Error(`OpenAI analyzeImage failed: ${error.message || error}`);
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
      throw new Error(`OpenAI generateText failed: ${error.message || error}`);
    }
  }

  async generateImage(prompt: string): Promise<Buffer> {
    try {
      const response = await this.client.images.generate({
        model: 'dall-e-3',
        prompt: prompt,
        n: 1,
        size: '1024x1024',
        response_format: 'b64_json',
      });

      const b64Data = response.data?.[0]?.b64_json;
      if (!b64Data) {
        throw new Error('OpenAI DALL-E API did not return b64_json data.');
      }

      return Buffer.from(b64Data, 'base64');
    } catch (error: any) {
      throw new Error(`OpenAI generateImage failed: ${error.message || error}`);
    }
  }
}
