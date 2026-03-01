export interface AIProvider {
  /**
    * Performs image analysis using a visual model.
    * @param imageBase64 The base64-encoded string of the image (without data URI prefix).
    * @param mimeType The MIME type of the image (e.g. 'image/png').
    * @param prompt The prompt instructing the visual model what to analyze.
    */
  analyzeImage(imageBase64: string, mimeType: string, prompt: string): Promise<string>;

  /**
    * Generates a text response based on a prompt and optional system instructions.
    */
  generateText(prompt: string, systemPrompt?: string): Promise<string>;

  /**
    * Generates an image based on a descriptive text prompt and returns the output Buffer.
    */
  generateImage(prompt: string): Promise<Buffer>;
}
