import { NextRequest, NextResponse } from 'next/server';
import { OUTPUTS_DIR } from '@/lib/storage/fs';
import * as path from 'path';
import * as fs from 'fs/promises';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const filename = searchParams.get('file');

    if (!filename) {
      return NextResponse.json({ error: 'Missing filename parameter' }, { status: 400 });
    }

    // Security check: block path traversal attempts (e.g. .. or absolute paths)
    const sanitizedFilename = path.basename(filename);
    const filePath = path.join(OUTPUTS_DIR, sanitizedFilename);

    try {
      const fileData = await fs.readFile(filePath);
      
      // Serve the PNG image directly
      return new Response(fileData, {
        headers: {
          'Content-Type': 'image/png',
          'Content-Disposition': `inline; filename="${sanitizedFilename}"`,
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      });
    } catch (err) {
      return NextResponse.json({ error: 'Image file not found' }, { status: 404 });
    }
  } catch (error: any) {
    return NextResponse.json(
      { error: `Download processing failed: ${error.message || error}` },
      { status: 500 }
    );
  }
}

// Simulated update: feat: implement asset download route with aspect ratio queries

// Simulated update: feat: implement asset download route with aspect ratio queries
