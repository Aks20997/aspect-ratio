import { AIProvider } from './interfaces';
import { ParsedPsd, ParsedLayer } from '../psd/parser';
import { ClassifiedLayerInfo } from './analyzer';
import { getStructuralSystemPrompt, getStructuralUserPrompt } from './prompts/understanding';
import { cleanJsonString } from './prompts/classifier';

export interface LayerConstraint {
  id: string;
  designRule: 'static-background' | 'primary-focus' | 'brand-lockup' | 'content-group' | 'decorative';
  keepAspect: boolean;
  pinCorner: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center' | 'none';
  relativeTo: string | null;
  importance: 'high' | 'medium' | 'low';
}

/**
 * Computes fallback constraints using deterministic heuristics.
 */
export function computeHeuristicConstraints(
  width: number,
  height: number,
  layers: (ParsedLayer & Omit<ClassifiedLayerInfo, 'name'>)[]
): LayerConstraint[] {
  return layers.map((layer) => {
    let designRule: LayerConstraint['designRule'] = 'decorative';
    let keepAspect = true;
    let pinCorner: LayerConstraint['pinCorner'] = 'none';
    let relativeTo: string | null = null;
    let importance: LayerConstraint['importance'] = 'medium';

    const semType = layer.semanticType;
    const role = layer.role;
    const lowerName = layer.name.toLowerCase();

    if (semType === 'background_image' || semType === 'background_color') {
      designRule = 'static-background';
      keepAspect = false;
      pinCorner = 'center';
      importance = 'high';
    } else if (semType === 'logo' || semType === 'brand_name') {
      designRule = 'brand-lockup';
      keepAspect = true;
      importance = 'high';
      
      // Determine corner based on coordinate centroids
      const centerX = layer.left + layer.width / 2;
      const centerY = layer.top + layer.height / 2;
      
      if (centerY < height / 3) {
        if (centerX < width / 3) pinCorner = 'top-left';
        else if (centerX > (width * 2) / 3) pinCorner = 'top-right';
        else pinCorner = 'center';
      } else {
        pinCorner = 'center';
      }
    } else if (semType === 'person' || semType === 'product') {
      designRule = 'primary-focus';
      keepAspect = true;
      pinCorner = 'center';
      importance = 'high';
    } else if (role === 'Text') {
      designRule = 'content-group';
      keepAspect = true;
      pinCorner = 'center';
      importance = 'high';
    } else if (semType === 'button') {
      designRule = 'decorative';
      keepAspect = true;
      pinCorner = 'center';
    } else if (lowerName.includes('shadow') || lowerName.includes('glow') || lowerName.includes('effect')) {
      designRule = 'decorative';
      keepAspect = true;
      importance = 'low';
    }

    return {
      id: layer.id,
      designRule,
      keepAspect,
      pinCorner,
      relativeTo,
      importance,
    };
  });
}

/**
 * Executes hierarchy and constraint analysis on elements.
 */
export async function analyzeLayoutStructure(
  provider: AIProvider,
  psd: ParsedPsd,
  classifiedLayers: ClassifiedLayerInfo[],
  onProgress?: (progressMsg: string) => void
): Promise<LayerConstraint[]> {
  onProgress?.('Analyzing layout structure and design rules...');

  // Flatten parsing nodes and merge them with visual classification tags
  const mergedLayers: (ParsedLayer & Omit<ClassifiedLayerInfo, 'name'>)[] = [];
  
  function flatten(node: ParsedLayer) {
    if (node.type === 'layer') {
      const cls = classifiedLayers.find((c) => c.id === node.id);
      if (cls) {
        mergedLayers.push({
          ...node,
          role: cls.role,
          semanticType: cls.semanticType,
          description: cls.description,
        });
      }
    }
    if (node.children) {
      node.children.forEach(flatten);
    }
  }
  psd.layers.forEach(flatten);

  try {
    const systemPrompt = getStructuralSystemPrompt();
    const userPrompt = getStructuralUserPrompt(psd.width, psd.height, mergedLayers);

    const response = await provider.generateText(userPrompt, systemPrompt);
    const cleaned = cleanJsonString(response);
    const parsed = JSON.parse(cleaned) as LayerConstraint[];
    
    if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].id) {
      // Ensure all layers have a corresponding constraint in the output
      const constraintMap = new Map(parsed.map(c => [c.id, c]));
      return mergedLayers.map(l => {
        const existing = constraintMap.get(l.id);
        if (existing) return existing;
        
        // Fallback for single layer missing from AI response
        return computeHeuristicConstraints(psd.width, psd.height, [l])[0];
      });
    }
  } catch (error: any) {
    const errMsg = `AI layout constraint detection failed. Please check or update your API key in settings. (Details: ${error.message || error})`;
    console.error(`[StructuralEngine] ${errMsg}`);
    throw new Error(errMsg);
  }

  // Fallback to purely heuristics if AI failed or returned invalid schema
  return computeHeuristicConstraints(psd.width, psd.height, mergedLayers);
}
