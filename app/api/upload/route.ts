import { NextRequest, NextResponse } from 'next/server';
import { UPLOADS_DIR, saveFile } from '@/lib/storage/fs';
import { parsePsdBuffer } from '@/lib/psd/parser';
import sharp from 'sharp';

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    // Limit file size to 100MB (104,857,600 bytes)
    const MAX_SIZE = 100 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      return NextResponse.json(
        { error: 'File size exceeds the 100MB limit' },
        { status: 400 }
      );
    }

    // Read file data into Buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Save to local filesystem
    const sanitizedName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.\-_]/g, '_')}`;
    const filePath = await saveFile(UPLOADS_DIR, sanitizedName, buffer);

    const isJpg = file.name.toLowerCase().endsWith('.jpg') || file.name.toLowerCase().endsWith('.jpeg');

    let metadata;
    if (isJpg) {
      try {
        const imageMetadata = await sharp(buffer).metadata();
        metadata = {
          width: imageMetadata.width || 0,
          height: imageMetadata.height || 0,
          layers: [],
        };
      } catch (parseError: any) {
        return NextResponse.json(
          { error: `Invalid JPG file format: ${parseError.message || parseError}` },
          { status: 400 }
        );
      }
    } else {
      // Parse the PSD metadata to verify it is valid and return layout structure to the client
      try {
        metadata = parsePsdBuffer(buffer);
      } catch (parseError: any) {
        return NextResponse.json(
          { error: `Invalid PSD file format: ${parseError.message || parseError}` },
          { status: 400 }
        );
      }
    }

    return NextResponse.json({
      success: true,
      filename: sanitizedName,
      filePath,
      metadata,
    });
  } catch (error: any) {
    console.error('Upload Error:', error);
    return NextResponse.json(
      { error: `Upload processing failed: ${error.message || error}` },
      { status: 500 }
    );
  }
}

// Simulated update: feat: add secure file upload API endpoint

// Simulated update: feat: add secure file upload API endpoint
