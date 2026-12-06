import { assertSupabase } from '../lib/supabase.js';

const BUCKET = 'note-images';
const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const MAX_DIMENSION = 1600;
const WEBP_QUALITY = 0.85;
const MAX_RAW_BYTES = 15 * 1024 * 1024; // 15 MB before compression

function loadImageElement(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not decode image file.'));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

/**
 * Resizes and converts PNG/JPEG/WebP images to compact WebP in the browser
 * before uploading to Supabase Storage. Animated GIFs are kept as-is.
 */
async function compressImageForUpload(file) {
  if (file.type === 'image/gif') {
    return { blob: file, ext: 'gif', contentType: 'image/gif' };
  }

  try {
    const img = await loadImageElement(file);
    const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    ctx.drawImage(img, 0, 0, width, height);
    const webpBlob = await canvasToBlob(canvas, 'image/webp', WEBP_QUALITY);

    if (webpBlob && (webpBlob.size < file.size || scale < 1)) {
      return { blob: webpBlob, ext: 'webp', contentType: 'image/webp' };
    }
  } catch {
    // Fall back to original file if canvas conversion fails
  }

  const extMap = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp',
  };
  return {
    blob: file,
    ext: extMap[file.type] || 'png',
    contentType: file.type,
  };
}

export function isSupportedImageFile(file) {
  return Boolean(file && ALLOWED_TYPES.has(file.type));
}

export async function uploadNoteImage({ file, userId, noteId }) {
  if (!isSupportedImageFile(file)) {
    throw new Error('Only PNG, JPEG, WebP, and GIF images are supported.');
  }
  if (file.size > MAX_RAW_BYTES) {
    throw new Error('Image is larger than 15 MB. Please choose a smaller image.');
  }
  if (!userId || !noteId) {
    throw new Error('Select a note before uploading an image.');
  }

  const client = assertSupabase();
  const { blob, ext, contentType } = await compressImageForUpload(file);
  const fileId =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  const path = `${userId}/${noteId}/${fileId}.${ext}`;

  const { error } = await client.storage.from(BUCKET).upload(path, blob, {
    contentType,
    cacheControl: '31536000',
    upsert: false,
  });

  if (error) {
    if (/bucket/i.test(error.message || '')) {
      throw new Error(
        'Storage bucket "note-images" not found. Run supabase/migrations/003_note_images_storage.sql in Supabase SQL Editor.'
      );
    }
    throw error;
  }

  const { data } = client.storage.from(BUCKET).getPublicUrl(path);
  const alt = (file.name || 'image').replace(/\.[^.]+$/, '').replace(/[[\]]/g, '') || 'image';

  return {
    publicUrl: data.publicUrl,
    path,
    alt,
    markdown: `![${alt}](${data.publicUrl})`,
  };
}
