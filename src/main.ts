import { openReplay, replayHeader, ReplaySession } from './ui/replaySession';
import copy from './data/ui/gameplay.pl.json';
import StatsPanel from 'stats.js';
import { format, getLanguage, languageKey } from './core/i18n';
import { EventBus } from './core/events';
import { Rng } from './core/rng';
import { GameLoop } from './core/loop';
import { FeelSystem } from './core/feel';
import { Input } from './core/input';
import { Rumble } from './core/input/rumble';
import { tuning, createTuningGui } from './core/tuning';
import { applyLookPreset } from './render/lookPresets';
import type { GameContext } from './core/context';
import { scenes, type Scene as GameScene } from './scenes';
import { loadMetaManager } from './progression/metaSave';
import { sceneCores } from './progression/coreEquipment';
import { defaultCommands as commands } from './ui/debugCommands';
import { createDebugConsole } from './ui/debugConsole';
import { createBugShot, type BugShotHooks } from './ui/bugShot';
import { createSceneMenu } from './ui/sceneMenu';
import { MainMenu } from './ui/mainMenu';
import { ChallengeHistoryScreen } from './ui/challengeHistory';
import { PauseMenu } from './ui/pauseMenu';
import { PHOTO_ACTIVE_CLASS, PhotoMode } from './ui/photoMode';
import { MapTestScreen } from './ui/mapTestScreen';
import { SettingsScreen } from './ui/settingsScreen';
import type { RunState } from './core/runTypes';
import { missionCatalog } from './world/missionCatalog';
import { speedrun } from './world/speedrun';
import rematchData from './data/modes/rematch.json';
import { runIdleClock } from './ui/idleClockHost';
import { AudioSystem } from './audio/audioSystem';
import { loadSfx } from './audio/sfxSchema';
import { MusicSystem, fetchTrack } from './audio/music';
import { startMenuMusic } from './audio/menuMusic';
import { MusicDirector } from './audio/musicDirector';
import { ALL_MUSIC_LOOPS, loadMusic } from './audio/musicSchema';
import type { MusicState } from './audio/musicSchema';
import sfxData from './data/audio/sfx.json';
import musicData from './data/audio/music.json';
import uiText from './data/ui/ui.pl.json';
import {
  createIndexedDbSaveStore,
  loadSettings,
  saveSettings,
} from './core/save';
import { settled } from './core/settled';
import { currentWeek, validWeek, weeklyChallenge } from './world/weekly';
import { freeplayUnlocked } from './core/endlessSave';
import { setDifficultyOverride } from './world/difficulty';
import { applyQuality, setResolutionScale } from './render/quality';
import { AutoResolution } from './render/autoResolution';
import {
  finishWarmUpFrame,
  renderWarmingUp,
  setRenderWarmUp,
  warmUpRender,
} from './render/renderWarmUp';
import {
  LITE_MAX_STEPS_PER_FRAME,
  LITE_PIXEL_RATIO,
  configureFx,
  getLiteFx,
  preserveLiteFx,
} from './render/fxMode';
import { FrameProfiler, setFrameProfiler } from './render/frameProfiler';
import { RenderInfoProbe } from './render/renderInfo';
import { readSplashAct, showBootSplash } from './ui/bootSplash';
import type { BootSplash } from './ui/bootSplash';
import { showStartError } from './ui/startError';
import { bindInputGlyphs, setInputHint } from './ui/inputGlyphs';
import { isLockedModeRequest } from './world/lockedModes';
import { applyUiSettings } from './ui/theme/applySettings';
import { getTouchMode } from './core/input/touchDevice';
import { prepareMobileScreen } from './core/input/mobileScreen';
import { TouchControls } from './ui/touchControls';
import { uiSounds } from './audio/uiSounds';
import {
  isNavigationButton,
  bindKeyboardNavigation,
  PadNavigation,
  padScope,
} from './ui/padNavigation';
import { SoundCaptions } from './ui/soundCaptions';
import { threatPosition } from './ui/threatIndicator';
import './ui/styles.css';

document.documentElement.lang = getLanguage();
if (new URLSearchParams(location.search).has('lang')) {
  try {
    localStorage.setItem(languageKey, getLanguage());
  } catch {
    // Bieżąca strona korzysta z parametru również przy zablokowanym zapisie.
  }
}
import './ui/pointerLockHint.css';

let bootSplash: BootSplash | undefined;

function pollPadFrames(update: (dt: number) => void): () => void {
  let last = performance.now();
  let request = requestAnimationFrame(function frame(now) {
    update(Math.max(0, now - last) / 1000);
    last = now;
    request = requestAnimationFrame(frame);
  });
  return () => cancelAnimationFrame(request);
}

