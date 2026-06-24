import { AIProvider } from '../interfaces';
import { GoogleGenerativeAI } from '@google/generative-ai';

export class GoogleProvider implements AIProvider {
  private genAI: GoogleGenerativeAI;
  private modelName: string;
  private apiKey: string;

  constructor(apiKey: string, modelName: string) {
    if (!apiKey) {
      throw new Error('Google API key is missing. Enable Google Provider in settings.');
    }
    this.apiKey = apiKey;
    this.genAI = new GoogleGenerativeAI(apiKey);
    this.modelName = modelName;
  }

  async analyzeImage(imageBase64: string, mimeType: string, prompt: string): Promise<string> {
    try {
      const model = this.genAI.getGenerativeModel({ model: this.modelName });
      const result = await model.generateContent([
        prompt,
        {
          inlineData: {
            data: imageBase64,
            mimeType: mimeType,
          },
        },
      ]);
      return result.response.text();
    } catch (error: any) {
      throw new Error(`Gemini analyzeImage failed: ${error.message || error}`);
    }
  }

  async generateText(prompt: string, systemPrompt?: string): Promise<string> {
    try {
      const model = this.genAI.getGenerativeModel({
        model: this.modelName,
        ...(systemPrompt ? { systemInstruction: systemPrompt } : {}),
      });
      const result = await model.generateContent(prompt);
      return result.response.text();
    } catch (error: any) {
      throw new Error(`Gemini generateText failed: ${error.message || error}`);
    }
  }

  async generateImage(prompt: string): Promise<Buffer> {
    try {
      // Call Google AI Studio Imagen REST API directly via fetch
      const url = `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:generateImages?key=${this.apiKey}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt,
          numberOfImages: 1,
          outputMimeType: 'image/png',
          aspectRatio: '1:1',
        }),
      });

      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`Google Imagen 3 API failed: ${res.status} ${res.statusText} - ${errorText}`);
      }

      const json = await res.json();
      const imageBytes = json.generatedImages?.[0]?.image?.imageBytes;
      if (!imageBytes) {
        throw new Error('Google Imagen 3 API returned no image bytes in response.');
      }

      return Buffer.from(imageBytes, 'base64');
    } catch (error: any) {
      throw new Error(`Gemini generateImage failed: ${error.message || error}`);
    }
  }

  async editImage(_imageBuffer: Buffer, _prompt: string, _size?: string): Promise<Buffer> {
    throw new Error('Google provider does not support image editing.');
  }
}
