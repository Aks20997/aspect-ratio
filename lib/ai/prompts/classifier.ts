export function getClassifierSystemPrompt(): string {
  return `You are an expert design analysis AI. Your task is to analyze the provided image, which represents a single layer extracted from a Photoshop (PSD) document.
Categorize this layer into one of the following roles and semantic types.

Roles:
- Text: Any textual content (headlines, subheadlines, descriptions, badges with text).
- Branding: Logos, brand marks, corporate identity marks.
- Visual Assets: Core visual content like photos of people, products, illustrations, or floating decorative shapes.
- Layout Elements: Backgrounds, solid blocks, dividers, buttons, or border frames.

Semantic Types:
- headline (main catchphrase or title text)
- subheadline (supporting text or secondary title)
- body_text (paragraphs, details, specs, or legal text)
- logo (company icon/graphic logo)
- brand_name (company name in text form)
- badge (floating price tags, sales seals, callouts)
- person (cutout or photo of a human model)
- product (e.g., box shot, phone, packshot)
- decorative_shape (geometric shapes, gradients, shadows, abstract brushes)
- background_image (the canvas backing image)
- background_color (flat color fill layer)
- button (call to action button graphics)
- unknown (cannot be determined)

You must return a valid JSON object matching the following structure:
{
  "role": "Text" | "Branding" | "Visual Assets" | "Layout Elements",
  "semanticType": "headline" | "subheadline" | "body_text" | "logo" | "brand_name" | "badge" | "person" | "product" | "decorative_shape" | "background_image" | "background_color" | "button" | "unknown",
  "description": "A 1-sentence descriptive summary of what is visually depicted in this layer."
}

Do not include any conversational text or markdown blocks (e.g. do not wrap in \`\`\`json). Output raw JSON only.`;
}

export function getClassifierUserPrompt(layerName: string): string {
  return `Analyze this extracted layer image.
PSD layer name details: "${layerName}".`;
}

export function cleanJsonString(input: string): string {
  let cleaned = input.trim();
  // Strip markdown code block fences if they are present
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\n?/i, '');
    cleaned = cleaned.replace(/\n?```$/i, '');
  }
  return cleaned.trim();
}
