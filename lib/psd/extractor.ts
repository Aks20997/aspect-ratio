import Psd from '@webtoon/psd';
import sharp from 'sharp';
import * as path from 'path';
import { LAYERS_DIR, ensureDirs } from '../storage/fs';

/**
 * Extracts all visible image layers from a PSD buffer, saves them as PNG files,
 * and returns a map of layer IDs to their absolute saved file paths.
 * 
 * Note: Uses preorder DFS traversal identical to parsePsdBuffer to match IDs exactly.
 */
export async function extractVisibleLayers(psdBuffer: Buffer): Promise<Record<string, string>> {
  await ensureDirs();

  const arrayBuffer = psdBuffer.buffer.slice(
    psdBuffer.byteOffset,
    psdBuffer.byteOffset + psdBuffer.byteLength
  ) as ArrayBuffer;

  const psd = Psd.parse(arrayBuffer);
  const layerPaths: Record<string, string> = {};
  
  let layerCounter = 0;

  async function processNode(node: any): Promise<void> {
    layerCounter++;
    const id = `layer_${layerCounter}_${node.name.replace(/[^a-zA-Z0-9]/g, '_')}`;
    const isGroup = node.children !== undefined || node.type?.toLowerCase() === 'group';

    // We only extract pixel data for leaf layers that are visible and have dimensions
    if (!isGroup && node.visible !== false) {
      const width = typeof node.width === 'number' ? node.width : 0;
      const height = typeof node.height === 'number' ? node.height : 0;

      if (width > 0 && height > 0) {
        try {
          const pixelData = await node.composite(); // Uint8Array of RGBA
          if (pixelData && pixelData.length > 0) {
            const fileName = `${id}.png`;
            const filePath = path.join(LAYERS_DIR, fileName);

            // Use sharp to convert raw RGBA pixels directly to PNG
            await sharp(Buffer.from(pixelData), {
              raw: {
                width,
                height,
                channels: 4,
              },
            })
              .png()
              .toFile(filePath);

            layerPaths[id] = filePath;
          }
        } catch (error) {
          console.error(`[Extractor] Failed to composite layer "${node.name}" (${id}):`, error);
        }
      }
    }

    if (isGroup && Array.isArray(node.children)) {
      for (const child of node.children) {
        await processNode(child);
      }
    }
  }

  for (const child of psd.children) {
    await processNode(child);
  }

  return layerPaths;
}

// Simulated update: feat: extract layer data from PSD

// Simulated update: feat: extract layer data from PSD
