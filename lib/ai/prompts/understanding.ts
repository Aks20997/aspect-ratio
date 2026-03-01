import { ParsedLayer } from '../../psd/parser';
import { ClassifiedLayerInfo } from '../analyzer';

export function getStructuralSystemPrompt(): string {
  return `You are a professional design layout reasoning engine. Analyze the spatial structure of elements inside a Photoshop document (PSD) to output structural constraints.
These constraints will be used to automatically relocate and resize elements for target aspect ratios (16:9, 4:5, 9:16) without breaking design integrity.

You will receive:
1. PSD canvas dimensions (width, height).
2. A list of visible layers with coordinates (left, top), dimensions (width, height), and visual classification data.

For each layer, you must define:
- designRule:
  - "static-background": Layer acts as background fill. Can stretch, sample edge colors, or blur to cover empty spaces.
  - "primary-focus": Main graphical element (e.g. cutout photo of a person or a hero product). Must remain central/prominent.
  - "brand-lockup": Logos or brand identifiers. Must stay intact, often pinned to corner margins (top-left, top-right, etc.).
  - "content-group": Text headers, body blocks, badges that must maintain relative vertical/horizontal ordering and proximity.
  - "decorative": Ornamental brush stroke, shadow, glow, accent lines. Can be scaled down, re-anchored, or omitted.
- keepAspect: Boolean (usually true for logos, text, persons, products).
- pinCorner: Anchor direction: "top-left" | "top-right" | "bottom-left" | "bottom-right" | "center" | "none".
- relativeTo: The ID of a parent layer this element aligns next to (e.g., a subheadline relative to its headline), or null.
- importance: "high" | "medium" | "low".

Return a valid JSON array of objects with the exact schema:
[
  {
    "id": "layer_id",
    "designRule": "static-background" | "primary-focus" | "brand-lockup" | "content-group" | "decorative",
    "keepAspect": boolean,
    "pinCorner": "top-left" | "top-right" | "bottom-left" | "bottom-right" | "center" | "none",
    "relativeTo": "other_layer_id" | null,
    "importance": "high" | "medium" | "low"
  }
]

Do not return any markdown code wrapping (like \`\`\`json). Output raw JSON array only.`;
}

export function getStructuralUserPrompt(
  width: number,
  height: number,
  layers: (ParsedLayer & Omit<ClassifiedLayerInfo, 'name'>)[]
): string {
  const payload = {
    canvas: { width, height },
    elements: layers.map((l) => ({
      id: l.id,
      name: l.name,
      left: l.left,
      top: l.top,
      width: l.width,
      height: l.height,
      role: l.role,
      semanticType: l.semanticType,
      description: l.description,
    })),
  };
  return JSON.stringify(payload, null, 2);
}
