import { AIProvider } from './interfaces';
import { LAYERS_DIR, saveFile } from '../storage/fs';
import * as path from 'path';

/**
 * Triggers the AI generation model to create a missing graphic asset.
 * Saves the output to the local layers folder and returns the absolute file path.
 */
export async function generateMissingAsset(
  provider: AIProvider,
  prompt: string,
  fileName: string,
  onProgress?: (progressMsg: string) => void
): Promise<string> {
  onProgress?.(`Generating missing asset with prompt: "${prompt}"...`);

  try {
    // Invoke the provider's image generation method (DALL-E 3 or Google Imagen 3)
    const imageBuffer = await provider.generateImage(prompt);

    // Save the generated image buffer to our local layers directory
    const savedPath = await saveFile(LAYERS_DIR, fileName, imageBuffer);
    
    onProgress?.(`Successfully generated and saved asset to ${savedPath}`);
    return savedPath;
  } catch (error: any) {
    throw new Error(`AI asset generation failed: ${error.message || error}`);
  }
}
