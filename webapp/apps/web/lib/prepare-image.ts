/**
 * Shrinks big photos (phone pictures are often 3–12 MB) in the browser before upload,
 * so they don't hit the API's 5 MB limit and the shop loads faster.
 */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ACCEPTED_AS_IS = ['image/jpeg', 'image/png', 'image/webp'];
const KEEP_BELOW_BYTES = 1.5 * 1024 * 1024;
const KEEP_BELOW_SIDE = 2000;
const RESIZE_SIDE = 1600;

export function targetSize(width: number, height: number, maxSide: number) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export function needsProcessing(file: { size: number; type: string }, width: number, height: number): boolean {
  return !ACCEPTED_AS_IS.includes(file.type) || file.size > KEEP_BELOW_BYTES || Math.max(width, height) > KEEP_BELOW_SIDE;
}

export async function prepareImage(file: File): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error(`“${file.name}”: formato não suportado. Use JPG, PNG ou WebP.`);
  }

  if (!needsProcessing(file, bitmap.width, bitmap.height)) {
    bitmap.close();
    return file;
  }

  const size = targetSize(bitmap.width, bitmap.height, RESIZE_SIDE);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, size.width, size.height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.86));
  if (!blob || blob.size > MAX_UPLOAD_BYTES) throw new Error(`“${file.name}”: não foi possível reduzir a foto.`);
  const ext = blob.type === 'image/webp' ? 'webp' : 'png';
  return new File([blob], `${file.name.replace(/\.[^.]+$/, '')}.${ext}`, { type: blob.type });
}
