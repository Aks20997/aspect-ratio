import { AIProvider, AdaptImageParams } from '../interfaces';
import OpenAI from 'openai';

export class OpenAIProvider implements AIProvider {
  private client: OpenAI;
  private modelName: string;
  private apiKey: string;
  private baseUrl?: string;

  constructor(apiKey: string, modelName: string, baseUrl?: string) {
    if (!apiKey) {
      throw new Error('OpenAI API key is missing. Enable OpenAI Provider in settings.');
    }
    this.client = new OpenAI({
      apiKey: apiKey,
      ...(baseUrl ? { baseURL: baseUrl } : {}),
    });
    this.modelName = modelName;
    this.apiKey = apiKey;
    this.baseUrl = baseUrl;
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

      logSanitizedResponse('AnalyzeImage response', response);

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

      logSanitizedResponse('GenerateText response', response);

      return response.choices[0]?.message?.content || '';
    } catch (error: any) {
      throw new Error(`OpenAI generateText failed: ${error.message || error}`);
    }
  }

  async generateImage(prompt: string, size?: string): Promise<Buffer> {
    try {
      // 1. Try generating with b64_json format first
      const response = await this.client.images.generate({
        model: this.modelName || 'gpt-image-2',
        prompt: prompt,
        n: 1,
        size: (size as any) || '1024x1024',
        response_format: 'b64_json',
      });

      logSanitizedResponse('GenerateImage SDK response', response);

      const image = response.data?.[0];
      if (image?.b64_json) {
        return Buffer.from(image.b64_json, 'base64');
      }
      if (image?.url) {
        const fetchRes = await fetch(image.url);
        if (!fetchRes.ok) {
          throw new Error(`Failed to fetch generated image from URL: ${fetchRes.status} ${fetchRes.statusText}`);
        }
        const arrayBuffer = await fetchRes.arrayBuffer();
        return Buffer.from(arrayBuffer);
      }
    } catch (error: any) {
      console.warn(`[OpenAI Provider] GPT Image b64_json generation failed: ${error.message || error}. Retrying without response_format parameter...`);
    }

    try {
      // 2. Retry with a raw fetch request without response_format at all
      // This avoids the SDK automatically appending response_format: 'url' (which causes 400 on custom proxies/endpoints)
      const baseUrl = this.baseUrl || 'https://api.openai.com/v1';
      const url = `${baseUrl.replace(/\/$/, '')}/images/generations`;

      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.modelName || 'gpt-image-2',
          prompt: prompt,
          n: 1,
          size: size || '1024x1024',
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Direct image generation fetch failed: ${res.status} ${res.statusText} - ${errText}`);
      }

      const json = await res.json();
      logSanitizedResponse('GenerateImage direct fetch response', json);
      
      const image = json.data?.[0];
      if (image?.b64_json) {
        return Buffer.from(image.b64_json, 'base64');
      }
      if (image?.url) {
        const fetchRes = await fetch(image.url);
        if (!fetchRes.ok) {
          throw new Error(`Failed to fetch generated image from URL: ${fetchRes.status} ${fetchRes.statusText}`);
        }
        const arrayBuffer = await fetchRes.arrayBuffer();
        return Buffer.from(arrayBuffer);
      }

      throw new Error('Image generation response returned neither b64_json nor url.');
    } catch (error: any) {
      throw new Error(`OpenAI generateImage failed: ${error.message || error}`);
    }
  }

  async editImage(imageBuffer: Buffer, prompt: string, size?: string): Promise<Buffer> {
    try {
      // Convert buffer to a Uint8Array for File constructor compatibility
      const imageFile = new File([new Uint8Array(imageBuffer)], 'source.png', { type: 'image/png' });

      const response = await this.client.images.edit({
        model: this.modelName || 'gpt-image-2',
        image: imageFile,
        prompt: prompt,
        size: (size as any) || '1024x1024',
      });

      logSanitizedResponse('EditImage SDK response', response);

      const image = response.data?.[0];
      if (image?.b64_json) {
        return Buffer.from(image.b64_json, 'base64');
      }
      if (image?.url) {
        const fetchRes = await fetch(image.url);
        if (!fetchRes.ok) {
          throw new Error(`Failed to fetch edited image from URL: ${fetchRes.status} ${fetchRes.statusText}`);
        }
        const arrayBuffer = await fetchRes.arrayBuffer();
        return Buffer.from(arrayBuffer);
      }

      throw new Error('Edit image response returned neither b64_json nor url.');
    } catch (error: any) {
      console.warn(`[OpenAI Provider] SDK editImage failed: ${error.message || error}. Trying raw fetch...`);
    }

    // Fallback: raw fetch to images/edits endpoint
    try {
      const baseUrl = this.baseUrl || 'https://api.openai.com/v1';
      const url = `${baseUrl.replace(/\/$/, '')}/images/edits`;

      const formData = new FormData();
      formData.append('model', this.modelName || 'gpt-image-2');
      formData.append('prompt', prompt);
      formData.append('image', new Blob([new Uint8Array(imageBuffer)], { type: 'image/png' }), 'source.png');
      if (size) formData.append('size', size);

      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: formData,
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Direct image edit fetch failed: ${res.status} ${res.statusText} - ${errText}`);
      }

      const json = await res.json();
      logSanitizedResponse('EditImage direct fetch response', json);

      const image = json.data?.[0];
      if (image?.b64_json) {
        return Buffer.from(image.b64_json, 'base64');
      }
      if (image?.url) {
        const fetchRes = await fetch(image.url);
        if (!fetchRes.ok) {
          throw new Error(`Failed to fetch edited image from URL: ${fetchRes.status} ${fetchRes.statusText}`);
        }
        const arrayBuffer = await fetchRes.arrayBuffer();
        return Buffer.from(arrayBuffer);
      }

      throw new Error('Edit image response returned neither b64_json nor url.');
    } catch (error: any) {
      throw new Error(`OpenAI editImage failed: ${error.message || error}`);
    }
  }

  /**
   * Replicates the ChatGPT web workflow: a single Responses API call where the
   * reasoning model (e.g. gpt-5) receives the source image(s) plus the
   * instruction, then invokes the hosted `image_generation` tool. Because the
   * source image is in context, the tool edits the actual pixels rather than
   * generating a brand-new image from text — preserving real text, logos and
   * colors while re-flowing the layout to the new aspect ratio.
   */
  async adaptImage({ instruction, images, size, quality, imageModel }: AdaptImageParams): Promise<Buffer> {
    // The reasoning model orchestrates; if this provider was constructed with an
    // image-only model, fall back to gpt-5 for the reasoning turn.
    const reasoningModel =
      this.modelName && !this.modelName.startsWith('gpt-image') ? this.modelName : 'gpt-5';
    const toolImageModel = imageModel || 'gpt-image-2';

    const content: any[] = [
      { type: 'input_text', text: instruction },
      ...images.map((img) => ({
        type: 'input_image',
        detail: 'high',
        image_url: `data:${img.mimeType};base64,${img.base64}`,
      })),
    ];

    const imageTool: any = {
      type: 'image_generation',
      model: toolImageModel,
      size: size || 'auto',
      quality: quality || 'high',
    };
    // `input_fidelity` (max source fidelity) is only honored by the gpt-image-1
    // family; gpt-image-2 rejects it. Set it only where supported.
    if (toolImageModel.startsWith('gpt-image-1')) {
      imageTool.input_fidelity = 'high';
    }

    try {
      const response = await this.client.responses.create({
        model: reasoningModel,
        input: [{ role: 'user', content }],
        tools: [imageTool],
        // Force the tool so we always get an image back (the model still reasons
        // over the attached image to drive the edit, exactly like the web app).
        tool_choice: { type: 'image_generation' },
      } as any);

      logSanitizedResponse('AdaptImage responses output', { output: (response as any).output });

      const b64 = extractImageGenerationResult(response);
      if (b64) {
        return Buffer.from(b64, 'base64');
      }
      throw new Error('Responses output contained no completed image_generation_call result.');
    } catch (error: any) {
      throw new Error(`OpenAI adaptImage failed: ${error.message || error}`);
    }
  }
}

