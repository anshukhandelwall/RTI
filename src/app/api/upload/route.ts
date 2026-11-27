import { NextRequest } from 'next/server';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { requireAuth } from '@/lib/auth';
import { apiError, apiSuccess, handleApiError } from '@/lib/api-response';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const UPLOAD_DIR = path.join(process.cwd(), 'storage', 'uploads');

type DetectedFileType = {
  mimeType: 'application/pdf' | 'image/jpeg' | 'image/png';
  ext: '.pdf' | '.jpg' | '.png';
};

/**
 * Validates file content using magic bytes rather than trusting client-supplied MIME types or extensions.
 */
function detectFileTypeFromBuffer(buffer: Buffer): DetectedFileType | null {
  if (buffer.length < 8) return null;

  // PDF: %PDF-
  if (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return { mimeType: 'application/pdf', ext: '.pdf' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimeType: 'image/png', ext: '.png' };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: 'image/jpeg', ext: '.jpg' };
  }

  return null;
}

function sanitizeDisplayName(originalName: string): string {
  const base = path.basename(originalName).replace(/[^a-zA-Z0-9._-]/g, '_');
  return base.slice(0, 120) || 'document';
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth(request, ['CITIZEN', 'SUPER_ADMIN']);
    if (auth.errorResponse) return auth.errorResponse;

    const formData = await request.formData();
    const file = formData.get('file');

    if (!file || !(file instanceof File)) {
      return apiError('No file provided.', 400);
    }

    if (file.size <= 0) {
      return apiError('Uploaded file is empty.', 400);
    }

    if (file.size > MAX_FILE_SIZE) {
      return apiError('File size exceeds the 5 MB maximum limit.', 400);
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const detected = detectFileTypeFromBuffer(buffer);
    if (!detected) {
      return apiError(
        'Invalid file format. Only genuine PDF, JPG, and PNG files are allowed.',
        400
      );
    }

    await fs.mkdir(UPLOAD_DIR, { recursive: true });

    const safeStorageName = `${crypto.randomUUID()}${detected.ext}`;
    const targetPath = path.join(UPLOAD_DIR, safeStorageName);
    await fs.writeFile(targetPath, buffer);

    return apiSuccess(
      {
        attachment: {
          fileName: sanitizeDisplayName(file.name),
          fileUrl: `/api/files/${safeStorageName}`,
          mimeType: detected.mimeType,
          fileSize: buffer.length,
        },
      },
      201
    );
  } catch (err) {
    return handleApiError(err);
  }
}
