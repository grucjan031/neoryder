/** Czeka na koniec pracy (także nieudanej), najwyżej `timeoutS`: wisząca baza nie może uwięzić gracza. */
export function settled(
  work: Promise<unknown>,
  timeoutS: number,
): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, timeoutS * 1000);
    const done = (): void => {
      clearTimeout(timer);
      resolve();
    };
    work.then(done, done);
  });
}
