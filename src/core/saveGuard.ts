import { SaveRefusedError } from './save';

/**
 * Pilnuje jednego rekordu zapisu przed drugą kartą gry. Pamięta treść, którą ta karta ostatnio
 * czytała albo zapisała, i porównuje ją z bazą w tej samej transakcji co zapis. Rekord zmieniony
 * albo skasowany przez inną kartę zostaje nietknięty.
 */
export class SaveGuard<T> {
  /** undefined = karta jeszcze nie czytała ani nie pisała, więc pierwszy zapis zawsze przechodzi. */
  private base: string | null | undefined;

  private print(saved: T | null): string | null {
    return saved === null ? null : JSON.stringify(saved);
  }

  /** Rekord odczytany z bazy, z którym ta karta pracuje dalej. */
  seen(saved: T | null): void {
    this.base = this.print(saved);
  }

  /** Zapis `next` (null = kasowanie). Zwraca false, gdy rekord należy już do innej karty. */
  async write(
    next: T | null,
    operation: (check: (saved: T | null) => void) => Promise<void>,
  ): Promise<boolean> {
    let foreign = false;
    try {
      await operation((saved) => {
        foreign = this.base !== undefined && this.print(saved) !== this.base;
        if (foreign) throw new SaveRefusedError();
      });
    } catch (error) {
      if (foreign) return false;
      throw error;
    }
    this.base = this.print(next);
    return true;
  }
}
