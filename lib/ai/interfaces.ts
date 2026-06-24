export interface ImageInput {
  /** Raw base64 of the image, WITHOUT the `data:` URI prefix. */
  base64: string;
  /** MIME type, e.g. 'image/png' or 'image/jpeg'. */
  mimeType: string;
}

export interface AdaptImageParams {
  /** The full instruction describing how to adapt the attached image(s). */
  instruction: string;
  /** Source image(s) sent to the model as visual context (the pixels it edits). */
  images: ImageInput[];
  /** Target size as 'WIDTHxHEIGHT' (e.g. '1088x1920') or 'auto'. */
  size?: string;
  /** Image generation quality. Defaults to 'high'. */
  quality?: 'low' | 'medium' | 'high' | 'auto';
  /** Image model used by the hosted image_generation tool (e.g. 'gpt-image-2'). */
  imageModel?: string;
}

export interface AIProvider {
  /**
   * Adapts an image the way the ChatGPT web app does: the source image(s) are
   * sent as visual context to the Responses API `image_generation` tool, so the
   * model EDITS the real pixels (preserving text, logos, colors) instead of
   * redrawing the design from a text description.
   *
   * Optional — only providers that expose a hosted image-generation tool
   * implement it. Callers must feature-detect (`if (provider.adaptImage)`).
   */
  adaptImage?(params: AdaptImageParams): Promise<Buffer>;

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
    * @param prompt The prompt instructing the visual model what to generate.
    * @param size Optional target size (e.g. '1024x1024', '1024x1536').
    */
  generateImage(prompt: string, size?: string): Promise<Buffer>;

  /**
    * Edits an existing image based on a prompt and returns the output Buffer.
    * @param imageBuffer The source image as a Buffer.
    * @param prompt The prompt describing the desired edits.
    * @param size Optional target size (e.g. '1024x1536').
    */
  editImage(imageBuffer: Buffer, prompt: string, size?: string): Promise<Buffer>;
}
