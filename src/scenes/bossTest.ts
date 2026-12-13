import type { Scene as ThreeScene } from 'three';
import { enemyDefinitions, simulate } from '../balance/simulator';
import { blasterDefinition } from '../combat/weapons/weaponSchema';
import type { GameContext } from '../core/context';
import type { InputSnapshot } from '../core/input';
import type { Enemy } from '../enemies/types';
import { BossArenaFx } from '../render/bossArenaFx';
import { BossFieldView } from '../render/bossFieldView';
import { mountBossBar } from '../ui/bossBar';
import { AiTest, aiTestSchema } from './aiTest';
import data from '../data/scenes/bossTest.json';
import orbis from '../data/scenes/orbisTest.json';
import { Boss } from '../enemies/boss';
import bossText from '../data/ui/bossTest.pl.json';

const anchors = [-7, 7].flatMap((x) => [-4, 5].map((z) => ({ x, y: 1.2, z })));
const columns = [-3, 3].flatMap((x) =>
  [-9, 0, 9].map((z) => ({
    position: { x, y: 2, z },
    size: { x: 1.4, y: 4, z: 1.4 },
  })),
);

/** `?scene=boss-test`: ai-test z bossem oraz jego oprawą (pasek, zapowiedź, telegrafy, fazy). */
export class BossTest extends AiTest {
  private bossFx?: BossArenaFx;
  private unmountBar?: () => void;
  private unregisterTtk?: () => void;
  private readonly bossId: string;
  private fieldView?: BossFieldView;
  private prompt?: HTMLElement;
  private getSlideHeight: () => number = () => 0;
  private gone = false;
  private unregisterPattern?: () => void;
  private lind?: Boss;

  constructor(loadModels = true, search = globalThis.location?.search) {
    const selected = new URLSearchParams(search).get('boss');
    // Boss5 (Kane) i inni bossowie bez własnej oprawy: pusta arena z jednym bossem.
    const bossId =
      selected === 'lind' ||
      selected === 'orbisDirector' ||
      selected === 'kane' ||
      selected === 'twin'
        ? selected
        : data.initialEnemies[0]!.id;
    super(loadModels, {
      id: 'boss-test',
      data: aiTestSchema.parse({
        ...data,
        ...(bossId === 'orbisDirector' ? orbis : {}),
        ...(bossId === 'lind'
          ? {
              spawnPoints: orbis.spawnPoints,
              powers: { ...orbis.powers, slots: ['shockwave', 'push'] },
              arena: [
                ...data.arena,
                ...columns,
                ...anchors.map((p) => ({
                  position: { ...p, y: 0.5 },
                  size: { x: 0.8, y: 1, z: 0.8 },
                })),
              ],
            }
          : {}),
        initialEnemies: [{ ...data.initialEnemies[0], id: bossId }],
      }),
    });
    this.bossId = bossId;
  }

  override async init(ctx: GameContext, three: ThreeScene): Promise<void> {
    if (this.bossId === 'orbisDirector') {
      this.getSlideHeight = () => ctx.tuning.player.slideCapsuleHeight;
      this.fieldView = new BossFieldView();
      this.root.add(this.fieldView.root);
      if (typeof document !== 'undefined') {
        this.prompt = document.createElement('p');
        this.prompt.setAttribute('role', 'status');
        this.prompt.style.cssText =
          'position:absolute;top:22%;width:100%;text-align:center;pointer-events:none;color:white;text-shadow:0 1px 3px black';
        document.body.append(this.prompt);
      }
    }
    // Oprawa przed init: boss pojawia się (boss_spawned) w trakcie budowy sceny.
    this.bossFx = new BossArenaFx(ctx.bus, {
      enemy: (id) => {
        let found: Enemy | undefined;
        this.manager.forEach((enemy) => {
          if (enemy.id === id) found = enemy;
        });
        return found;
      },
      floorY: 0,
      tuning: ctx.tuning,
      burstSparks: (point, count, color) =>
        this.hitSparks.burst(point, null, color, count),
    });
    if (typeof document !== 'undefined')
      this.unmountBar = mountBossBar(ctx.bus, document.body, ctx.tuning);
    await super.init(ctx, three);
    if (this.gone) return;
    if (this.bossId === 'lind') {
      this.attachApparatus();
      this.unregisterPattern = ctx.commands?.register(
        'boss pattern',
        bossText.patternHelp,
        ([kind, ...rest]) => {
          let ok = false;
          this.manager.forEach((enemy) => {
            if (!(enemy instanceof Boss) || rest.length) return;
            const pattern = enemy.definition.boss?.phases
              .flatMap((phase) => phase.patterns)
              .find((p) => p.kind === kind);
            if (pattern) ok = enemy.forcePattern(pattern.kind);
          });
          return ok ? `Wzorzec bossa: ${kind}` : bossText.patternInvalid;
        },
      );
    }
    this.root.add(this.bossFx.root);
    this.unregisterTtk = ctx.commands?.register(
      'boss ttk',
      'boss ttk — TTK i przebieg faz dla blastera',
      () => {
        const boss = enemyDefinitions.get(this.bossId);
        if (boss?.kind !== 'boss') return 'Brak danych bossa tej sceny.';
        const result = simulate(
          { kind: 'weapon', definition: blasterDefinition },
          boss,
          {
            settings: ctx.tuning,
          },
        );
        const ttk = Number.isFinite(result.ttkS) ? result.ttkS.toFixed(3) : '∞';
        const timeline = result.bossTimeline?.map((event) => {
          const label =
            event.kind === 'phase' ? `faza ${event.phase}` : event.pattern;
          return `${label} (${event.timeS.toFixed(3)} s)`;
        });
        return `TTK ${boss.id} (blaster): ${ttk} s. ${timeline?.join(' → ')}`;
      },
    );
  }

  private attachApparatus() {
    this.manager.forEach((enemy) => {
      if (enemy instanceof Boss && enemy.lindArena) {
        this.lind = enemy;
        enemy.lindArena.debrisAnchors = anchors;
      }
    });
  }

  override reset(): void {
    super.reset();
    if (this.bossId === 'lind') this.attachApparatus();
  }

  override step(dt: number, input: InputSnapshot): void {
    if (this.lind?.holdingTarget === undefined) super.step(dt, input);
    else
      super.step(dt, {
        held: new Set(),
        pressed: new Set(),
        released: input.released,
        lookDelta: input.lookDelta,
      });
  }

  override render(alpha: number, frameDt = 1 / 60): void {
    super.render(alpha, frameDt);
    if (this.fieldView) {
      let boss: Enemy | undefined;
      this.manager.forEach((enemy) => {
        if (enemy.definition.id === this.bossId && !enemy.removed) boss = enemy;
      });
      const hint = this.fieldView.render(boss, this.getSlideHeight());
      if (this.prompt && this.prompt.textContent !== hint)
        this.prompt.textContent = hint;
    }
    this.bossFx?.render(alpha, frameDt);
    this.bossFx?.applyLights(this.lights);
  }

  override dispose(): void {
    this.gone = true;
    this.unregisterTtk?.();
    this.unregisterPattern?.();
    this.fieldView?.dispose();
    this.prompt?.remove();
    this.unmountBar?.();
    this.bossFx?.dispose();
    super.dispose();
  }
}
