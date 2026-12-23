import { selectPhotoSize, UnreadablePhotoError } from './photo-size.core';

const JPEG_TYPE = 'image/jpeg';
const JPEG_QUALITY = 0.85;
const COLOUR_BEHIND_TRANSPARENCY = '#ffffff';

async function decodePhoto(address: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = address;
  await image.decode();
  return image;
}

function drawPhoto(image: HTMLImageElement): HTMLCanvasElement {
  const { width, height } = selectPhotoSize({
    width: image.naturalWidth,
    height: image.naturalHeight,
  });
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('no 2d canvas context in this browser');
  context.fillStyle = COLOUR_BEHIND_TRANSPARENCY;
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);
  return canvas;
}

async function encodeJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, JPEG_TYPE, JPEG_QUALITY);
  });
  if (blob === null) throw new Error('the canvas could not be encoded as a JPEG');
  return blob;
}

// @FollowsBlueprint injected-browser-api
export async function encodePhoto(file: File): Promise<Blob> {
  const address = URL.createObjectURL(file);
  try {
    return await encodeJpeg(drawPhoto(await decodePhoto(address)));
  } catch (error) {
    throw new UnreadablePhotoError('the photo could not be read', { cause: error });
  } finally {
    URL.revokeObjectURL(address);
  }
}
