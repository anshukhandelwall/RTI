import { NextRequest, NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';
import { requireAuth } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import { RTIApplication } from '@/models/RTIApplication';
import { Officer } from '@/models/Officer';
import { apiError, handleApiError } from '@/lib/api-response';

const UPLOAD_DIR = path.join(process.cwd(), 'storage', 'uploads');
const SAFE_FILENAME_REGEX = /^[0-9a-f-]{36}\.(pdf|jpg|png)$/i;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  try {
    const auth = await requireAuth(request);
    if (auth.errorResponse) return auth.errorResponse;

    const { filename } = await context.params;
    if (!SAFE_FILENAME_REGEX.test(filename)) {
      return apiError('Invalid file identifier.', 400);
    }

    const fileUrl = `/api/files/${filename}`;
    await connectDB();

    const application = await RTIApplication.findOne({
      'attachments.fileUrl': fileUrl,
    }).lean();

    if (!application) {
      return apiError('File not found.', 404);
    }

    // Strict ownership / assignment authorization
    if (auth.session.role === 'CITIZEN') {
      if (application.citizenId.toString() !== auth.session.userId) {
        return apiError('Forbidden. You cannot access this document.', 403);
      }
    } else if (auth.session.role === 'OFFICER') {
      const officer = await Officer.findOne({ userId: auth.session.userId }).lean();
      if (
        !officer ||
        !application.assignedOfficerId ||
        application.assignedOfficerId.toString() !== officer._id.toString()
      ) {
        return apiError('Forbidden. You cannot access this document.', 403);
      }
    }

    const attachmentMeta = application.attachments.find(
      (a) => a.fileUrl === fileUrl
    );
    const filePath = path.join(UPLOAD_DIR, filename);

    let fileBuffer: Buffer;
    try {
      fileBuffer = await fs.readFile(filePath);
    } catch {
      return apiError('Stored file could not be read.', 404);
    }

    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        'Content-Type': attachmentMeta?.mimeType || 'application/octet-stream',
        'Content-Disposition': `inline; filename="${attachmentMeta?.fileName || filename}"`,
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
