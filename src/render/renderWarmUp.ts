import { tuning } from '../core/tuning';

/**
 * Rozgrzewka renderu: kompilacja shaderów i wysłanie tekstur na GPU, zanim zniknie ekran ładowania.
 * `cancelled()` zwraca true, gdy minął limit czasu: rozgrzewka ma wtedy zrezygnować z dalszej pracy.
 */
export type RenderWarmUp = (cancelled: () => boolean) => Promise<void>;

/** Czeka na wysłane tekstury i rysowanie rozgrzewki bez blokowania wątku UI. */
export async function finishWarmUpFrame(
  gl: WebGL2RenderingContext,
  cancelled: () => boolean,
): Promise<void> {
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!fence) return;
  try {
    gl.flush();
    while (
      !cancelled() &&
      gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED
    )
      await new Promise<void>((resolve) => setTimeout(resolve, 4));
  } finally {
    gl.deleteSync(fence);
  }
}

let current: RenderWarmUp | undefined;
let running = false;

/** Czy `main.ts` zarejestrował rozgrzewkę (jest prawdziwy renderer). */
export function renderWarmUpActive(): boolean {
  return current !== undefined;
}

/** `main.ts` rejestruje rozgrzewkę swojego pipeline'u; `undefined` ją wyłącza (testy, sprzątanie). */
export function setRenderWarmUp(value: RenderWarmUp | undefined): void {
  current = value;
}

/** Trwa rozgrzewka za ekranem ładowania: zwykłe klatki wymusiłyby kompilację, na którą ona czeka w tle. */
export function renderWarmingUp(): boolean {
  return running;
}

/**
 * Sceny wołają ją, gdy cała zawartość jest zbudowana, a ekran ładowania jeszcze zasłania obraz
 * (`main.ts` po `init()`, `RunScene` po `room.init()`). Bez zarejestrowanego renderera (Vitest,
 * `?scenes=1`) jest pusta. Trwa najwyżej `tuning.ui.renderWarmUpTimeoutMs`: wiszące kompilowanie
 * shaderów nie może zablokować wejścia do gry.
 */
export async function warmUpRender(
  timeoutMs: number = tuning.ui.renderWarmUpTimeoutMs,
): Promise<void> {
  const warm = current;
  if (!warm) return;
  let cancelled = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(() => {
      cancelled = true;
      console.warn(`Rozgrzewka renderu przekroczyła ${timeoutMs} ms.`);
      resolve();
    }, timeoutMs);
  });
  running = true;
  try {
    await Promise.race([warm(() => cancelled), timeout]);
  } finally {
    running = false;
    clearTimeout(timer);
  }
}
