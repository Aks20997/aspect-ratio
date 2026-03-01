import { AIProvider } from '../ai/interfaces';
import { ParsedPsd, ParsedLayer } from '../psd/parser';
import { LayerConstraint } from '../ai/structuralEngine';
import { getLayoutSystemPrompt, getLayoutUserPrompt, cleanJsonString } from '../ai/prompts/layout';

export interface PlannedElement {
  id: string;
  targetX: number;
  targetY: number;
  targetWidth: number;
  targetHeight: number;
}

export interface AspectRatioDimension {
  name: string;
  width: number;
  height: number;
}

export const TARGET_RATIOS: Record<string, AspectRatioDimension> = {
  '9x16': { name: '9:16 Story/Reel', width: 1080, height: 1920 },
  '4x5': { name: '4:5 Social Post', width: 1080, height: 1350 },
  '16x9': { name: '16:9 Landscape', width: 1920, height: 1080 },
};

/**
 * Solves the layout math deterministically using smart design heuristics.
 * This ensures high-quality layouts even if AI keys are omitted or rate-limited.
 */
export function solveLayoutHeuristics(
  origW: number,
  origH: number,
  targetW: number,
  targetH: number,
  layers: ParsedLayer[],
  constraints: LayerConstraint[]
): PlannedElement[] {
  const isPortrait = targetH > targetW;
  const paddingX = Math.round(targetW * 0.06);
  const paddingY = Math.round(targetH * 0.06);

  // Extract layers matching design rules
  const backgroundLayers: ParsedLayer[] = [];
  const primaryLayers: ParsedLayer[] = [];
  const brandLayers: ParsedLayer[] = [];
  const textLayers: ParsedLayer[] = [];
  const decorativeLayers: ParsedLayer[] = [];

  // Flatten parsing tree to easily position each layer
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

  flatLayers.forEach((layer) => {
    const constraint = constraints.find((c) => c.id === layer.id);
    const rule = constraint?.designRule || 'decorative';

    if (rule === 'static-background') {
      backgroundLayers.push(layer);
    } else if (rule === 'primary-focus') {
      primaryLayers.push(layer);
    } else if (rule === 'brand-lockup') {
      brandLayers.push(layer);
    } else if (rule === 'content-group') {
      textLayers.push(layer);
    } else {
      decorativeLayers.push(layer);
    }
  });

  const plan: PlannedElement[] = [];

  // 1. Process Backgrounds (Stretch / scale to cover target canvas)
  backgroundLayers.forEach((bg) => {
    const scaleX = targetW / (bg.width || origW);
    const scaleY = targetH / (bg.height || origH);
    const scale = Math.max(scaleX, scaleY);

    const targetWidth = Math.round((bg.width || origW) * scale);
    const targetHeight = Math.round((bg.height || origH) * scale);
    const targetX = Math.round((targetW - targetWidth) / 2);
    const targetY = Math.round((targetH - targetHeight) / 2);

    plan.push({ id: bg.id, targetX, targetY, targetWidth, targetHeight });
  });

  // 2. Process Primary Focus (Hero graphics / product shots / model cutouts)
  primaryLayers.forEach((hero) => {
    let targetWidth = hero.width;
    let targetHeight = hero.height;

    // Scale to fit target dimensions nicely
    const maxW = isPortrait ? targetW * 0.85 : targetW * 0.45;
    const maxH = isPortrait ? targetH * 0.45 : targetH * 0.70;

    const scaleX = maxW / hero.width;
    const scaleY = maxH / hero.height;
    const scale = Math.min(scaleX, scaleY, 1.25); // Cap upscaling at 1.25x to avoid pixelation

    targetWidth = Math.round(hero.width * scale);
    targetHeight = Math.round(hero.height * scale);

    let targetX = 0;
    let targetY = 0;

    if (isPortrait) {
      // Center horizontally, place in the middle/lower section
      targetX = Math.round((targetW - targetWidth) / 2);
      targetY = Math.round(targetH * 0.50 - targetHeight / 2);
    } else {
      // Landscape: place on the right half
      targetX = Math.round(targetW * 0.65 - targetWidth / 2);
      targetY = Math.round((targetH - targetHeight) / 2);
    }

    plan.push({ id: hero.id, targetX, targetY, targetWidth, targetHeight });
  });

  // 3. Process Brand Lockup (Logos / brand text)
  brandLayers.forEach((logo) => {
    const maxW = targetW * 0.25; // max logo size
    const maxH = targetH * 0.10;
    const scale = Math.min(maxW / logo.width, maxH / logo.height, 1);

    const targetWidth = Math.round(logo.width * scale);
    const targetHeight = Math.round(logo.height * scale);

    let targetX = paddingX;
    let targetY = paddingY;

    const constraint = constraints.find((c) => c.id === logo.id);
    const pin = constraint?.pinCorner || 'top-left';

    if (isPortrait) {
      // In portrait, we usually center the logo at the top
      targetX = Math.round((targetW - targetWidth) / 2);
      targetY = paddingY;
    } else {
      // In landscape, check pin corner
      if (pin === 'top-right') {
        targetX = targetW - targetWidth - paddingX;
      } else if (pin === 'bottom-left') {
        targetX = paddingX;
        targetY = targetH - targetHeight - paddingY;
      } else if (pin === 'bottom-right') {
        targetX = targetW - targetWidth - paddingX;
        targetY = targetH - targetHeight - paddingY;
      } else {
        targetX = paddingX; // Default top-left
      }
    }

    plan.push({ id: logo.id, targetX, targetY, targetWidth, targetHeight });
  });

  // 4. Process Text / Content Groups (Headline, Subheadline, badges)
  // Sort text elements vertically by their original 'top' position to preserve reading hierarchy
  const sortedText = [...textLayers].sort((a, b) => a.top - b.top);
  
  let currentY = isPortrait ? Math.round(targetH * 0.16) : Math.round(targetH * 0.25);
  const textSpacing = Math.round(targetH * 0.025);

  sortedText.forEach((text) => {
    // Determine maximum width for text scaling
    const maxW = isPortrait ? targetW * 0.88 : targetW * 0.45;
    
    // Scale text elements keeping original aspect ratio
    const scale = Math.min(maxW / text.width, 1.1); // Avoid blowing up text too large
    const targetWidth = Math.round(text.width * scale);
    const targetHeight = Math.round(text.height * scale);

    let targetX = paddingX;
    if (isPortrait) {
      // Portrait: Center headline and secondary text horizontally
      targetX = Math.round((targetW - targetWidth) / 2);
    } else {
      // Landscape: Align text to the left side
      targetX = Math.round(targetW * 0.08);
    }

    plan.push({
      id: text.id,
      targetX,
      targetY: currentY,
      targetWidth,
      targetHeight,
    });

    currentY += targetHeight + textSpacing;
  });

  // 5. Process Decorative Elements
  decorativeLayers.forEach((deco) => {
    // Decorative graphics scale down by 15% and center near original relative offsets
    const scale = 0.85;
    const targetWidth = Math.round(deco.width * scale);
    const targetHeight = Math.round(deco.height * scale);

    // Estimate relative position mapping
    const pctX = deco.left / origW;
    const pctY = deco.top / origH;

    let targetX = Math.round(pctX * targetW);
    let targetY = Math.round(pctY * targetH);

    // Clamp inside canvas bounds
    targetX = Math.max(0, Math.min(targetX, targetW - targetWidth));
    targetY = Math.max(0, Math.min(targetY, targetH - targetHeight));

    plan.push({ id: deco.id, targetX, targetY, targetWidth, targetHeight });
  });

  return plan;
}