/**
 * Pulls the base64 image out of a Responses API result's image_generation_call
 * output item.
 */
function extractImageGenerationResult(response: any): string | null {
  const output = response?.output;
  if (!Array.isArray(output)) return null;
  for (const item of output) {
    if (item?.type === 'image_generation_call' && typeof item.result === 'string' && item.result) {
      return item.result;
    }
  }
  return null;
}

function logSanitizedResponse(label: string, response: any) {
  try {
    const copy = JSON.parse(JSON.stringify(response));
    if (copy.data && Array.isArray(copy.data)) {
      copy.data.forEach((item: any) => {
        if (item.b64_json && typeof item.b64_json === 'string') {
          item.b64_json = `${item.b64_json.substring(0, 100)}... [truncated ${item.b64_json.length} characters]`;
        }
      });
    }
    if (copy.choices && Array.isArray(copy.choices)) {
      copy.choices.forEach((choice: any) => {
        if (choice.message?.content && typeof choice.message.content === 'string') {
          const len = choice.message.content.length;
          if (len > 2000 && /^[A-Za-z0-9+/=\s\n`]+$/.test(choice.message.content.replace(/```[a-zA-Z]*\n?/g, '').replace(/\n?```$/g, '').trim())) {
            choice.message.content = `${choice.message.content.substring(0, 200)}... [truncated ${len} characters base64]`;
          }
        }
      });
    }
    console.log(`${label}:`, JSON.stringify(copy, null, 2));
  } catch (err) {
    console.log(`${label} (fallback):`, JSON.stringify(response, null, 2));
  }
}
