import { describe, it, expect, vi } from 'vitest';
import * as fs from 'fs/promises';
import * as path from 'path';
import { parsePsdBuffer } from '../lib/psd/parser';
import { extractVisibleLayers } from '../lib/psd/extractor';
import { computeHeuristicConstraints } from '../lib/ai/structuralEngine';
import { solveLayoutHeuristics } from '../lib/engine/planner';
import { generateExpandedBackground } from '../lib/engine/backgrounds';
import { renderComposition } from '../lib/engine/renderer';
import { runOrchestrationPipeline } from '../lib/pipeline/orchestrator';

vi.mock('../lib/ai/factory', () => {
  return {
    getAIProvider: () => ({
      analyzeImage: async () => 'Mocked prompt expansion description',
      generateText: async () => 'ping',
      generateImage: async () => Buffer.from('mock image buffer content'),
    }),
  };
});

describe('AI PSD Aspect Ratio Adapter - End-to-End Pipeline E2E Test', () => {
  const fixturePath = path.resolve(__dirname, 'fixtures/sample.psd');

  it('should successfully run the entire pipeline from PSD parsing to composite render using heuristics', async () => {
    // 1. Verify fixture PSD file exists
    const fileStat = await fs.stat(fixturePath);
    expect(fileStat.size).toBeGreaterThan(0);

    // 2. Read file buffer
    const psdBuffer = await fs.readFile(fixturePath);
    expect(psdBuffer).toBeDefined();

    // 3. Test PSD parsing engine
    const parsedPsd = parsePsdBuffer(psdBuffer);
    expect(parsedPsd.width).toBeGreaterThan(0);
    expect(parsedPsd.height).toBeGreaterThan(0);
    expect(parsedPsd.layers.length).toBeGreaterThan(0);

    // 4. Test layer extraction to transparent PNG files
    const layerPaths = await extractVisibleLayers(psdBuffer);
    const extractedIds = Object.keys(layerPaths);
    expect(extractedIds.length).toBeGreaterThan(0);

    // 5. Flatten layers to verify layout constraints compilation
    const flatLayers: any[] = [];
    function flatten(node: any) {
      if (node.type === 'layer') {
        flatLayers.push(node);
      }
      if (node.children) {
        node.children.forEach(flatten);
      }
    }
    parsedPsd.layers.forEach(flatten);

    // Form mock classified layers mapping
    const mockClassified = flatLayers.map((l) => ({
      ...l,
      role: 'Visual Assets' as const,
      semanticType: 'decorative_shape',
      description: 'Mocked visual shape element.',
    }));

    // 6. Test structural constraint heuristics engine
    const constraints = computeHeuristicConstraints(
      parsedPsd.width,
      parsedPsd.height,
      mockClassified
    );
    expect(constraints.length).toBe(flatLayers.length);

    // 7. Test layout planner positioning math for 9:16 target canvas
    const targetW = 1080;
    const targetH = 1920;
    const layoutPlan = solveLayoutHeuristics(
      parsedPsd.width,
      parsedPsd.height,
      targetW,
      targetH,
      parsedPsd.layers,
      constraints
    );
    expect(layoutPlan.length).toBe(flatLayers.length);

    // Assert that target coordinate objects are bounded correctly
    layoutPlan.forEach((item) => {
      expect(item.targetWidth).toBeGreaterThanOrEqual(0);
      expect(item.targetHeight).toBeGreaterThanOrEqual(0);
      expect(item.targetX).toBeLessThanOrEqual(targetW);
      expect(item.targetY).toBeLessThanOrEqual(targetH);
    });

    // 8. Test procedural background generator
    const bgConstraint = constraints.find((c) => c.designRule === 'static-background');
    const bgLayerPath = bgConstraint ? layerPaths[bgConstraint.id] : undefined;
    const backgroundBuffer = await generateExpandedBackground(targetW, targetH, bgLayerPath);
    expect(backgroundBuffer.length).toBeGreaterThan(0);

    // 9. Test final layout composites renderer
    const outputFilename = `e2e_test_render_9x16.png`;
    const renderResult = await renderComposition(
      targetW,
      targetH,
      layoutPlan,
      layerPaths,
      outputFilename,
      backgroundBuffer
    );

    expect(renderResult.width).toBe(targetW);
    expect(renderResult.height).toBe(targetH);
    expect(renderResult.outputPath).toContain(outputFilename);

    // 10. Assert compiled file exists on disk
    const checkFileExists = await fs
      .stat(renderResult.outputPath)
      .then(() => true)
      .catch(() => false);
    expect(checkFileExists).toBe(true);

    // Clean up test file output
    await fs.unlink(renderResult.outputPath).catch(() => {});
  });

  it('should successfully run the orchestration pipeline with a JPG file using the AI GPT-5 -> GPT Image 2 flow', async () => {
    const jpgFixturePath = path.resolve(__dirname, 'fixtures/1.jpg');
    const fileStat = await fs.stat(jpgFixturePath);
    expect(fileStat.size).toBeGreaterThan(0);

    const options = {
      psdFilePath: jpgFixturePath,
      analysisProviderId: 'openai',
      analysisModelId: 'gpt-5',
      generationProviderId: 'openai',
      generationModelId: 'gpt-image-2',
      targetRatios: ['9x16', '16x9'],
      headers: { get: () => '' },
    };

    const logs: string[] = [];
    const result = await runOrchestrationPipeline(options, (msg) => {
      logs.push(msg);
    });

    expect(result.success).toBe(true);
    expect(result.outputs.length).toBe(2);
    expect(result.originalDimensions.width).toBeGreaterThan(0);
    expect(result.originalDimensions.height).toBeGreaterThan(0);

    // Verify files were generated on disk and clean up
    for (const output of result.outputs) {
      const outputPath = path.join(process.cwd(), 'tmp', 'outputs', output.filename);
      const fileExists = await fs.stat(outputPath).then(() => true).catch(() => false);
      expect(fileExists).toBe(true);
      await fs.unlink(outputPath).catch(() => {});
    }
  });
});
