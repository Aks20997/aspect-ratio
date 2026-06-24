import * as fs from 'fs/promises';
import * as path from 'path';
import Psd from '@webtoon/psd';
import { parsePsdBuffer, ParsedPsd, ParsedLayer } from '../psd/parser';
import { extractVisibleLayers } from '../psd/extractor';
import { getAIProvider } from '../ai/factory';
import { classifyLayers } from '../ai/analyzer';
import { analyzeLayoutStructure } from '../ai/structuralEngine';
import { planLayout, TARGET_RATIOS } from '../engine/planner';
import { generateExpandedBackground } from '../engine/backgrounds';
import { renderComposition } from '../engine/renderer';
import { OUTPUTS_DIR, saveFile } from '../storage/fs';
import { AIProvider, ImageInput } from '../ai/interfaces';
import sharp from 'sharp';

export interface PipelineOptions {
  psdFilePath: string;
  analysisProviderId: string;
  analysisModelId: string;
  generationProviderId: string;
  generationModelId: string;
  targetRatios: string[]; // e.g. ['9x16', '4x5', '16x9']
  headers: { get: (name: string) => string | null };
}

export interface PipelineResultFile {
  ratio: string;
  width: number;
  height: number;
  filename: string;
  url: string;
}

export interface PipelineOutput {
  success: boolean;
  timestamp: string;
  originalDimensions: { width: number; height: number };
  layersCount: number;
  outputs: PipelineResultFile[];
}

/**
 * Executes the entire AI Aspect Ratio Adapter orchestration pipeline.
 *
 * Both the JPEG and PSD paths now mirror the ChatGPT web workflow: the source
 * image is sent as visual context to the Responses API `image_generation` tool
 * (via {@link AIProvider.adaptImage}) so the model edits the real pixels rather
 * than regenerating the design from a truncated text description. The legacy
 * procedural compositor remains as an automatic fallback for the PSD path, and a
 * blurred-contain fallback covers the JPEG path.
 */
export async function runOrchestrationPipeline(
  options: PipelineOptions,
  onProgress: (message: string) => void
): Promise<PipelineOutput> {
  const timestamp = new Date().toISOString();
  onProgress('Initializing pipeline...');

  const lower = options.psdFilePath.toLowerCase();
  const isJpg = lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.png');

  // Resolve the reasoning/vision provider. For the ChatGPT-web flow this single
  // provider both reasons over the image and drives the hosted image tool.
  onProgress('Initializing LLM Provider interfaces...');
  const analysisProvider = getAIProvider(
    options.analysisProviderId,
    options.analysisModelId,
    options.headers
  );

  if (isJpg) {
    return runImageAdaptationFlow(options, analysisProvider, timestamp, onProgress);
  }

  return runPsdAdaptationFlow(options, analysisProvider, timestamp, onProgress);
}

/**
 * Flat-image (JPEG/PNG) flow — the exact scenario of "drop an image + prompt
 * into ChatGPT web". The original image is attached to every adaptation call.
 */
async function runImageAdaptationFlow(
  options: PipelineOptions,
  analysisProvider: AIProvider,
  timestamp: string,
  onProgress: (message: string) => void
): Promise<PipelineOutput> {
  onProgress('Running ChatGPT-web-style image adaptation (reasoning model + gpt-image-2)...');

  // 1. Load original image and read its true dimensions.
  onProgress('Loading source image...');
  const imageBuffer = await fs.readFile(options.psdFilePath);
  const metadata = await sharp(imageBuffer).metadata();
  const origWidth = metadata.width || 1080;
  const origHeight = metadata.height || 1080;

  const mimeType = options.psdFilePath.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
  const sourceImage: ImageInput = { base64: imageBuffer.toString('base64'), mimeType };

  // 2. Load the JPG instruction template (kept in the repo root).
  const promptTemplate = await loadPromptTemplate('jpg prompt.txt',
    `You are an expert graphic designer. A source image is attached. Adapt it to the target aspect ratio [TARGET_RATIO] ([WIDTH]x[HEIGHT]px) without cropping, distorting, or altering any text, logo, or color. Extend the background naturally and reposition elements to fit the new canvas.`,
    onProgress
  );

  // 3. Adapt to all target ratios with the real image in context — in PARALLEL.
  //    Each ratio is an independent model call, so running them concurrently
  //    cuts wall-clock time roughly N-fold versus a sequential loop.
  const validRatios = options.targetRatios.filter((r) => TARGET_RATIOS[r]);
  onProgress(`Adapting ${validRatios.length} aspect ratio(s) in parallel...`);

  const outputs = await Promise.all(
    validRatios.map(async (ratioKey): Promise<PipelineResultFile> => {
      const dim = TARGET_RATIOS[ratioKey]!;
      onProgress(`Adapting to ${dim.name} (${dim.width}x${dim.height})...`);

      const instruction = buildInstruction(promptTemplate, {
        ratioKey,
        width: dim.width,
        height: dim.height,
        origWidth,
        origHeight,
      });
      const size = snapToGptImageSize(dim.width, dim.height, options.generationModelId);

      let outputBuffer = await tryAdaptImage(
        analysisProvider,
        { instruction, images: [sourceImage], size, quality: 'high', imageModel: options.generationModelId },
        onProgress
      );

      if (!outputBuffer) {
        outputBuffer = await blurredContainFallback(imageBuffer, origWidth, origHeight, dim.width, dim.height);
      }

      const finalBuffer = await fitToExact(outputBuffer, dim.width, dim.height);
      const outputFilename = `output_${ratioKey}_${Date.now()}.png`;
      await saveFile(OUTPUTS_DIR, outputFilename, finalBuffer);
      onProgress(`Completed rendering aspect ratio ${ratioKey}.`);

      return {
        ratio: ratioKey,
        width: dim.width,
        height: dim.height,
        filename: outputFilename,
        url: `/api/download?file=${outputFilename}`,
      };
    })
  );

  onProgress('Orchestration pipeline finished successfully.');
  return {
    success: true,
    timestamp,
    originalDimensions: { width: origWidth, height: origHeight },
    layersCount: 0,
    outputs,
  };
}

