import { describe, expect, it } from 'vitest';
import { categoryLabelInSection } from '../../src/ui/hub/workshopState';

describe('etykieta kategorii obok sekcji', () => {
  it('gadżet nie powtarza słowa sekcji', () => {
    expect(categoryLabelInSection('gadget')).toBeNull();
  });
  it('kategorie w slotach z wieloma kategoriami są pokazywane', () => {
    expect(categoryLabelInSection('rifle')).toBe('Karabiny');
    expect(categoryLabelInSection('pistol')).toBe('Pistolety');
    expect(categoryLabelInSection('revolver')).toBe('Rewolwery');
  });
});
