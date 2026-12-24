import { z } from 'zod';
import { powerDefinitions } from '../combat/powers/definitions';
import type { PowerLevel } from '../combat/powers/powerSchema';
import powerShopData from '../data/meta/powerShop.json';

const offerSchema = z
  .object({
    /** Cena w NOX. */
    price: z.number().int().min(0),
    /** Najniższy poziom gracza. */
    minLevel: z.number().int().min(1),
  })
  .strict();

const powerOfferSchema = offerSchema
  .extend({
    /** Ulepszenia do poziomu 2 i 3. */
    upgrades: z.tuple([offerSchema, offerSchema]),
  })
  .strict();
export type PowerPrice = z.infer<typeof offerSchema>;
export type PowerShopEntry = z.infer<typeof powerOfferSchema>;

/** Cennik spelli mentora: każda moc gry ma dokładnie jeden wpis. */
export function loadPowerShop(
  data: unknown,
): ReadonlyMap<string, PowerShopEntry> {
  const shop = new Map(
    Object.entries(z.record(z.string(), powerOfferSchema).parse(data)),
  );
  for (const id of shop.keys())
    if (!powerDefinitions.has(id))
      throw new Error(`Cennik zawiera nieznaną moc: ${id}`);
  for (const id of powerDefinitions.keys())
    if (!shop.has(id)) throw new Error(`Brak ceny mocy: ${id}`);
  return shop;
}

export const powerShop = loadPowerShop(powerShopData);

/** Następny krok mocy: zakup (poziom 1), ulepszenie albo `null` na poziomie 3. */
export function nextPowerPrice(
  entry: PowerShopEntry,
  owned: PowerLevel | 0,
): PowerPrice | null {
  if (owned === 0) return { price: entry.price, minLevel: entry.minLevel };
  return entry.upgrades[owned - 1] ?? null;
}