/**
 * Computes a target aspect ratio plan, invoking AI layout reasoning if available,
 * and falling back to robust layout heuristics.
 */
export async function planLayout(
  provider: AIProvider,
  psd: ParsedPsd,
  constraints: LayerConstraint[],
  ratioKey: string,
  onProgress?: (progressMsg: string) => void
): Promise<PlannedElement[]> {
  const targetRatio = TARGET_RATIOS[ratioKey];
  if (!targetRatio) {
    throw new Error(`Unknown aspect ratio key: ${ratioKey}`);
  }

  onProgress?.(`Planning layout for aspect ratio ${ratioKey} (${targetRatio.width}x${targetRatio.height})...`);

  // Flatten the PSD layers list for the prompt
  const flatLayers: ParsedLayer[] = [];
  function flatten(node: ParsedLayer) {
    if (node.type === 'layer') flatLayers.push(node);
    if (node.children) node.children.forEach(flatten);
  }
  psd.layers.forEach(flatten);

  try {
    const systemPrompt = getLayoutSystemPrompt();
    const userPrompt = getLayoutUserPrompt(
      psd.width,
      psd.height,
      targetRatio.width,
      targetRatio.height,
      flatLayers,
      constraints
    );

    const response = await provider.generateText(userPrompt, systemPrompt);
    const cleaned = cleanJsonString(response);
    const parsed = JSON.parse(cleaned) as PlannedElement[];

    if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].id) {
      // Validate that all original layers have layout coordinates
      const planMap = new Map(parsed.map(p => [p.id, p]));
      const completedPlan = flatLayers.map(l => {
        const p = planMap.get(l.id);
        if (p && typeof p.targetWidth === 'number' && typeof p.targetHeight === 'number') {
          return p;
        }
        
        // Fallback for single missing layer
        const fallbackList = solveLayoutHeuristics(psd.width, psd.height, targetRatio.width, targetRatio.height, [l], constraints);
        return fallbackList[0];
      });
      
      return completedPlan;
    }
  } catch (error: any) {
    const errMsg = `AI layout planning failed for ${ratioKey}. Please check or update your API key in settings. (Details: ${error.message || error})`;
    console.error(`[Planner] ${errMsg}`);
    throw new Error(errMsg);
  }

  // Use heuristic layout rules if AI reasoning fails
  return solveLayoutHeuristics(
    psd.width,
    psd.height,
    targetRatio.width,
    targetRatio.height,
    flatLayers,
    constraints
  );
}
