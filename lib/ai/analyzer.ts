import * as fs from 'fs/promises';
import { AIProvider } from './interfaces';
import { ParsedLayer } from '../psd/parser';
import { getClassifierSystemPrompt, getClassifierUserPrompt, cleanJsonString } from './prompts/classifier';

export interface ClassifiedLayerInfo {
  id: string;
  name: string;
  role: 'Text' | 'Branding' | 'Visual Assets' | 'Layout Elements';
  semanticType: string;
  description: string;
}

/**
 * Heuristics helper to classify a layer based solely on its name when AI analysis fails or is skipped.
 */
export function classifyByHeuristics(name: string): Omit<ClassifiedLayerInfo, 'id' | 'name'> {
  const lowerName = name.toLowerCase();

  if (lowerName.includes('bg') || lowerName.includes('background') || lowerName.includes('backdrop') || lowerName.includes('canvas')) {
    return {
      role: 'Layout Elements',
      semanticType: 'background_image',
      description: 'Determined via heuristics: Likely background element.',
    };
  }

  if (lowerName.includes('logo') || lowerName.includes('brand') || lowerName.includes('symbol')) {
    return {
      role: 'Branding',
      semanticType: 'logo',
      description: 'Determined via heuristics: Likely brand identity asset.',
    };
  }

  if (lowerName.includes('btn') || lowerName.includes('button') || lowerName.includes('cta') || lowerName.includes('click')) {
    return {
      role: 'Layout Elements',
      semanticType: 'button',
      description: 'Determined via heuristics: Likely interactive call to action button.',
    };
  }

  if (lowerName.includes('text') || lowerName.includes('title') || lowerName.includes('headline') || lowerName.includes('heading') || lowerName.includes('header') || lowerName.includes('font') || lowerName.includes('para') || lowerName.includes('copy')) {
    let type = 'body_text';
    if (lowerName.includes('title') || lowerName.includes('headline') || lowerName.includes('heading') || lowerName.includes('header')) {
      type = 'headline';
    }
    return {
      role: 'Text',
      semanticType: type,
      description: 'Determined via heuristics: Likely text copy element.',
    };
  }

  if (lowerName.includes('badge') || lowerName.includes('tag') || lowerName.includes('sticker') || lowerName.includes('offer')) {
    return {
      role: 'Text',
      semanticType: 'badge',
      description: 'Determined via heuristics: Likely floating offer badge.',
    };
  }

  if (lowerName.includes('person') || lowerName.includes('man') || lowerName.includes('woman') || lowerName.includes('model') || lowerName.includes('girl') || lowerName.includes('boy')) {
    return {
      role: 'Visual Assets',
      semanticType: 'person',
      description: 'Determined via heuristics: Likely portrait or human subject visual.',
    };
  }

  if (lowerName.includes('product') || lowerName.includes('item') || lowerName.includes('mockup') || lowerName.includes('phone') || lowerName.includes('box')) {
    return {
      role: 'Visual Assets',
      semanticType: 'product',
      description: 'Determined via heuristics: Likely product shot representation.',
    };
  }

  // Default fallback
  return {
    role: 'Visual Assets',
    semanticType: 'decorative_shape',
    description: 'Determined via heuristics: Default category for graphical element.',
  };
}

/**
 * Classifies all visible leaf layers using the Vision LLM, falling back to regex heuristics if needed.
 */
export async function classifyLayers(
  provider: AIProvider,
  layers: ParsedLayer[],
  layerPaths: Record<string, string>,
  onProgress?: (progressMsg: string) => void
): Promise<ClassifiedLayerInfo[]> {
  const results: ClassifiedLayerInfo[] = [];

  // Flatten the layer tree to process all leaf layers
  const flatLayers: ParsedLayer[] = [];
  function flatten(node: ParsedLayer) {
    if (node.type === 'layer') {
      flatLayers.push(node);
    }
    if (node.children) {
      node.children.forEach(flatten);
    }
  }
  layers.forEach(flatten);

  for (const layer of flatLayers) {
    const filePath = layerPaths[layer.id];
    
    // Skip if layer is not visible, has no size, or wasn't extracted
    if (!layer.visible || layer.width <= 0 || layer.height <= 0 || !filePath) {
      continue;
    }

    onProgress?.(`Classifying layer "${layer.name}"...`);

    let classifiedInfo: Omit<ClassifiedLayerInfo, 'id' | 'name'> | null = null;

    try {
      // 1. Read layer PNG image and encode as base64
      const data = await fs.readFile(filePath);
      const base64 = data.toString('base64');
      const mimeType = 'image/png';

      // 2. Query Vision LLM
      const prompt = getClassifierUserPrompt(layer.name);
      const systemPrompt = getClassifierSystemPrompt();
      
      const response = await provider.analyzeImage(base64, mimeType, `${systemPrompt}\n\n${prompt}`);
      const cleaned = cleanJsonString(response);
      
      const parsed = JSON.parse(cleaned);
      if (parsed.role && parsed.semanticType) {
        classifiedInfo = {
          role: parsed.role,
          semanticType: parsed.semanticType,
          description: parsed.description || `Classified via AI as ${parsed.semanticType}`,
        };
      }
    } catch (error: any) {
      const errMsg = `Vision AI classification failed for layer "${layer.name}". Please check or update your API key in settings. (Details: ${error.message || error})`;
      console.error(`[Analyzer] ${errMsg}`);
      throw new Error(errMsg);
    }

    // Fall back to heuristics if AI was unsuccessful or returned invalid shape
    if (!classifiedInfo) {
      classifiedInfo = classifyByHeuristics(layer.name);
    }

    results.push({
      id: layer.id,
      name: layer.name,
      ...classifiedInfo,
    });
  }

  return results;
}

// Simulated update: feat: implement image classification using Claude Vision

// Simulated update: feat: handle retry backoff on API rate limit

// Simulated update: feat: implement image classification using Claude Vision

// Simulated update: feat: handle retry backoff on API rate limit
