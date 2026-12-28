import type { Camera, Object3D } from 'three';
import { tuning } from '../../core/tuning';
import { getQuality } from '../quality';
import { getLiteFx } from '../fxMode';
import { AmbientFx } from '../../vfx/ambientFx';
import { Weather } from '../../vfx/weather';
import type {
  AmbientFxDef,
  CityLightDef,
  DecalDef,
  DecorDef,
  RainShelterDef,
  SignDef,
  SetPieceDefinition,
} from '../../world/dressingSchema';
import type { Theme } from '../themeSchema';
import { DecalRenderer } from './decals';
import lantern from '../../data/render/lanternString.json';
import {
  AtmosphericCones,
  buildAtmosphericConeDefs,
  LampCones,
  lampFixtures,
  lanternFixtures,
  lampLightDefs,
} from './lamps';
import { CityLights } from './lights';
import { SignRenderer } from './signs';
import { frameProfiler } from '../frameProfiler';
import type { AudioSystem } from '../../audio/audioSystem';
import { weatherDefinitions } from '../weatherSchema';
import { urbanUniforms } from '../urbanMaterials';
import { FusionReactor } from '../fusionReactor';
import { Searchlight } from './searchlight';
import { DepartureBoard } from './departureBoard';
import { LightShaft } from './lightShaft';
import { Mirror } from './mirror';
import { MovingModels, twinPieces } from './movingModels';
import { Shuttle } from './shuttle';
import { Spinner } from './spinner';
import { VoiceScreens } from './voiceScreen';
import type { VoiceTopic } from './modelVoice';
import { WaterSurface } from './waterSurface';
import { loadSettings } from '../../core/save';

export interface DressingLayout {
  setPieces?: readonly SetPieceDefinition[];
  weather?: string;
  signs?: readonly SignDef[];
  lights?: readonly CityLightDef[];
  decals?: readonly DecalDef[];
  ambientFx?: readonly AmbientFxDef[];
  rainShelters?: readonly RainShelterDef[];
  /** Najniższa podłoga opadu i efektów otoczenia; brak = `floorY` sceny. */
  weatherFloorY?: number;
  /** Latarnie z dekoracji dostają stożek światła i światło punktowe. */
  decor?: readonly DecorDef[];
  /**
   * Bryły układu (pokój/arena). Plama światła i stożek sięgają najwyższej płaskiej bryły pod źródłem.
   */
  blocks?: readonly {
    position: { x: number; y: number; z: number };
    size: { x: number; y: number; z: number };
    rotation?: { x: number; y: number; z: number } | undefined;
  }[];
}

/** Najwyższy płaski blok pod światłem. Jawne floorY ma pierwszeństwo. */
export function lightSpotFloors(
  defs: readonly CityLightDef[],
  floorY: number,
  blocks: DressingLayout['blocks'],
): number[] {
  return defs.map(({ position: p, floorY: override }) => {
    if (override !== undefined) return override;
    if (!blocks) return floorY;
    let best: number | undefined;
    for (const b of blocks) {
      if (b.rotation?.x || b.rotation?.z) continue;
      const yaw = b.rotation?.y ?? 0;
      const dx = p.x - b.position.x,
        dz = p.z - b.position.z;
      const x = dx * Math.cos(yaw) - dz * Math.sin(yaw);
      const z = dx * Math.sin(yaw) + dz * Math.cos(yaw);
      const top = b.position.y + b.size.y / 2;
      if (
        top <= p.y &&
        (best === undefined || top > best) &&
        Math.abs(x) <= b.size.x / 2 &&
        Math.abs(z) <= b.size.z / 2
      )
        best = top;
    }
    return best ?? floorY;
  });
}

/**
 * Oprawa miejska pokoju lub areny z danych układu: napisy, światła, naklejki, efekty
 * otoczenia i deszcz z motywu. Czas świata (Skupienie) z `step`, czas klatki z `render`.
 */
