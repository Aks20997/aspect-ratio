import { promises as fs } from 'fs';
import * as path from 'path';
import * as os from 'os';

// On Vercel (and other serverless runtimes) the project directory is read-only;
// only the OS temp dir (`/tmp`) is writable. Locally we keep files under the
// project workspace for convenience and to avoid Windows permission quirks.
const TMP_ROOT = process.env.VERCEL
  ? path.join(os.tmpdir(), 'aspect-ratio')
  : path.resolve(/*turbopackIgnore: true*/ process.cwd(), 'tmp');

export const UPLOADS_DIR = path.join(TMP_ROOT, 'uploads');
export const LAYERS_DIR = path.join(TMP_ROOT, 'layers');
export const OUTPUTS_DIR = path.join(TMP_ROOT, 'outputs');

/**
 * Ensures that all required temporary directories exist.
 */
export async function ensureDirs(): Promise<void> {
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  await fs.mkdir(LAYERS_DIR, { recursive: true });
  await fs.mkdir(OUTPUTS_DIR, { recursive: true });
}

/**
 * Saves a Buffer or Uint8Array to a specified directory with a given filename.
 * Automatically ensures directories exist first.
 */
export async function saveFile(dir: string, filename: string, data: Buffer | Uint8Array): Promise<string> {
  await ensureDirs();
  const filePath = path.join(dir, filename);
  await fs.writeFile(filePath, data);
  return filePath;
}

/**
 * Reads a file as a Buffer from the local filesystem.
 */
export async function readFile(filePath: string): Promise<Buffer> {
  return await fs.readFile(filePath);
}

/**
 * Deletes a file if it exists.
 */
export async function deleteFile(filePath: string): Promise<void> {
  try {
    await fs.unlink(filePath);
  } catch (error: any) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }
}

/**
 * Clears all files in a specific directory.
 */
export async function clearDirectory(dirPath: string): Promise<void> {
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        await fs.rm(fullPath, { recursive: true, force: true });
      } else {
        await fs.unlink(fullPath);
      }
    }
  } catch (error: any) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }
}

/**
 * Clears all temp directories.
 */
export async function clearAllTemp(): Promise<void> {
  await Promise.all([
    clearDirectory(UPLOADS_DIR),
    clearDirectory(LAYERS_DIR),
    clearDirectory(OUTPUTS_DIR)
  ]);
}