/**
 * PSD flow — flattens the layered document to a preview, hands the preview plus
 * a compact layer map to the same ChatGPT-web image tool, and falls back to the
 * deterministic procedural compositor if the model call is unavailable/fails.
 */
async function runPsdAdaptationFlow(
  options: PipelineOptions,
  analysisProvider: AIProvider,
  timestamp: string,
  onProgress: (message: string) => void
): Promise<PipelineOutput> {
  // 1. Load and parse the PSD.
  onProgress('Loading PSD file from storage...');
  const psdBuffer = await fs.readFile(options.psdFilePath);

  onProgress('Parsing PSD structure and layout bounds...');
  const parsedPsd = parsePsdBuffer(psdBuffer);
  onProgress(`PSD Parsed: canvas is ${parsedPsd.width}x${parsedPsd.height}.`);

  // 2. Flatten to a preview image so the model can see the actual design.
  onProgress('Flattening PSD to a preview for visual context...');
  let previewImage: ImageInput | null = null;
  try {
    const flat = await flattenPsdToPng(psdBuffer, parsedPsd.width, parsedPsd.height);
    previewImage = { base64: flat.toString('base64'), mimeType: 'image/png' };
  } catch (err: any) {
    onProgress(`PSD flatten failed (${err.message || err}); will use procedural compositor.`);
  }

  const layerJson = buildLayerJson(parsedPsd);
  const promptTemplate = await loadPromptTemplate('psd prompt.txt',
    `You are an expert graphic designer. A flattened preview of a layered design is attached along with its layer data. Adapt it to [TARGET_RATIO] ([NEW_WIDTH]x[NEW_HEIGHT]px) without cropping or distorting any element; preserve all text, logos and colors and re-flow the layout to balance the new canvas.`,
    onProgress
  );

  // Lazily-built procedural fallback context (only paid for if the model fails).
  // Memoize the PROMISE so concurrent ratios share a single build (no races).
  let proceduralPromise: Promise<ProceduralContext> | null = null;
  const getProcedural = (): Promise<ProceduralContext> => {
    if (!proceduralPromise) {
      proceduralPromise = (async () => {
        onProgress('Preparing procedural compositor fallback (extract + classify layers)...');
        const layerPaths = await extractVisibleLayers(psdBuffer);
        if (Object.keys(layerPaths).length === 0) {
          throw new Error('No visible graphic layers found in the PSD to adapt.');
        }
        const classifiedLayers = await classifyLayers(analysisProvider, parsedPsd.layers, layerPaths, onProgress);
        const layoutConstraints = await analyzeLayoutStructure(analysisProvider, parsedPsd, classifiedLayers, onProgress);
        return { layerPaths, layoutConstraints };
      })();
    }
    return proceduralPromise;
  };

  // Process all target ratios in PARALLEL.
  const validRatios = options.targetRatios.filter((r) => TARGET_RATIOS[r]);
  onProgress(`Adapting ${validRatios.length} aspect ratio(s) in parallel...`);

  const outputs = await Promise.all(
    validRatios.map(async (ratioKey): Promise<PipelineResultFile> => {
      const dim = TARGET_RATIOS[ratioKey]!;
      onProgress(`Adapting PSD to ${dim.name} (${dim.width}x${dim.height})...`);

      let saved = false;
      const outputFilename = `output_${ratioKey}_${Date.now()}.png`;

      // Primary: ChatGPT-web-style image edit using the flattened preview.
      if (previewImage) {
        const instruction = buildInstruction(`${promptTemplate}\n\nLAYER DATA (JSON):\n${layerJson}`, {
          ratioKey,
          width: dim.width,
          height: dim.height,
          origWidth: parsedPsd.width,
          origHeight: parsedPsd.height,
        });
        const size = snapToGptImageSize(dim.width, dim.height, options.generationModelId);
        const buffer = await tryAdaptImage(
          analysisProvider,
          { instruction, images: [previewImage], size, quality: 'high', imageModel: options.generationModelId },
          onProgress
        );
        if (buffer) {
          const finalBuffer = await fitToExact(buffer, dim.width, dim.height);
          await saveFile(OUTPUTS_DIR, outputFilename, finalBuffer);
          saved = true;
        }
      }

      // Fallback: deterministic procedural composition.
      if (!saved) {
        onProgress(`Falling back to procedural compositor for ${ratioKey}...`);
        const ctx = await getProcedural();
        const layoutPlan = await planLayout(analysisProvider, parsedPsd, ctx.layoutConstraints, ratioKey, onProgress);
        const bgConstraint = ctx.layoutConstraints.find((c) => c.designRule === 'static-background');
        const bgLayerPath = bgConstraint ? ctx.layerPaths[bgConstraint.id] : undefined;
        const backgroundBuffer = await generateExpandedBackground(dim.width, dim.height, bgLayerPath);
        await renderComposition(dim.width, dim.height, layoutPlan, ctx.layerPaths, outputFilename, backgroundBuffer);
      }

      onProgress(`Completed rendering aspect ratio ${ratioKey}.`);
      return {
        ratio: ratioKey,
        width: dim.width,
        height: dim.height,
        filename: outputFilename,
        url: `/api/download?file=${outputFilename}`,
      };
    })
  );

  onProgress('Orchestration pipeline finished successfully.');
  return {
    success: true,
    timestamp,
    originalDimensions: { width: parsedPsd.width, height: parsedPsd.height },
    layersCount: parsedPsd.layers.length,
    outputs,
  };
}

