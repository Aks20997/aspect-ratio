import sharp from 'sharp';
import * as path from 'path';
import { OUTPUTS_DIR, ensureDirs } from '../storage/fs';
import { PlannedElement } from './planner';

export interface RenderResult {
  outputPath: string;
  width: number;
  height: number;
}

/**
 * Resizes a layer image to target dimensions.
 */
async function resizeLayer(
  filePath: string,
  targetWidth: number,
  targetHeight: number
): Promise<Buffer> {
  // Use fit: 'fill' since target dimensions were pre-calculated to preserve aspect ratios
  return await sharp(filePath)
    .resize(targetWidth, targetHeight, { fit: 'fill' })
    .toBuffer();
}

/**
 * Composites the planned elements into a single output image of the target dimensions.
 * Optionally pre-pends a generated background buffer (e.g. from blur/gradient extension) at the bottom.
 */
export async function renderComposition(
  targetWidth: number,
  targetHeight: number,
  plan: PlannedElement[],
  layerPaths: Record<string, string>,
  outputFilename: string,
  backgroundBuffer?: Buffer
): Promise<RenderResult> {
  await ensureDirs();
  const outputPath = path.join(OUTPUTS_DIR, outputFilename);

  const compositeInputs: sharp.OverlayOptions[] = [];

  // 1. If an expanded background buffer is provided, insert it as the bottom-most layer.
  if (backgroundBuffer) {
    compositeInputs.push({
      input: backgroundBuffer,
      left: 0,
      top: 0,
    });
  }

  // 2. Process all planned layers in the layout plan in reverse order.
  // PSD layer list is ordered top-to-bottom. We reverse it so that bottom layers are drawn first
  // and top elements (text/logos) are drawn last (on top of everything).
  const reversedPlan = [...plan].reverse();
  for (const item of reversedPlan) {
    const filePath = layerPaths[item.id];
    if (!filePath) {
      console.warn(`[Renderer] Missing extracted file path for layer: ${item.id}. Skipping.`);
      continue;
    }

    if (item.targetWidth <= 0 || item.targetHeight <= 0) {
      continue;
    }

    try {
      // Defensive check: if the planned layer is larger than the canvas or has negative coordinates
      // (which is common for background cover scaling), we scale and crop it to fit the canvas exactly.
      if (item.targetWidth > targetWidth || item.targetHeight > targetHeight || item.targetX < 0 || item.targetY < 0) {
        const coverBuffer = await sharp(filePath)
          .resize(targetWidth, targetHeight, {
            fit: 'cover',
            position: 'centre',
          })
          .toBuffer();

        compositeInputs.push({
          input: coverBuffer,
          left: 0,
          top: 0,
        });
      } else {
        const resizedBuffer = await resizeLayer(filePath, item.targetWidth, item.targetHeight);
        compositeInputs.push({
          input: resizedBuffer,
          left: item.targetX,
          top: item.targetY,
        });
      }
    } catch (error) {
      console.error(`[Renderer] Failed to resize/load layer ${item.id}:`, error);
    }
  }

  // 3. Create a blank transparent canvas and composite all layers onto it.
  await sharp({
    create: {
      width: targetWidth,
      height: targetHeight,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 }, // Transparent base canvas
    },
  })
    .composite(compositeInputs)
    .png()
    .toFile(outputPath);

  return {
    outputPath,
    width: targetWidth,
    height: targetHeight,
  };
}