export class CityDressing {
  private readonly reactors: FusionReactor[] = [];
  private readonly metroPieces: (
    DepartureBoard | LightShaft | WaterSurface | Searchlight | Spinner | Mirror
  )[] = [];
  private readonly shuttles: Shuttle[] = [];
  private readonly movingModels?: MovingModels;
  /** Zegar linii ruchomych elementów z symulacji (`MovingPieces.time`); brak = czas świata. */
  lineTime?: (line: string | undefined) => number;
  private readonly voice?: VoiceScreens;
  private worldTimeS = 0;
  private renderTimeS = 0;
  private readonly signs?: SignRenderer;
  private readonly lights?: CityLights;
  private readonly lamps: LampCones[] = [];
  private readonly atmoCones?: AtmosphericCones;
  private readonly lanterns?: LampCones;
  private readonly decals?: DecalRenderer;
  private readonly ambient?: AmbientFx;
  weather?: Weather;
  weatherId?: string;
  private baseLighting?: Pick<
    typeof tuning.render,
    'hemiIntensity' | 'keyIntensity' | 'panoramaEnabled' | 'panoramaKind'
  >;
  private baseSkyHorizon = tuning.render.skyHorizon;
  private restoreWeather?: () => void;
  private worldDt = 0;
  private disposed = false;

  constructor(
    private readonly parent: Object3D,
    private readonly layout: DressingLayout,
    theme: Theme,
    private readonly floorY: number,
    private readonly seed: string,
    private readonly audio?: Pick<
      AudioSystem,
      'setAmbience' | 'updateAmbienceSource'
    > &
      Partial<Pick<AudioSystem, 'setFusionReactors' | 'updateAmbience'>>,
  ) {
    const roots: Object3D[] = [];
    const twins = twinPieces(layout.setPieces ?? []);
    const joined = new Set<SetPieceDefinition>(twins.flat());
    for (const def of layout.setPieces ?? []) {
      if (joined.has(def)) continue;
      if (def.kind === 'fusionReactor') {
        const reactor = new FusionReactor(def);
        this.reactors.push(reactor);
        roots.push(reactor.root);
      } else if (def.kind === 'shuttle') {
        const shuttle = new Shuttle(def);
        this.shuttles.push(shuttle);
        roots.push(shuttle.root);
      } else if (
        def.kind !== 'voiceScreen' &&
        def.kind !== 'conveyor' &&
        def.kind !== 'arm'
      ) {
        const piece =
          def.kind === 'departureBoard'
            ? new DepartureBoard(def)
            : def.kind === 'lightShaft'
              ? new LightShaft(def)
              : def.kind === 'searchlight'
                ? new Searchlight(def)
                : def.kind === 'spinner'
                  ? new Spinner(def)
                  : def.kind === 'mirror'
                    ? new Mirror(def)
                    : new WaterSurface(def);
        this.metroPieces.push(piece);
        roots.push(piece.root);
      }
    }
    const moving = (layout.setPieces ?? []).filter(
      (def) => def.kind === 'conveyor' || def.kind === 'arm',
    );
    if (moving.length || twins.length) {
      this.movingModels = new MovingModels(moving, twins);
      roots.push(this.movingModels.root);
    }
    const screens = (layout.setPieces ?? []).filter(
      (def) => def.kind === 'voiceScreen',
    );
    if (screens.length) {
      this.voice = new VoiceScreens(screens, `${seed}:voice`);
      roots.push(this.voice.root);
    }
    if (this.reactors.length)
      audio?.setFusionReactors?.(
        this.reactors.map((reactor) => reactor.root.position),
      );
    if (layout.signs?.length) {
      this.signs = new SignRenderer(
        layout.signs,
        `${seed}:signs`,
        undefined,
        layout.lights,
      );
      roots.push(this.signs.root);
    }
    const fixtures = lampFixtures(layout.decor);
    const lampDefs = lampLightDefs(fixtures);
    const reactorDefs = this.reactors.flatMap((reactor) => reactor.lightDefs);
    const lightDefs = [
      ...(layout.lights ?? []),
      ...lampDefs,
      ...reactorDefs,
    ];
    const floors = lightSpotFloors(lightDefs, floorY, layout.blocks);
    if (lightDefs.length) {
      this.lights = new CityLights(lightDefs, floors, `${seed}:lights`);
      roots.push(this.lights.root);
    }
    if (fixtures.length) this.lamps.push(new LampCones(fixtures));
    for (const lamps of this.lamps) roots.push(lamps.root);
    const coneDefs = buildAtmosphericConeDefs(
      lightDefs,
      floors,
      layout.signs,
      floorY,
      lampDefs.length + reactorDefs.length,
    );
    if (coneDefs.length) {
      this.atmoCones = new AtmosphericCones(coneDefs, `${seed}:cones`);
      roots.push(this.atmoCones.root);
    }
    const pendants = lanternFixtures(layout.decor);
    if (pendants.length) {
      this.lanterns = new LampCones(
        pendants,
        lantern.color,
        lantern.opacityScale,
      );
      roots.push(this.lanterns.root);
    }
    if (layout.decals?.length) {
      this.decals = new DecalRenderer(layout.decals);
      roots.push(this.decals.root);
    }
    if (layout.ambientFx?.length && !getLiteFx()) {
      this.ambient = new AmbientFx(
        layout.ambientFx,
        layout.weatherFloorY ?? floorY,
        `${seed}:ambient`,
      );
      roots.push(this.ambient.root);
    }
    if (theme.rain.enabled && !getLiteFx()) {
      this.weather = new Weather(
        theme.rain,
        layout.weatherFloorY ?? floorY,
        `${seed}:rain`,
        layout.rainShelters,
      );
      this.weather.stormEnabled = theme.rain.storm === true;
      roots.push(this.weather.root);
    }
    for (const root of roots) parent.add(root);
    if (layout.weather && !this.setWeather(layout.weather))
      throw new Error(`Nieznana pogoda: ${layout.weather}`);
  }

