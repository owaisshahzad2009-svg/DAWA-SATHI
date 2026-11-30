export interface EnhancedPrescriptionImage {
  base64: string;
  mimeType: 'image/jpeg';
  previewUrl: string;
  originalBase64: string;
  originalMimeType: 'image/jpeg';
}

/**
 * Dual-view preprocessor specifically tuned for heavily scribbled, uneven-lit
 * Indian doctor prescriptions photographed on budget Android phones or laptops:
 * 1. Produces a clean resized natural photo (`originalBase64`, up to 2400px) so
 *    Gemini Vision can distinguish blue/black pen ink from red clinic stamps/cross-outs.
 * 2. Produces an illumination-flattened, ink-enhanced grayscale/contrast view (`base64`):
 *    - Local 24x24 paper-brightness normalization removes room shadows and creases.
 *    - Blue/black ballpoint ink emphasis + S-curve boosts faint cursive strokes.
 *    - 3x3 unsharp masking sharpens ascenders, descenders, and 1-0-1 dose marks.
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

    const maxSide = 2400;
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      const fallbackBase64 = originalDataUrl.split(',')[1] ?? '';
      return {
        base64: fallbackBase64,
        mimeType: 'image/jpeg',
        previewUrl: originalDataUrl,
        originalBase64: fallbackBase64,
        originalMimeType: 'image/jpeg',
      };
    }

    ctx.drawImage(img, 0, 0, width, height);
    const naturalUrl = canvas.toDataURL('image/jpeg', 0.91);
    const originalBase64 = naturalUrl.split(',')[1] ?? '';

    const imageData = ctx.getImageData(0, 0, width, height);
    const data = imageData.data;

    // Step 1: Convert to ink-sensitive luminance (weigh red/green higher so blue ballpoint ink reads darker)
    const totalPixels = width * height;
    const lumBuf = new Float32Array(totalPixels);
    for (let p = 0, i = 0; p < totalPixels; p++, i += 4) {
      lumBuf[p] = 0.42 * data[i] + 0.43 * data[i + 1] + 0.15 * data[i + 2];
    }

    // Step 2: Estimate local paper background brightness on a coarse 24x24 grid (90th percentile per cell)
    const gridW = Math.min(24, Math.max(4, Math.floor(width / 32)));
    const gridH = Math.min(24, Math.max(4, Math.floor(height / 32)));
    const paperGrid = new Float32Array(gridW * gridH);

    for (let gy = 0; gy < gridH; gy++) {
      const y0 = Math.floor((gy * height) / gridH);
      const y1 = Math.floor(((gy + 1) * height) / gridH);
      for (let gx = 0; gx < gridW; gx++) {
        const x0 = Math.floor((gx * width) / gridW);
        const x1 = Math.floor(((gx + 1) * width) / gridW);

        const samples: number[] = [];
        const strideX = Math.max(1, Math.floor((x1 - x0) / 10));
        const strideY = Math.max(1, Math.floor((y1 - y0) / 10));
        for (let y = y0; y < y1; y += strideY) {
          const rowOff = y * width;
          for (let x = x0; x < x1; x += strideX) {
            samples.push(lumBuf[rowOff + x]);
          }
        }
        samples.sort((a, b) => a - b);
        const p90 = samples.length > 0 ? samples[Math.floor(samples.length * 0.88)] : 240;
        paperGrid[gy * gridW + gx] = Math.max(75, p90);
      }
    }

    // Step 3: Bilinearly normalize each pixel against local paper brightness (removes shadows & folds)
    const normBuf = new Float32Array(totalPixels);
    const hist = new Uint32Array(256);
    const histStep = totalPixels > 900_000 ? 2 : 1;
    let sampledCount = 0;

    for (let y = 0; y < height; y++) {
      const fy = ((y + 0.5) / height) * gridH - 0.5;
      const gy0 = Math.max(0, Math.min(gridH - 1, Math.floor(fy)));
      const gy1 = Math.max(0, Math.min(gridH - 1, gy0 + 1));
      const wy = Math.max(0, Math.min(1, fy - gy0));

      const rowOff = y * width;
      for (let x = 0; x < width; x++) {
        const fx = ((x + 0.5) / width) * gridW - 0.5;
        const gx0 = Math.max(0, Math.min(gridW - 1, Math.floor(fx)));
        const gx1 = Math.max(0, Math.min(gridW - 1, gx0 + 1));
        const wx = Math.max(0, Math.min(1, fx - gx0));

        const top =
          paperGrid[gy0 * gridW + gx0] * (1 - wx) + paperGrid[gy0 * gridW + gx1] * wx;
        const bot =
          paperGrid[gy1 * gridW + gx0] * (1 - wx) + paperGrid[gy1 * gridW + gx1] * wx;
        const localPaper = top * (1 - wy) + bot * wy;

        const p = rowOff + x;
        const normalized = Math.min(255, Math.max(0, (lumBuf[p] / localPaper) * 246));
        normBuf[p] = normalized;

        if (p % histStep === 0) {
          hist[Math.round(normalized)]++;
          sampledCount++;
        }
      }
    }

    // Step 4: Auto-levels stretch (2nd to 92nd percentile) + ink gamma pull
    let lowClip = 0;
    let highClip = 255;
    let cum = 0;
    const lowTarget = sampledCount * 0.015;
    const highTarget = sampledCount * 0.91;

    for (let v = 0; v < 256; v++) {
      cum += hist[v];
      if (cum >= lowTarget && lowClip === 0) lowClip = v;
      if (cum >= highTarget) {
        highClip = v;
        break;
      }
    }

    const span = Math.max(40, highClip - lowClip);
    for (let p = 0, i = 0; p < totalPixels; p++, i += 4) {
      const stretched = Math.min(1, Math.max(0, (normBuf[p] - lowClip) / span));
      // Mild gamma push makes dark pen strokes crisper while keeping clean paper white
      const curved = Math.round(Math.pow(stretched, 1.18) * 255);
      data[i] = curved;
      data[i + 1] = curved;
      data[i + 2] = curved;
    }

    // Step 5: 3x3 unsharp mask to crisp up scribbled cursive loops and decimal dots
    if (width >= 16 && height >= 16) {
      const src = new Uint8ClampedArray(data);
      const rowStride = width * 4;
      const amount = 0.55;
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          const idx = y * rowStride + x * 4;
          const center = src[idx];
          const blur =
            (src[idx - rowStride] + src[idx + rowStride] + src[idx - 4] + src[idx + 4]) * 0.25;
          const sharpened = Math.min(255, Math.max(0, Math.round(center + (center - blur) * amount)));
          data[idx] = sharpened;
          data[idx + 1] = sharpened;
          data[idx + 2] = sharpened;
        }
      }
    }

    ctx.putImageData(imageData, 0, 0);

    const enhancedUrl = canvas.toDataURL('image/jpeg', 0.92);
    return {
      base64: enhancedUrl.split(',')[1] ?? originalBase64,
      mimeType: 'image/jpeg',
      previewUrl: naturalUrl,
      originalBase64,
      originalMimeType: 'image/jpeg',
    };
  } catch {
    const fallbackBase64 = originalDataUrl.split(',')[1] ?? '';
    return {
      base64: fallbackBase64,
      mimeType: 'image/jpeg',
      previewUrl: originalDataUrl,
      originalBase64: fallbackBase64,
      originalMimeType: 'image/jpeg',
    };
  }
}
