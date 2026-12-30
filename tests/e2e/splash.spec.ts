import { expect, test } from '@playwright/test';
import splashes from '../../src/data/ui/splash.json' with { type: 'json' };

test('Chromium dekoduje wszystkie plansze ładowania w formacie 1600 × 900', async ({
  page,
}) => {
  await page.goto('/');
  const invalid = await page.evaluate(
    async (files) => {
      const errors: string[] = [];
      for (const file of files) {
        const image = new Image();
        image.src = `/assets/splash/${file}`;
        try {
          await image.decode();
          if (image.naturalWidth !== 1600 || image.naturalHeight !== 900)
            errors.push(file);
        } catch {
          errors.push(file);
        }
      }
      return errors;
    },
    splashes.map(({ file }) => file),
  );
  expect(invalid).toEqual([]);
});