  setWeather(id: string): boolean {
    const profile = weatherDefinitions.get(id);
    if (!profile || this.disposed) return false;
    if (!this.restoreWeather) {
      const r = tuning.render;
      this.baseLighting = {
        hemiIntensity: r.hemiIntensity,
        keyIntensity: r.keyIntensity,
        panoramaEnabled: r.panoramaEnabled,
        panoramaKind: r.panoramaKind,
      };
      const previous = {
        ...this.baseLighting,
        skyHorizon: r.skyHorizon,
        fogColor: r.fogColor,
        heightFogDensity: r.heightFogDensity,
        heightFogFalloff: r.heightFogFalloff,
        fogStrength: r.fogStrength,
        fogNear: r.fogNear,
        fogFar: r.fogFar,
        reflectionStrength: r.reflectionStrength,
        reflectionPuddles: r.reflectionPuddles,
      };
      const gloss = urbanUniforms.weatherGloss.value;
      const snowCoverage = urbanUniforms.snowCoverage.value;
      const snowColor = urbanUniforms.snowColor.value.clone();
      this.baseSkyHorizon = r.skyHorizon;
      const flashColor = tuning.weather.skyFlashColor;
      const rootScene = this.rootScene();
      const previousRipples = rootScene?.userData.rainRippleAmount;
      this.restoreWeather = () => {
        Object.assign(tuning.render, previous);
        urbanUniforms.weatherGloss.value = gloss;
        urbanUniforms.snowCoverage.value = snowCoverage;
        urbanUniforms.snowColor.value.copy(snowColor);
        tuning.weather.skyFlashColor = flashColor;
        if (rootScene) {
          if (previousRipples === undefined)
            delete rootScene.userData.rainRippleAmount;
          else rootScene.userData.rainRippleAmount = previousRipples;
        }
        this.audio?.setAmbience(null);
      };
    }
    this.weatherId = id;
    if (!getLiteFx()) {
      if (!this.weather) {
        this.weather = new Weather(
          {},
          this.layout.weatherFloorY ?? this.floorY,
          `${this.seed}:rain`,
          this.layout.rainShelters,
        );
        this.parent.add(this.weather.root);
      }
      this.weather.setProfile(profile);
    }
    Object.assign(tuning.render, {
      ...(profile.lighting
        ? {
            ...profile.lighting,
            panoramaEnabled: Number(profile.lighting.panoramaEnabled),
          }
        : this.baseLighting),
      panoramaKind: profile.lighting?.panoramaKind ?? 'city',
      skyHorizon: profile.sky?.horizonColor ?? this.baseSkyHorizon,
      fogColor: profile.fog.color,
      heightFogDensity: profile.fog.density,
      heightFogFalloff: 1 / profile.fog.heightM,
      fogStrength: profile.fog.strength,
      fogNear: profile.fog.nearM,
      fogFar: profile.fog.farM,
      reflectionStrength: profile.surface.reflections,
      reflectionPuddles: profile.surface.puddles,
    });
    urbanUniforms.weatherGloss.value =
      profile.surface.gloss * tuning.weather.wetRoughnessScale;
    urbanUniforms.snowCoverage.value = profile.surface.snowCoverage;
    urbanUniforms.snowColor.value.set(profile.surface.snowColor);
    tuning.weather.skyFlashColor = profile.lightning.color;
    const rootScene = this.rootScene();
    if (rootScene) {
      const p = profile.precipitation;
      rootScene.userData.rainRippleAmount =
        p.kind === 'rain' || p.kind === 'drizzle' ? p.density : 0;
    }
    this.audio?.setAmbience(
      profile.ambience.map((a) => ({ ...a, position: { x: 0, y: 0, z: 0 } })),
    );
    return true;
  }

