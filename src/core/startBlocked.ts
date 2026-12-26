/** Start wstrzymany z powodu, który gracz może zrozumieć; komunikat trafia wprost na ekran startu. */
export class StartBlockedError extends Error {
  override readonly name = 'StartBlockedError';
}
