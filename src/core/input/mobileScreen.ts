import inputText from '../../data/ui/input.pl.json';

type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: 'landscape') => Promise<void>;
};

/**
 * Pułapki ekranu telefonu: powiększanie dwoma palcami, pasek adresu i obrót. Pełny ekran wymaga gestu,
 * a każde przejście między scenami go zdejmuje, więc wraca przy pierwszym dotknięciu nowej strony.
 * Kto sam z niego wyjdzie, nie jest do niego zmuszany ponownie.
 */
export function prepareMobileScreen(
  onPortrait?: () => void,
  doc: Document = document,
): () => void {
  const win = doc.defaultView;
  if (!win) return () => undefined;
  const listeners = new AbortController();
  const { signal } = listeners;
  doc.documentElement.dataset.touch = '';
  doc.body.dataset.rotate = inputText.touch.rotate;
  doc
    .querySelector('meta[name="viewport"]')
    ?.setAttribute(
      'content',
      'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover',
    );
  const enter = async (): Promise<void> => {
    const root = doc.documentElement;
    if (doc.fullscreenElement || !root.requestFullscreen) return;
    try {
      await root.requestFullscreen({ navigationUI: 'hide' });
      await (win.screen.orientation as LockableOrientation | undefined)?.lock?.(
        'landscape',
      );
    } catch {
      // iPhone i część przeglądarek nie mają pełnego ekranu ani blokady obrotu; gra działa w oknie.
    }
  };
  if (!win.navigator.webdriver)
    win.addEventListener('touchend', () => void enter(), {
      once: true,
      signal,
    });
  const portrait = win.matchMedia?.('(orientation: portrait)');
  portrait?.addEventListener?.(
    'change',
    (event) => {
      if (event.matches) onPortrait?.();
    },
    { signal },
  );
  // Safari na iOS pomija user-scalable; bez tego dwa kciuki na ekranie powiększałyby stronę.
  doc.addEventListener('gesturestart', (event) => event.preventDefault(), {
    signal,
  });
  return () => {
    listeners.abort();
    delete doc.documentElement.dataset.touch;
    delete doc.body.dataset.rotate;
  };
}
