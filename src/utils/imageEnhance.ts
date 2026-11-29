export interface EnhancedPrescriptionImage {
  base64: string;
  mimeType: 'image/jpeg';
  previewUrl: string;
}

/**
 * Enhances scribbled or faint ballpoint doctor prescriptions:
 * 1. Preserves high resolution (up to 2048px) so decimal doses and 1-0-1 marks stay legible.
 * 2. Stretches 2nd-97th luminance percentiles to brighten shadowed paper and darken ink.
 * 3. Applies a light 3x3 unsharp mask to sharpen cursive ink edges.
 */
export async function enhancePrescriptionImage(
  file: File
): Promise<EnhancedPrescriptionImage> {
  const originalDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Invalid image'));
      image.src = originalDataUrl;
    });

    const maxSide = 2048;
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      return {
        base64: originalDataUrl.split(',')[1] ?? '',
        mimeType: 'image/jpeg',
        previewUrl: originalDataUrl,
      };
    }

    ctx.drawImage(img, 0, 0, width, height);
    const imageData = ctx.getImageData(0, 0, width, height);
    const data = imageData.data;

    // Step 1: Build luminance histogram (sampled for speed on large images)
    const hist = new Uint32Array(256);
    const totalPixels = width * height;
    const step = totalPixels > 800_000 ? 2 : 1;
    let sampledCount = 0;

    for (let i = 0; i < data.length; i += 4 * step) {
      const lum = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
      hist[lum]++;
      sampledCount++;
    }

    let lowClip = 0;
    let highClip = 255;
    let cum = 0;
    const lowTarget = sampledCount * 0.02;
    const highTarget = sampledCount * 0.96;

    for (let v = 0; v < 256; v++) {
      cum += hist[v];
      if (cum >= lowTarget && lowClip === 0) lowClip = v;
      if (cum >= highTarget) {
        highClip = v;
        break;
      }
    }

    // Step 2: Gentle auto-levels stretch if image has compressed dynamic range
    const span = highClip - lowClip;
    if (span >= 35 && span < 235) {
      const factor = 255 / span;
      for (let i = 0; i < data.length; i += 4) {
        data[i] = Math.min(255, Math.max(0, Math.round((data[i] - lowClip) * factor)));
        data[i + 1] = Math.min(255, Math.max(0, Math.round((data[i + 1] - lowClip) * factor)));
        data[i + 2] = Math.min(255, Math.max(0, Math.round((data[i + 2] - lowClip) * factor)));
      }
    }

    // Step 3: Light 3x3 unsharp sharpen on scribbled strokes
    if (width >= 16 && height >= 16) {
      const src = new Uint8ClampedArray(data);
      const rowStride = width * 4;
      const amount = 0.45;
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          const idx = y * rowStride + x * 4;
          for (let c = 0; c < 3; c++) {
            const center = src[idx + c];
            const blur =
              (src[idx - rowStride + c] +
                src[idx + rowStride + c] +
                src[idx - 4 + c] +
                src[idx + 4 + c]) *
              0.25;
            const sharpened = center + (center - blur) * amount;
            data[idx + c] = Math.min(255, Math.max(0, Math.round(sharpened)));
          }
        }
      }
    }

    ctx.putImageData(imageData, 0, 0);

    const enhancedUrl = canvas.toDataURL('image/jpeg', 0.91);
    return {
      base64: enhancedUrl.split(',')[1] ?? '',
      mimeType: 'image/jpeg',
      previewUrl: enhancedUrl,
    };
  } catch {
    return {
      base64: originalDataUrl.split(',')[1] ?? '',
      mimeType: 'image/jpeg',
      previewUrl: originalDataUrl,
    };
  }
}