const touchSettings = (): { sensitivity: number; invertY: boolean } => {
  const { mouseSensitivity, invertY } = loadSettings();
  return { sensitivity: mouseSensitivity, invertY };
};

async function main(): Promise<void> {
  const app = document.querySelector<HTMLDivElement>('#app');
  if (!app) throw new Error('Brak elementu aplikacji.');
  const bus = new EventBus();
  const glyphsOff = bindInputGlyphs(bus);
  const touchMode = getTouchMode();
  // Przed sceną: HUD i minimapa dobierają rozmiar już przy tworzeniu.
  let onPortrait = (): void => undefined;
  const screenOff =
    touchMode === 'off' ? undefined : prepareMobileScreen(() => onPortrait());
  const unbindKeyboard = bindKeyboardNavigation(document);
  const navigation = new PadNavigation();
  const archiveStore = createIndexedDbSaveStore();
  const playback = await openReplay(
    new URLSearchParams(location.search),
    archiveStore.replays!,
  );
  if (!playback) runIdleClock();
  const params = new URLSearchParams(location.search);
  setDifficultyOverride(params.get('difficulty'));
  // Decyzja właściciela 18.11: nowy gracz startuje na Trudnym (Normalny ≈ dawna gra).
  // Automaty (webdriver) zostają na Normalnym — testy e2e pilnują jego liczb.
  if (loadSettings().difficulty === undefined && !navigator.webdriver)
    saveSettings({
      ...loadSettings(),
      difficulty: 'hard',
      ...(touchMode === 'off' ? {} : { quality: 'low' as const }),
    });
  applyLookPreset(location.search);
  if (params.get('fxaa') === '1') tuning.grading.fxaa = 1;
  configureFx(params);
  applyUiSettings(loadSettings());
  uiSounds();
  const requested = params.get('scene');
  if (
    requested === 'run' &&
    params.get('continue') !== '1' &&
    missionCatalog.get(params.get('mission') ?? '')?.level
  ) {
    params.set('scene', 'mission');
    location.replace(`?${params}`);
    return;
  }
  if (isLockedModeRequest(params)) {
    params.set('scene', 'hub');
    params.delete('mode');
    location.replace(`?${params}`);
    return;
  }
  // Odczyt meta-zapisu nie wstrzymuje startu; w fx=lite nakładka nie ma obrazu, więc go pomijamy.
  bootSplash = showBootSplash(
    params,
    requested,
    getLiteFx() ? 1 : readSplashAct(),
  );
  const debug =
    !!playback || import.meta.env.DEV || params.get('debug') === '1';
  if (requested === null) {
    const input = new Input(app, undefined, {
      bus,
      settings: () => loadSettings().gamepad,
      keyboardActions: false,
      touch: { mode: touchMode, settings: touchSettings },
    });
    const stopPolling = pollPadFrames((dt) => {
      input.update(dt, false);
      navigation.update(
        input.activeDevice.device === 'gamepad' ? input.padFrame : null,
        dt,
      );
    });
    const disposePad = (): void => {
      unbindKeyboard();
      stopPolling();
      input.dispose();
      glyphsOff();
    };
    window.addEventListener('pagehide', disposePad, { once: true });
    import.meta.hot?.dispose(disposePad);
    if (debug && params.get('scenes') === '1') {
      const sceneParams = new URLSearchParams(params);
      sceneParams.delete('scenes');
      createSceneMenu(app, Object.keys(scenes), sceneParams);
      bootSplash.dismiss();
    } else if (params.get('maps') === '1') {
      // TODO: tymczasowa zakładka „Testy map” — usunąć po audycie map.
      const screen = new MapTestScreen(app, params);
      window.addEventListener('pagehide', () => screen.dispose(), {
        once: true,
      });
      await screen.ready;
      bootSplash.dismiss();
    } else {
      const music =
        getLiteFx() || navigator.webdriver ? undefined : startMenuMusic();
      const menu = params.has('daily')
        ? new ChallengeHistoryScreen(app, params)
        : new MainMenu({ root: app, params, debug });
      const dispose = (): void => {
        menu.dispose();
        music?.();
      };
      window.addEventListener('pagehide', dispose, { once: true });
      import.meta.hot?.dispose(dispose);
      await menu.ready;
      bootSplash.dismiss();
    }
    return;
  }
  if ((requested === 'freeplay' || requested === 'weekly') && !debug) {
    const saved = await createIndexedDbSaveStore().loadMeta();
    if (!freeplayUnlocked(saved?.meta.campaign.completed ?? [])) {
      params.set('scene', 'hub');
      location.replace(`?${params}`);
      return;
    }
  }
  if (requested === 'rematch' && !debug) {
    const saved = await createIndexedDbSaveStore().loadMeta();
    if (!saved?.meta.achievements.unlocked.includes(rematchData.unlock)) {
      params.set('scene', 'hub');
      location.replace(`?${params}`);
      return;
    }
  }
  const sceneId = requested;
  const loadScene = Object.hasOwn(scenes, sceneId)
    ? scenes[sceneId]
    : undefined;
  if (!loadScene) {
    const message = document.createElement('p');
    message.className = 'scene-error';
    message.textContent = `Nieznana scena: ${sceneId}. Dostępne sceny: ${Object.keys(scenes).join(', ')}.`;
    app.append(message);
    bootSplash.dismiss();
    return;
  }
  // Scena, three i potok renderu to osobne chunki: pobierają się pod ekranem startowym, menu ich nie ładuje.
  // Tu tylko pobranie; scena powstaje niżej, po rendererze, jakości i kamerze (kolejność sprzed podziału paczki).
  const [
    createScene,
    { PerspectiveCamera, Scene: ThreeScene, Texture, WebGLRenderer },
    { createRenderPipeline },
    probeModule,
  ] = await Promise.all([
    loadScene(),
    import('three'),
    import('./render/outline'),
    debug ? import('./render/viewProbe') : undefined,
  ]);
  bootSplash?.setProgress(0.35);
  const seed =
    playback?.header.seed ??
    (sceneId === 'weekly'
      ? weeklyChallenge(currentWeek(debug)).key
      : (params.get('seed') ??
        (sceneId === 'arena-mutators'
          ? new Date().toISOString().slice(0, 10)
          : Array.from(crypto.getRandomValues(new Uint32Array(4)), (value) =>
              value.toString(16),
            ).join('-'))));
  Texture.DEFAULT_ANISOTROPY =
    tuning.quality[loadSettings().quality].textureAnisotropy;
  const renderer = new WebGLRenderer({ antialias: !getLiteFx() });
  let bugShot: BugShotHooks | undefined;
  renderer.setPixelRatio(
    getLiteFx() ? LITE_PIXEL_RATIO : window.devicePixelRatio,
  );
  renderer.domElement.tabIndex = 0;
  renderer.domElement.className = 'game-canvas';
  renderer.domElement.setAttribute('aria-label', copy.sceneLabel);
  app.append(renderer.domElement);
  const pipeline = createRenderPipeline(renderer);
  const profiler = debug ? new FrameProfiler(renderer) : undefined;
  setFrameProfiler(profiler);
  const renderInfo = debug ? new RenderInfoProbe(renderer) : undefined;
  // Automat testowy ma stałą rozdzielczość (zrzuty, pomiary); `autoRes=1` włącza ją mimo to.
  const autoResolutionAllowed =
    !getLiteFx() && (!navigator.webdriver || params.get('autoRes') === '1');
  let autoResolution: AutoResolution | undefined;
  const updateQuality = (): void => {
    const settings = loadSettings();
    if (!autoResolutionAllowed || settings.autoResolution === false)
      autoResolution = undefined;
    else autoResolution ??= new AutoResolution(tuning.autoResolution);
    // Zdjęcie powstaje w pełnej rozdzielczości płótna.
    setResolutionScale(
      document.body.classList.contains(PHOTO_ACTIVE_CLASS)
        ? 1
        : (autoResolution?.scale ?? 1),
    );
    applyQuality(settings.quality, {
      renderer,
      pipeline,
      width: window.innerWidth,
      height: window.innerHeight,
      devicePixelRatio: window.devicePixelRatio,
      touch: touchMode !== 'off',
    });
  };
  updateQuality();
  const three = new ThreeScene();
  const camera = new PerspectiveCamera(
    tuning.camera.fov,
    1,
    tuning.horizon.legacyNearM,
    tuning.horizon.legacyFarM,
  );
  camera.position.set(8, 6, 10);
  camera.lookAt(0, 2, 0);
  const header =
    playback?.header ??
    (await replayHeader(archiveStore, sceneId, seed, params));
  const scene: GameScene =
    playback?.header.bot && sceneId === 'mission'
      ? new (await import('./scenes/mission')).MissionScene({
          loadModels: false,
          peaceful: playback.header.bot.peaceful,
        })
      : createScene();
  const replay = new ReplaySession(
    header,
    playback,
    archiveStore.replays!,
    bus,
    (name) => scene.query?.(name),
  );
  const settings = loadSettings();
  tuning.camera.fov = settings.fov;
  const input = new Input(renderer.domElement, () => settings.bindings, {
    bus,
    settings: () => settings.gamepad,
    accessibility: () => settings.accessibility,
    keyboardActions: !playback,
    touch: { mode: touchMode, settings: touchSettings },
  });
  const rumble = new Rumble(
    bus,
    () =>
      input.activeDevice.device === 'gamepad' ? input.padFrame?.pad : undefined,
    () => settings.gamepad,
    tuning.gamepad.rumble,
    () => camera.position,
  );
  pipeline.bindEvents(bus);
  const stats =
    debug && params.get('stats') !== '0' ? new StatsPanel() : undefined;
  let touchControls: TouchControls | undefined;
  const loop = new GameLoop(
    {
      beforeFrame: (frameDt) => {
        if (replay.playback) return;
        let scope: HTMLElement | undefined;
        input.update(frameDt, () => {
          scope = padScope();
          return !loop.paused && !scope;
        });
        const frame =
          input.activeDevice.device === 'gamepad' ? input.padFrame : null;
        const pauseButton = input.padPauseButton;
        if (
          frame &&
          scope?.matches('.pause-menu') &&
          (frame.pressed.has(9) ||
            (pauseButton !== undefined && !isNavigationButton(pauseButton)))
        ) {
          resume();
          return;
        }
        if (pauseButton !== undefined && !scope) {
          pause();
          return;
        }
        navigation.update(frame, frameDt, scope ?? null);
        if (touchControls) {
          const touching = input.activeDevice.device === 'touch';
          touchControls.update(
            touching && !loop.paused && !padScope() && !ownsInterface(),
            frameDt,
          );
        }
      },
      step: (dt) => {
        profiler?.begin('step');
        try {
          replay.advance(
            dt,
            feel.playerDt(dt),
            () => input.snapshot(),
            (stepDt, snapshot) => scene.step(stepDt, snapshot),
          );
        } finally {
          profiler?.end();
        }
      },
      render: (alpha, frameDt) => {
        replay.render();
        syncAudioPause();
        if (loop.paused) autoResolution?.interrupt();
        else if (autoResolution?.frame(frameDt * 1000)) updateQuality();
        stats?.begin();
        if (camera.fov !== tuning.camera.fov) {
          camera.fov = tuning.camera.fov;
          camera.updateProjectionMatrix();
        }
        soundCaptions.render();
        feel.update(frameDt);
        profiler?.begin('sceneRender');
        try {
          const photoPose = photoMode.update(
            frameDt,
            input.activeDevice.device === 'gamepad' ? input.padFrame : null,
          );
          // W trybie foto czas świata stoi: deszcz, iskry i animacje zostają w kadrze.
          scene.render(alpha, photoPose ? 0 : frameDt, photoPose);
          if (photoPose) photoMode.frame(camera, three);
          audio.updateVoices(
            loop.paused ||
              (scene.id === 'mission' && scene.query?.('screen') !== 'playing'),
          );
        } finally {
          profiler?.end();
        }
        renderInfo?.beginFrame();
        profiler?.begin('pipeline');
        try {
          if (!renderWarmingUp()) pipeline.render(three, camera, frameDt);
          bugShot?.afterRender();
          if (!renderWarmingUp()) photoMode.afterRender();
        } finally {
          profiler?.end();
          renderInfo?.endFrame();
          profiler?.endFrame(three, frameDt);
        }
        stats?.end();
      },
    },
    getLiteFx() ? { maxStepsPerFrame: LITE_MAX_STEPS_PER_FRAME } : {},
  );
  // Dźwięk przed sceną: musi usłyszeć entity_spawned gracza z init() sceny.
  const soundCaptions = new SoundCaptions(
    bus,
    () => settings.accessibility.soundCaptions,
    (id) => threatPosition(bus, id),
    () => ({ position: camera.position, yaw: camera.rotation.y }),
  );
  let audioContext: AudioContext | null = null;
  const audio = new AudioSystem(bus, loadSfx(sfxData), {
    createContext: () => {
      audioContext =
        typeof AudioContext === 'undefined' ? null : new AudioContext();
      return audioContext;
    },
    tuning,
    masterVolume: () => settings.masterVolume,
    sfxVolume: () => settings.sfxVolume,
    deferAmbienceUntilPrepared: scene.id === 'mission' || scene.id === 'hub',
    scope: scene.id === 'hub' ? 'hub' : 'mission',
    onCue: (sound, point, actor) => soundCaptions.show(sound, point, actor),
    locate: (id) => threatPosition(bus, id),
    listener: () => ({ position: camera.position, yaw: camera.rotation.y }),
  });
  let audioPaused = false;
  const syncAudioPause = (): void => {
    if (loop.paused && !audioPaused && audioContext) {
      audioPaused = true;
      void audioContext.suspend().catch(() => undefined);
    } else if (!loop.paused && audioPaused && audioContext) {
      audioPaused = false;
      void audioContext.resume().catch(() => undefined);
    }
  };
  const unlockAudio = (): void => {
    if (!loop.paused)
      void audio
        .getContext()
        ?.resume()
        .catch(() => undefined);
  };
  const unlockEvents = ['pointerdown', 'keydown', 'touchend'] as const;
  for (const event of unlockEvents) window.addEventListener(event, unlockAudio);
  // Muzyka (S7-02): ten sam AudioContext; wyłączona w fx=lite i pod automatem (webdriver).
  const musicEnabled = !getLiteFx() && !navigator.webdriver;
  const musicClock = (): number => audioContext?.currentTime ?? 0;
  let director: MusicDirector | undefined;
  const music = musicEnabled
    ? new MusicSystem(loadMusic(musicData), {
        getContext: () => audio.getContext(),
        tuning,
        masterVolume: () => settings.masterVolume,
        musicVolume: () => settings.musicVolume,
        seed: `${seed}:music`,
        onTick: () => {
          director?.poll();
          music?.setMuffled(director?.muffledAt(camera.position) ?? 0);
        },
        loadTrack: fetchTrack,
      })
    : undefined;
  if (music)
    director = new MusicDirector(bus, {
      now: musicClock,
      onState: (state) => music.setState(state),
      onDuck: (active) => music.setRadioActive(active),
      onNext: (id) => music.preload(id),
    });
  const ctx: GameContext = {
    // Wywoływane w geście użytkownika (np. „Jeszcze raz”): zdejmuje pauzę i przechwytuje mysz.
    resume: () => resume(),
    input,
    bus,
    audio,
    replayChoices: replay.choices,
    attemptStartedAt: header.startedAt,
    replayWeek: sceneId === 'weekly' ? seed.replace(/^weekly:/, '') : undefined,
    rng: new Rng(seed),
    loop,
    tuning,
    debug: playback?.header.debug ?? debug,
    camera,
    commands,
  };
  const cores = sceneCores(ctx);
  const savedEquipment = await loadMetaManager(createIndexedDbSaveStore());
  cores.load(savedEquipment.loadout().cores);
  const resize = (): void => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    pipeline.setSize(window.innerWidth, window.innerHeight);
  };
  // Rozmiar przed init(): rozgrzewka renderu (niżej i w scenach z własnym ekranem ładowania)
  // alokuje cele pipeline'u od razu w docelowym rozmiarze.
  resize();
  // Tryb lite (testy na rendererze programowym) nie rozgrzewa: nakładka i tak nie ma obrazu.
  if (!getLiteFx())
    setRenderWarmUp(async (cancelled) => {
      await pipeline.warmUp(three, camera, cancelled);
      if (scene.id === 'mission' && !cancelled()) {
        // Po pierwszym rysowaniu kolejne zdekodowane mapy trafią do widoku startowego.
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => resolve()),
        );
        if (cancelled()) return;
        pipeline.render(three, camera, 0);
        await finishWarmUpFrame(
          renderer.getContext() as WebGL2RenderingContext,
          cancelled,
        );
      }
    });
  const stopLoadingPoll = pollPadFrames((dt) => input.update(dt, false));
  bootSplash?.setProgress(0.55);
  let preparedAudio: Promise<void> | undefined;
  try {
    await scene.init(ctx, three);
    if (scene.id === 'mission') {
      scene.render(1, 0);
      preparedAudio = audio.prepareAmbience();
    }
    bootSplash?.setProgress(0.8);
    window.addEventListener('resize', resize);
  } finally {
    stopLoadingPoll();
  }
  const warmed = Promise.all([
    warmUpRender().catch((error: unknown) =>
      console.warn('Rozgrzewka renderu nie powiodła się.', error),
    ),
    preparedAudio,
  ]);
  const hint = document.createElement('p');
  hint.className = 'hint';
  const keyboardHint = debug
    ? format(copy.pointerDebug, { scene: scene.id })
    : copy.pointer;
  const padHint = debug ? format(copy.pad, { scene: scene.id }) : copy.padPause;
  setInputHint(hint, keyboardHint, padHint);
  const hintOff = bus.on('input:deviceChanged', ({ device }) => {
    if (device === 'keyboardMouse' && !input.pointerLocked)
      setInputHint(hint, keyboardHint, padHint);
  });
  if (!playback) app.append(hint);
  const ownsInterface = (): boolean =>
    document.querySelector(
      '.run-screen:not([hidden]):not([data-loading]), .hub-screen:not([hidden]), .build-select:not([hidden]), .hud__death:not([hidden]), [data-mission-summary][open], [data-speedrun-summary][open], [data-rematch-summary][open], [data-mission-debrief][open], [data-hideout-report][open], dialog.klaser[open], dialog.chronicle[open]',
    ) !== null;
  /** Próba spella ze sklepu Seweryna: wraca się pod jego warsztat. */
  const spellTrial = scene.id === 'spell-test' && params.get('trial') === '1';
  const canReturnToHub = (): boolean =>
    scene.id === 'mission' ||
    scene.id === 'range' ||
    spellTrial ||
    scene.id === 'endless' ||
    scene.id === 'freeplay' ||
    scene.id === 'weekly' ||
    scene.id === 'rematch' ||
    (scene.id === 'run' &&
      (scene.query?.('runState') as RunState | undefined)?.loadoutId ===
        'custom');
  /** Zmiana strony przerywa trwające zapisy, więc scena najpierw je kończy. */
  const leaveTo = (url: string): void => {
    void settled(
      scene.beforeLeave?.() ?? Promise.resolve(),
      tuning.run.rewardSaveTimeoutS,
    ).then(() => location.assign(url));
  };
  const returnToHub = (): void => {
    const query = new URLSearchParams({ scene: 'hub' });
    if (spellTrial) query.set('at', 'mentor');
    if (params.get('debug') === '1') query.set('debug', '1');
    preserveLiteFx(params, query);
    leaveTo(`/?${query}`);
  };
  const buildBar = document.querySelector('.build-select__bar');
  if (buildBar && canReturnToHub()) {
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'ui-button ui-interactive';
    back.textContent = uiText.leave.hub.confirm;
    back.dataset.padBack = '';
    back.addEventListener('click', returnToHub);
    buildBar.append(back);
  }
  const settingsScreen = new SettingsScreen(
    settings,
    () => {
      input.clear();
      if (!settings.gamepad.vibration || !settings.gamepad.vibrationStrength)
        rumble.stop();
      updateQuality();
      tuning.camera.fov = settings.fov;
      audio.updateVolume();
      if (!settings.flashes) {
        pipeline.fxState.damage = 0;
        document
          .querySelectorAll<HTMLElement>('.hud__damage')
          .forEach((node) => {
            node.hidden = true;
          });
      }
    },
    () => showPauseMenu(),
  );
  const photoAvailable = (): boolean => !replay.playback && !!scene.photo?.();
  const showPauseMenu = (): void =>
    pauseMenu.show(canReturnToHub(), photoAvailable());
  const openPhotoMode = (): void => {
    const host = scene.photo?.();
    if (!host) return;
    pauseMenu.hide();
    photoMode.open(host, camera);
    updateQuality();
  };
  const photoMode = new PhotoMode({
    canvas: renderer.domElement,
    tuning,
    sceneId: () => scene.id,
    onClose: () => {
      updateQuality();
      showPauseMenu();
    },
  });
  const pauseMenu: PauseMenu = new PauseMenu({
    replay: debug ? (args) => replay.command(args) : undefined,
    infoProvider: () => ({
      seed: (scene.query?.('runState') as RunState | undefined)?.seed ?? seed,
      scene: scene.id,
    }),
    resume: () => resume(),
    settings: () => {
      pauseMenu.hide();
      settingsScreen.show();
    },
    photo: openPhotoMode,
    hub: returnToHub,
    freeReturn: spellTrial,
    // TODO: powrót do listy „Testy map” (tymczasowe, do usunięcia po audycie map).
    menu: () => leaveTo(scene.id === 'map-walk' ? '/?maps=1' : '/'),
  });
  const pause = (): void => {
    loop.paused = true;
    syncAudioPause();
    input.clear();
    if (
      (!replay.playback && ownsInterface()) ||
      settingsScreen.visible ||
      pauseMenu.visible ||
      photoMode.visible
    )
      return;
    showPauseMenu();
    if (input.pointerLocked) document.exitPointerLock();
  };
  const focusOff = input.onFocusLost(pause);
  onPortrait = () => {
    if (!loop.paused && !ownsInterface()) pause();
  };
  if (touchMode !== 'off' && !playback)
    // Esc zamiast wprost pause(): ta sama droga pomija przerywnik i kończy rozmowę.
    touchControls = new TouchControls(input, () =>
      window.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Escape',
          code: 'Escape',
          bubbles: true,
          cancelable: true,
        }),
      ),
    );
  const pauseKey = (event: KeyboardEvent): void => {
    if (
      event.code !== 'Escape' ||
      event.repeat ||
      (!event.isTrusted && input.activeDevice.device === 'gamepad') ||
      settingsScreen.visible ||
      pauseMenu.visible ||
      photoMode.visible ||
      (!replay.playback && ownsInterface()) ||
      padScope()?.matches('.hub-map, .sector-map, .mission-dialogue-player')
    )
      return;
    if (document.querySelector('.debug-console:not([hidden])')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    pause();
  };
  window.addEventListener('keydown', pauseKey, true);
  const resume = (): void => {
    // Tryb foto wychodzi tylko przez menu pauzy.
    if (document.hidden || photoMode.visible) return;
    pauseMenu.hide();
    loop.paused = false;
    syncAudioPause();
    unlockAudio();
    if (!replay.playback) input.requestPointerLock();
    if (input.activeDevice.device === 'keyboardMouse')
      setInputHint(
        hint,
        debug ? format(copy.consoleHint, { scene: scene.id }) : '',
        padHint,
      );
  };
  renderer.domElement.addEventListener('click', resume);
  const feel = new FeelSystem(bus, loop, tuning);
  ctx.feel = playback
    ? {
        playerDt: (dt) => replay.playerDt ?? dt,
        get focusActive() {
          return feel.focusActive;
        },
      }
    : feel;
  const gui = debug && !playback ? createTuningGui() : undefined;
  if (stats) document.body.append(stats.dom);
  const builtinOff = [
    commands.register('core', 'core <blade|power> <id|none>', (args) =>
      cores.command(args),
    ),
    commands.register(
      'replay',
      'replay record|stop|export|load|play|speed',
      (args) => replay.command(args),
    ),
    commands.register('help', 'help', () => commands.help()),
    commands.register('seed', 'seed', () => seed),
    commands.register('reset', 'reset', () => {
      scene.reset?.();
      return 'Scena zresetowana.';
    }),
    commands.register(
      'fx',
      'fx <damage|focus|off> — impuls kompozycji',
      (args) => {
        const mode = args[0];
        if (mode === 'damage') pipeline.fxState.hit(1);
        else if (mode === 'focus') pipeline.fxState.focusActive = true;
        else if (mode === 'off') pipeline.fxState.reset();
        else return 'Użycie: fx <damage|focus|off>';
        return `fx: ${mode}`;
      },
    ),
    commands.register(
      'music',
      'music <pętla|off|auto> — wymuś muzykę',
      (args) => {
        const mode = args[0];
        if (!music || !director)
          return 'Muzyka wyłączona (fx=lite / webdriver).';
        if (
          args.length !== 1 ||
          ![...ALL_MUSIC_LOOPS, 'off', 'auto'].includes(mode ?? '')
        )
          return 'Użycie: music <pętla|off|auto>';
        director.setOverride(mode === 'auto' ? null : (mode as MusicState));
        return `Muzyka: ${mode} (gra: ${music.playing ?? 'cisza'})`;
      },
    ),
    ...(['timescale', 'hitstop'] as const).map((name) =>
      commands.register(
        name,
        name === 'timescale' ? 'timescale <n>' : 'hitstop <ms>',
        (args) => {
          const value = Number(args[0]);
          if (args.length !== 1 || !Number.isFinite(value) || value < 0)
            return 'Podaj skończoną liczbę nieujemną.';
          if (name === 'timescale') {
            feel.baseTimeScale = value;
            return `Skala czasu: ${value}`;
          }
          bus.emit('hitstop', { ms: value });
          return `Hitstop: ${value} ms`;
        },
      ),
    ),
  ];
  if (scene.id !== 'run' && scene.id !== 'mission')
    builtinOff.push(
      commands.register('mission start', 'mission start m01-maszty', (args) => {
        if (args.length !== 1 || !missionCatalog.get(args[0] ?? '')?.level)
          return 'Nieznana misja liniowa.';
        const target = new URLSearchParams({
          scene: 'mission',
          mission: args[0]!,
          debug: '1',
        });
        preserveLiteFx(params, target);
        location.assign(`/?${target}`);
        return 'Start misji.';
      }),
    );
  if (debug)
    builtinOff.push(
      commands.register('speedrun', 'speedrun <missionId>', ([id]) => {
        if (!missionCatalog.get(id ?? '')?.level) return 'Nieznana misja.';
        if (!Object.hasOwn(speedrun.missions, id!))
          return 'Tryb Na czas jest niedostępny dla tej misji.';
        const target = new URLSearchParams({
          scene: 'mission',
          mission: id!,
          speedrun: '1',
          debug: '1',
        });
        preserveLiteFx(params, target);
        location.assign('?' + target);
        return 'Start próby.';
      }),
      commands.register('weekly week', 'weekly week <YYYY-Www>', ([week]) => {
        if (!week || !validWeek(week)) return 'Niepoprawny tydzień ISO.';
        sessionStorage.setItem('weeklyWeek', week);
        location.reload();
        return week;
      }),
    );
  const command = (line: string): string =>
    replay.playback && !/^replay(?:\s|$)/i.test(line.trim())
      ? 'Podczas odtwarzania dostępne są polecenia replay.'
      : commands.execute(line);
  if (profiler) {
    builtinOff.push(
      commands.register(
        'profile',
        'profile <on|off> — profiler klatki',
        (args) => {
          if (args.length !== 1 || (args[0] !== 'on' && args[0] !== 'off'))
            return 'Użycie: profile <on|off>';
          profiler.setEnabled(args[0] === 'on');
          return `Profiler: ${args[0]}`;
        },
      ),
    );
  }
  const disposeConsole = debug ? createDebugConsole(command) : undefined;
  if (debug) {
    const params = new URLSearchParams(location.search);
    bugShot = createBugShot(
      renderer.domElement,
      camera,
      () => {
        const room = scene.query?.('room');
        return (
          params.get('map') ??
          params.get('room') ??
          (typeof room === 'string' ? room : scene.id)
        );
      },
      () => scene.id,
    );
  }
  document.body.getBoundingClientRect();
  await warmed;
  if (preparedAudio)
    audio.updateAmbience(loop.paused || scene.query?.('screen') !== 'playing');
  bootSplash?.setProgress(0.95);
  if (debug) {
    const viewProbe = probeModule?.createViewProbe(three, camera, renderer);
    window.__neoryder = Object.freeze({
      tick: () => loop.tick,
      sceneId: () => scene.id,
      query: (name: string) =>
        name === 'viewProbe'
          ? viewProbe
          : name === 'replay'
            ? replay.status()
            : name === 'weekly'
              ? (scene.query?.('weekly') ?? weeklyChallenge(currentWeek(debug)))
              : name === 'cores'
                ? cores.selection
                : name === 'frameProfile'
                  ? profiler?.averages
                  : name === 'renderInfo'
                    ? renderInfo?.snapshot
                    : name === 'audioState'
                      ? audio.state
                      : name === 'audioLoops'
                        ? {
                            ambience: audio.activeAmbience,
                            voices: audio.activeVoiceLoops,
                          }
                        : name === 'lastSound'
                          ? audio.lastSound
                          : name === 'music'
                            ? {
                                state: director?.state,
                                playing: music?.playing ?? null,
                              }
                            : name === 'recentSounds'
                              ? [...audio.recentSounds]
                              : scene.query?.(name),
      command,
    });
  }
  if (scene.id !== 'run') bus.emit('run_started', { seed });
  bus.once('scene_loaded', () => bootSplash?.dismiss());
  bus.emit('scene_loaded', { sceneId: scene.id });
  if (document.hidden) pause();
  loop.start();
  let disposed = false;
  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    loop.stop();
    replay.dispose();
    profiler?.dispose();
    focusOff();
    window.removeEventListener('keydown', pauseKey, true);
    settingsScreen.dispose();
    pauseMenu.dispose();
    photoMode.dispose();
    feel.dispose();
    director?.dispose();
    music?.dispose();
    unbindKeyboard();
    soundCaptions.dispose();
    audio.dispose();
    for (const event of unlockEvents)
      window.removeEventListener(event, unlockAudio);
    touchControls?.dispose();
    screenOff?.();
    input.dispose();
    rumble.dispose();
    hintOff();
    glyphsOff();
    disposeConsole?.();
    bugShot?.dispose();
    gui?.destroy();
    stats?.dom.remove();
    renderer.domElement.removeEventListener('click', resume);
    window.removeEventListener('resize', resize);
    window.removeEventListener('pagehide', dispose);
    scene.dispose();
    for (const off of builtinOff) off();
    bus.clear();
    setRenderWarmUp(undefined);
    pipeline.dispose();
    renderer.dispose();
    app.replaceChildren();
    delete window.__neoryder;
  };
  import.meta.hot?.dispose(dispose);
  window.addEventListener('pagehide', dispose, { once: true });
}

void main().catch((error: unknown) => {
  console.error(error);
  bootSplash?.dismiss();
  showStartError(error);
});
