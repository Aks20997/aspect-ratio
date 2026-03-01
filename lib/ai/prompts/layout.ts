import { ParsedLayer } from '../../psd/parser';
import { LayerConstraint } from '../structuralEngine';

export function getLayoutSystemPrompt(): string {
  return `You are a mathematical layout adapter. Your task is to compute the new coordinates (targetX, targetY) and dimensions (targetWidth, targetHeight) for a list of PSD layers to adapt them to a target aspect ratio.

CRITICAL DESIGN RULES:
1. **No Stretching or Warping**: All layers (except those with "designRule": "static-background") MUST preserve their original aspect ratio. 
   - Strict check: targetWidth / targetHeight MUST equal originalWidth / originalHeight.
2. **Bounds Containment**: Elements must stay within the canvas boundaries:
   - 0 <= targetX <= (targetCanvasWidth - targetWidth)
   - 0 <= targetY <= (targetCanvasHeight - targetHeight)
3. **Responsive Flow & Stacking**:
   - For Portrait layouts (e.g. 9:16 or 4:5): Stack text and brand elements vertically (e.g., Logo at top center/left, headline below, hero image centered).
   - For Landscape layouts (e.g. 16:9): Place text elements on the left half (e.g. 8% to 15% margin) and primary graphical focus subjects on the right half.
4. **Spacing & Margin**: Pinned elements (like corner logos) should sit with a margin/padding of 5% of the target canvas dimensions.
5. **No Overlaps**: Do not overlapping headline and subheadline elements. Stack them vertically.
6. **Background Cover**: Static background elements must stretch or scale to fully cover the target dimensions (leaving no transparent gaps).

Return a valid JSON array matching the following schema:
[
  {
    "id": "layer_id",
    "targetX": number,
    "targetY": number,
    "targetWidth": number,
    "targetHeight": number
  }
]

Do not return any introductory text or markdown ticks (e.g. \`\`\`json). Output raw JSON array only.`;
}

export function getLayoutUserPrompt(
  origWidth: number,
  origHeight: number,
  targetWidth: number,
  targetHeight: number,
  layers: ParsedLayer[],
  constraints: LayerConstraint[]
): string {
  const payload = {
    originalCanvas: { width: origWidth, height: origHeight },
    targetCanvas: { width: targetWidth, height: targetHeight },
    elements: layers.map((l) => {
      const c = constraints.find((con) => con.id === l.id);
      return {
        id: l.id,
        name: l.name,
        original: { left: l.left, top: l.top, width: l.width, height: l.height },
        constraints: c
          ? {
              designRule: c.designRule,
              keepAspect: c.keepAspect,
              pinCorner: c.pinCorner,
              relativeTo: c.relativeTo,
              importance: c.importance,
            }
          : null,
      };
    }),
  };

  return JSON.stringify(payload, null, 2);
}
export function cleanJsonString(input: string): string {
  let cleaned = input.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\n?/i, '');
    cleaned = cleaned.replace(/\n?```$/i, '');
  }
  return cleaned.trim();
}