interface ProceduralContext {
  layerPaths: Record<string, string>;
  layoutConstraints: Awaited<ReturnType<typeof analyzeLayoutStructure>>;
}

/**
 * Calls the provider's ChatGPT-web-style adaptation, returning null (rather than
 * throwing) so callers can route to a fallback.
 */
async function tryAdaptImage(
  provider: AIProvider,
  params: Parameters<NonNullable<AIProvider['adaptImage']>>[0],
  onProgress: (message: string) => void
): Promise<Buffer | null> {
  if (!provider.adaptImage) {
    onProgress('Selected provider has no hosted image tool; using fallback.');
    return null;
  }
  try {
    return await provider.adaptImage(params);
  } catch (err: any) {
    onProgress(`AI image adaptation failed: ${err.message || err}. Using fallback...`);
    return null;
  }
}

/** Reads a prompt template from the repo root, with a sensible inline default. */
async function loadPromptTemplate(
  filename: string,
  fallback: string,
  onProgress: (message: string) => void
): Promise<string> {
  const candidates = [
    path.join(/*turbopackIgnore: true*/ process.cwd(), filename),
    path.join(/*turbopackIgnore: true*/ process.cwd(), '..', filename),
  ];
  for (const p of candidates) {
    try {
      const text = await fs.readFile(p, 'utf-8');
      if (text.trim()) return text;
    } catch {
      // try next candidate
    }
  }
  onProgress(`Could not read "${filename}"; using built-in default instructions.`);
  return fallback;
}

/** Replaces every placeholder the prompt templates use with concrete values. */
function buildInstruction(
  template: string,
  v: { ratioKey: string; width: number; height: number; origWidth: number; origHeight: number }
): string {
  const ratioLabel = v.ratioKey.replace('x', ':');
  return template
    .replace(/\[TARGET_RATIO\]/g, ratioLabel)
    .replace(/\[WIDTH\]/g, String(v.width))
    .replace(/\[HEIGHT\]/g, String(v.height))
    .replace(/\[NEW_WIDTH\]/g, String(v.width))
    .replace(/\[NEW_HEIGHT\]/g, String(v.height))
    .replace(/\[ORIGINAL_WIDTH\]/g, String(v.origWidth))
    .replace(/\[ORIGINAL_HEIGHT\]/g, String(v.origHeight))
    .trim();
}

