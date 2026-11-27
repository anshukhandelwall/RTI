import { NextRequest } from 'next/server';
import { getSession } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import { User } from '@/models/User';
import { Officer } from '@/models/Officer';
import { apiError, apiSuccess, handleApiError } from '@/lib/api-response';

export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session) {
      return apiError('Not authenticated', 401);
    }

    await connectDB();
    const user = await User.findById(session.userId).lean();
    if (!user || !user.isActive) {
      return apiError('User not found or inactive', 401);
    }

    let officerProfile = null;
    if (user.role === 'OFFICER') {
      officerProfile = await Officer.findOne({ userId: user._id })
        .populate('departmentId', 'name code')
        .lean();
    }

    return apiSuccess({
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        mobile: user.mobile,
        address: user.address,
        state: user.state,
        district: user.district,
        pinCode: user.pinCode,
        isActive: user.isActive,
        lastLoginAt: user.lastLoginAt,
        createdAt: user.createdAt,
        officerProfile,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
