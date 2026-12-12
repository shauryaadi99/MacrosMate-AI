import crypto from 'node:crypto';
import env from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Checks whether Cloudinary credentials are configured.
 */
export function isCloudinaryConfigured() {
  return Boolean(
    env.CLOUDINARY_CLOUD_NAME &&
      env.CLOUDINARY_API_KEY &&
      env.CLOUDINARY_API_SECRET
  );
}

/**
 * Uploads a base64 image (or data URL) to Cloudinary using a signed upload request.
 * Uses native fetch + Web FormData to stay lightweight on Vercel Serverless Functions.
 */
export async function uploadFoodImage({ imageBase64, mimeType = 'image/jpeg', userId }) {
  if (!isCloudinaryConfigured()) {
    throw new ApiError(500, 'Cloudinary credentials are not configured on the server');
  }

  const cleanBase64 = imageBase64.startsWith('data:')
    ? imageBase64
    : `data:${mimeType};base64,${imageBase64}`;

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = `macromate/meals/${userId}`;

  // Cloudinary signature string uses alphabetically sorted upload parameters
  const toSign = `folder=${folder}&timestamp=${timestamp}${env.CLOUDINARY_API_SECRET}`;
  const signature = crypto.createHash('sha1').update(toSign).digest('hex');

  const formData = new FormData();
  formData.append('file', cleanBase64);
  formData.append('api_key', env.CLOUDINARY_API_KEY);
  formData.append('timestamp', String(timestamp));
  formData.append('folder', folder);
  formData.append('signature', signature);

  const uploadUrl = `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/upload`;
  const res = await fetch(uploadUrl, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    const errPayload = await res.json().catch(() => ({}));
    throw new ApiError(
      502,
      errPayload?.error?.message || 'Failed to upload food image to Cloudinary'
    );
  }

  const data = await res.json();
  return {
    imageUrl: data.secure_url,
    imagePublicId: data.public_id,
  };
}