  private rootScene(): Object3D | null {
    let node: Object3D | null = this.parent;
    while (node?.parent) node = node.parent;
    return node;
  }

  get active(): boolean {
    return !!(
      this.signs ||
      this.lights ||
      this.lamps.length ||
      this.atmoCones ||
      this.lanterns ||
      this.decals ||
      this.ambient ||
      this.weather ||
      this.metroPieces.length ||
      this.shuttles.length ||
      this.movingModels ||
      this.voice ||
      this.reactors.length
    );
  }

  /** Czas świata z kroku symulacji. */
  step(dt: number): void {
    if (dt <= 0) return;
    this.worldDt += dt;
    this.worldTimeS += dt;
  }

  /** Model językowy mapy komentuje zdarzenie walki; bez ekranów `voiceScreen` nic nie robi. */
  say(topic: VoiceTopic): void {
    this.voice?.voice.say(topic);
  }

  get voiced(): boolean {
    return !!this.voice;
  }

  render(frameDt: number, camera: Camera | undefined): void {
    if (this.disposed) return;
    this.renderTimeS += Math.max(0, frameDt);
    const lineTime = this.lineTime ?? (() => this.worldTimeS);
    for (const piece of this.metroPieces)
      piece.update(
        piece instanceof Spinner && piece.line
          ? lineTime(piece.line)
          : this.renderTimeS,
      );
    for (const shuttle of this.shuttles) shuttle.update(lineTime(shuttle.line));
    this.movingModels?.update(lineTime);
    this.voice?.update(Math.max(0, frameDt));
    if (this.reactors.length) {
      const flashes = loadSettings().flashes;
      for (const reactor of this.reactors)
        reactor.update(this.renderTimeS, flashes);
      if (!this.weatherId || !camera) this.audio?.updateAmbience?.();
    }
    if (!camera) return;
    frameProfiler?.begin('city');
    try {
      this.update(frameDt, camera);
    } finally {
      frameProfiler?.end();
    }
  }

  private update(frameDt: number, camera: Camera): void {
    const dt = this.worldDt;
    this.worldDt = 0;
    this.signs?.update(dt, frameDt, camera);
    this.lights?.update(dt, frameDt, camera);
    for (const lamps of this.lamps) lamps.update(dt, frameDt, camera);
    this.atmoCones?.update(dt, frameDt, camera);
    this.lanterns?.update(dt, frameDt, camera);
    this.decals?.update(dt, frameDt, camera);
    this.ambient?.update(dt, frameDt, camera);
    if (this.weatherId && this.audio) {
      const profile = weatherDefinitions.get(this.weatherId)!;
      profile.ambience.forEach((a, index) =>
        this.audio!.updateAmbienceSource(index, camera.position, a.gain),
      );
      this.audio.updateAmbience?.();
    }
    if (this.weather) {
      const density = this.weather.params.density;
      try {
        this.weather.params.density = density * getQuality().rainDensity;
        this.weather.update(dt, frameDt, camera);
      } finally {
        this.weather.params.density = density;
      }
      tuning.render.skyFlash =
        this.weather.flash * (this.weatherId ? 1 : tuning.city.stormFlash);
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const piece of this.metroPieces) piece.dispose();
    for (const shuttle of this.shuttles) shuttle.dispose();
    this.movingModels?.dispose();
    this.voice?.dispose();
    for (const reactor of this.reactors) reactor.dispose();
    if (this.reactors.length) this.audio?.setFusionReactors?.(null);
    this.signs?.dispose();
    this.lights?.dispose();
    for (const lamps of this.lamps) lamps.dispose();
    this.atmoCones?.dispose();
    this.lanterns?.dispose();
    this.decals?.dispose();
    this.ambient?.dispose();
    if (this.weather) {
      this.weather.dispose();
      tuning.render.skyFlash = 0;
    }
    this.restoreWeather?.();
  }
}
