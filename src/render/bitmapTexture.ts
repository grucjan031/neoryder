import { Texture, TextureLoader } from 'three';

/**
 * Tekstura z pliku dekodowana poza wątkiem gry. Zwykły `TextureLoader` daje element `<img>`, który WebGL
 * dekoduje od nowa, synchronicznie, przy każdym wysłaniu na kartę (20–40 ms na plakat 1024 × 2048).
 * `ImageBitmap` dekodują wątki przeglądarki, a w klatce zostaje samo kopiowanie. Piksele na karcie są
 * te same: bitmapa jest odwrócona zawczasu (WebGL nie odwraca bitmap), bez mnożenia przez alfę i bez
 * profilu kolorów. Gdy przeglądarka tego nie umie, wraca zwykłe wczytanie.
 */
export async function bitmapTexture(url: string): Promise<Texture> {
  if (typeof createImageBitmap === 'function') {
    const response = await fetch(url);
    if (
      !response.ok ||
      !response.headers.get('content-type')?.startsWith('image/')
    )
      throw new Error(url);
    const bitmap = await decode(await response.blob());
    if (bitmap) {
      const texture = new Texture(bitmap);
      texture.flipY = false;
      texture.needsUpdate = true;
      texture.addEventListener('dispose', () => bitmap.close());
      return texture;
    }
  }
  return new TextureLoader().loadAsync(url);
}

async function decode(blob: Blob): Promise<ImageBitmap | null> {
  try {
    return await createImageBitmap(blob, {
      imageOrientation: 'flipY',
      premultiplyAlpha: 'none',
      colorSpaceConversion: 'none',
    });
  } catch {
    return null;
  }
}