/**
 * Picks the generation size for a target ratio, per model family:
 *
 * - gpt-image-2 family: arbitrary `WIDTHxHEIGHT` (each edge a multiple of 16,
 *   ratio within 1:3..3:1, longest edge ≤ 2560). This matches the target ratio
 *   almost exactly, so the final {@link fitToExact} crop is only a few pixels.
 * - gpt-image-1 / 1.5 family: only the fixed standard sizes are allowed, so we
 *   choose the one whose aspect ratio is closest to the target. (These models
 *   trade exact framing for higher input fidelity.)
 */
function snapToGptImageSize(width: number, height: number, model: string): string {
  const targetRatio = width / height;

  if (model.startsWith('gpt-image-1')) {
    const standard = [
      { size: '1024x1024', ratio: 1024 / 1024 },
      { size: '1536x1024', ratio: 1536 / 1024 },
      { size: '1024x1536', ratio: 1024 / 1536 },
    ];
    return standard.reduce((best, cur) =>
      Math.abs(cur.ratio - targetRatio) < Math.abs(best.ratio - targetRatio) ? cur : best
    ).size;
  }

  const round16 = (n: number) => Math.max(16, Math.round(n / 16) * 16);

  let w = width;
  let h = height;

  // Clamp aspect ratio to gpt-image-2's supported 1:3..3:1 window.
  if (targetRatio > 3) w = h * 3;
  else if (targetRatio < 1 / 3) h = w * 3;

  // Cap the longest edge.
  const maxEdge = 2560;
  const scale = Math.min(1, maxEdge / Math.max(w, h));
  w *= scale;
  h *= scale;

  return `${round16(w)}x${round16(h)}`;
}

/**
 * Resizes a buffer to exactly the requested dimensions WITHOUT ever stretching.
 * Uses a uniform scale + centered crop ('cover'): every element keeps its
 * original proportions. Because the generation size is chosen to match the
 * target aspect ratio closely, the crop only trims a few pixels of the
 * AI-extended background — never the design content.
 */
async function fitToExact(buffer: Buffer, width: number, height: number): Promise<Buffer> {
  const meta = await sharp(buffer).metadata();
  if (meta.width === width && meta.height === height) {
    return buffer;
  }
  return sharp(buffer).resize(width, height, { fit: 'cover', position: 'centre' }).png().toBuffer();
}

/** Flattens an entire PSD to a PNG buffer using @webtoon/psd's compositor. */
async function flattenPsdToPng(psdBuffer: Buffer, width: number, height: number): Promise<Buffer> {
  const arrayBuffer = psdBuffer.buffer.slice(
    psdBuffer.byteOffset,
    psdBuffer.byteOffset + psdBuffer.byteLength
  ) as ArrayBuffer;
  const psd = Psd.parse(arrayBuffer);
  const rgba = await psd.composite();
  return sharp(Buffer.from(rgba), { raw: { width, height, channels: 4 } }).png().toBuffer();
}

/** Builds a compact JSON layer map to give the model structural context. */
function buildLayerJson(psd: ParsedPsd): string {
  const flat: any[] = [];
  const walk = (node: ParsedLayer) => {
    flat.push({
      id: node.id,
      name: node.name,
      type: node.type,
      visible: node.visible,
      opacity: node.opacity,
      bounds: {
        top: node.top,
        left: node.left,
        bottom: node.top + node.height,
        right: node.left + node.width,
      },
      width: node.width,
      height: node.height,
    });
    node.children?.forEach(walk);
  };
  psd.layers.forEach(walk);
  return JSON.stringify({ canvas: { width: psd.width, height: psd.height }, layers: flat });
}

/**
 * Blurred-contain fallback for the flat-image path: the source is centered over a
 * blurred, cover-cropped version of itself so nothing is lost when the AI call
 * is unavailable.
 */
async function blurredContainFallback(
  imageBuffer: Buffer,
  origWidth: number,
  origHeight: number,
  targetWidth: number,
  targetHeight: number
): Promise<Buffer> {
  try {
    const background = await sharp(imageBuffer)
      .resize(targetWidth, targetHeight, { fit: 'cover', position: 'centre' })
      .blur(40)
      .toBuffer();

    const scale = Math.min((targetWidth * 0.9) / origWidth, (targetHeight * 0.9) / origHeight, 1.0);
    const containedWidth = Math.round(origWidth * scale);
    const containedHeight = Math.round(origHeight * scale);

    const contained = await sharp(imageBuffer)
      .resize(containedWidth, containedHeight, { fit: 'fill' })
      .toBuffer();

    return await sharp(background)
      .composite([{ input: contained, gravity: 'centre' }])
      .png()
      .toBuffer();
  } catch {
    return sharp(imageBuffer)
      .resize(targetWidth, targetHeight, { fit: 'cover', position: 'centre' })
      .png()
      .toBuffer();
  }
}
