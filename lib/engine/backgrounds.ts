import sharp from 'sharp';

/**
 * Creates a procedurally generated background of target dimensions.
 * - If a background layer image path is provided, it resizes it to cover the canvas and applies a heavy blur.
 * - If no background image is available, it constructs a sleek dark gradient SVG and renders it.
 */
export async function generateExpandedBackground(
  targetWidth: number,
  targetHeight: number,
  bgLayerPath?: string
): Promise<Buffer> {
  // Case A: A background layer exists. Resize and blur it heavily.
  if (bgLayerPath) {
    try {
      return await sharp(bgLayerPath)
        .resize(targetWidth, targetHeight, {
          fit: 'cover',
          position: 'centre',
        })
        .blur(50) // Heavy Gaussian blur to create a smooth, theme-matched backdrop
        .png()
        .toBuffer();
    } catch (error) {
      console.warn(`[Backgrounds] Failed to generate blurred background from asset: ${error}. Falling back to gradient.`);
    }
  }

  // Case B: No background layer. Generate a high-resolution premium dark gradient SVG.
  const gradientSvg = `
    <svg width="${targetWidth}" height="${targetHeight}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bg-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style="stop-color:#0f172a;stop-opacity:1" />
          <stop offset="50%" style="stop-color:#1e1b4b;stop-opacity:1" />
          <stop offset="100%" style="stop-color:#311042;stop-opacity:1" />
        </linearGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#bg-grad)" />
    </svg>
  `;

  return await sharp(Buffer.from(gradientSvg.trim()))
    .png()
    .toBuffer();
}
