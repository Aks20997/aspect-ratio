import * as fs from 'fs/promises';
import * as path from 'path';
import { parsePsdBuffer } from '../psd/parser';
import { extractVisibleLayers } from '../psd/extractor';
import { getAIProvider } from '../ai/factory';
import { classifyLayers } from '../ai/analyzer';
import { analyzeLayoutStructure } from '../ai/structuralEngine';
import { planLayout, TARGET_RATIOS } from '../engine/planner';
import { generateExpandedBackground } from '../engine/backgrounds';
import { renderComposition } from '../engine/renderer';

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
 * Executes the entire AI PSD Aspect Ratio Adapter orchestration pipeline.
 */
export async function runOrchestrationPipeline(
  options: PipelineOptions,
  onProgress: (message: string) => void
): Promise<PipelineOutput> {
  const timestamp = new Date().toISOString();
  onProgress('Initializing pipeline...');

  // 1. Load the PSD file buffer
  onProgress('Loading PSD file from storage...');
  const psdBuffer = await fs.readFile(options.psdFilePath);

  // 2. Parse PSD metadata
  onProgress('Parsing PSD structure and layout bounds...');
  const parsedPsd = parsePsdBuffer(psdBuffer);
  onProgress(`PSD Parsed: canvas is ${parsedPsd.width}x${parsedPsd.height} with root layers.`);

  // 3. Extract layers as isolated transparent PNGs
  onProgress('Extracting visible graphic layers as transparent PNGs...');
  const layerPaths = await extractVisibleLayers(psdBuffer);
  const extractedIds = Object.keys(layerPaths);
  onProgress(`Extracted ${extractedIds.length} visible layers successfully.`);

  if (extractedIds.length === 0) {
    throw new Error('No visible graphic layers found in the PSD to adapt.');
  }

  // 4. Resolve AI Providers from credentials headers
  onProgress('Initializing LLM Provider interfaces...');
  const analysisProvider = getAIProvider(
    options.analysisProviderId,
    options.analysisModelId,
    options.headers
  );
  
  let generationProvider = null;
  try {
    generationProvider = getAIProvider(
      options.generationProviderId,
      options.generationModelId,
      options.headers
    );
  } catch (error: any) {
    console.warn(`[Orchestrator] Generation provider initialization failed: ${error.message || error}. Falling back to procedural graphics.`);
  }

  // 5. Classify visual roles of layers (Vision LLM + Heuristics fallback)
  onProgress('Classifying layer visual categories and roles...');
  const classifiedLayers = await classifyLayers(
    analysisProvider,
    parsedPsd.layers,
    layerPaths,
    onProgress
  );

  // 6. Deduce structural constraints (Text LLM + Heuristics fallback)
  onProgress('Analyzing spatial layout rules and anchoring points...');
  const layoutConstraints = await analyzeLayoutStructure(
    analysisProvider,
    parsedPsd,
    classifiedLayers,
    onProgress
  );

  // 7. Process each target aspect ratio
  const outputs: PipelineResultFile[] = [];

  for (const ratioKey of options.targetRatios) {
    const dim = TARGET_RATIOS[ratioKey];
    if (!dim) continue;

    onProgress(`Processing layout planning for ${dim.name} (${dim.width}x${dim.height})...`);

    // A. Generate Layout Plan
    const layoutPlan = await planLayout(
      analysisProvider,
      parsedPsd,
      layoutConstraints,
      ratioKey,
      onProgress
    );

    // B. Identify original background layer to sample from
    const bgConstraint = layoutConstraints.find((c) => c.designRule === 'static-background');
    const bgLayerPath = bgConstraint ? layerPaths[bgConstraint.id] : undefined;

    // C. Procedurally generate expanded background
    onProgress(`Expanding backgrounds for ${ratioKey}...`);
    const backgroundBuffer = await generateExpandedBackground(
      dim.width,
      dim.height,
      bgLayerPath
    );

    // D. Composite final layout canvas
    onProgress(`Compositing layers for ${ratioKey}...`);
    const outputFilename = `output_${ratioKey}_${Date.now()}.png`;
    const renderResult = await renderComposition(
      dim.width,
      dim.height,
      layoutPlan,
      layerPaths,
      outputFilename,
      backgroundBuffer
    );

    outputs.push({
      ratio: ratioKey,
      width: dim.width,
      height: dim.height,
      filename: outputFilename,
      url: `/api/download?file=${outputFilename}`,
    });

    onProgress(`Completed rendering aspect ratio ${ratioKey}.`);
  }

  onProgress('Orchestration pipeline finished successfully.');
  
  return {
    success: true,
    timestamp,
    originalDimensions: {
      width: parsedPsd.width,
      height: parsedPsd.height,
    },
    layersCount: extractedIds.length,
    outputs,
  };
}
