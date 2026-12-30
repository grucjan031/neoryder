import { POWER_ACTIONS } from '../combat/powers/slots';
import type { PowerLevels } from '../combat/powers/powerSchema';
import { powerAtLevel } from '../progression/patches';
import { setText } from './domText';
import { itemImage } from './itemImage';
import { createPowerIcon } from './powerIcon';
import type { EntityId, EventBus } from '../core/events';
import { loadSettings } from '../core/save';
import { playUiSound } from '../audio/uiSounds';
import { tuning } from '../core/tuning';
import type { Vec3 } from '../core/math';
import {
  bindThreatSources,
  selectThreatIndicators,
  type ThreatSource,
  type ThreatTelegraph,
} from './threatIndicator';
import text from '../data/ui/hud.pl.json';
import mechanismText from '../data/ui/mechanisms.pl.json';
import { powerDefinitions } from '../combat/powers/registry';
import {
  weaponCategoryOf,
  weaponDefinitions,
} from '../combat/weapons/weaponSchema';
import { gadgetOf, gunSlotsOf } from '../combat/weapons/weaponSlots';
import type { CoolingPhase } from '../combat/weapons/weapon';
import type { Action } from '../core/input';
import { setInputGlyph, setInputHint } from './inputGlyphs';
import { PerkHud } from './perkHud';
import { RunHud, defeatMessage, type RunHudSeed } from './runHud';
import {
  buildDeathReport,
  type DamageLog,
  type DeathReport,
} from '../combat/damage/damageLog';
import { createDeathReport } from './deathReport';
import type { Loadout } from '../progression/loadout';
import { implantDefinitions } from '../progression/implants';
import { synergyDefinitions } from '../progression/synergies';
import { echo } from '../progression/coreDefinitions';

export type HudLoadout = Pick<Loadout, 'weapons' | 'powers' | 'cores'> & {
  /** Poziomy spelli z runu; brak = 1. */
  powerLevels?: PowerLevels;
};

interface HudOptions {
  threats?: () => readonly ThreatSource[];
  threatOrigin?: () => Vec3;
  deathScreen?: boolean;
  showWaves?: boolean;
  playerId: EntityId;
  root?: HTMLElement;
  onRetry?: () => void;
  /** F2-17: drugi przycisk na ekranie śmierci — powrót do wyboru buildu. */
  onChangeBuild?: () => void;
  loadout?: HudLoadout;
  /** Czy gracza stać na spell o tym koszcie (perki talentów); bez pola: energia ≥ koszt. */
  affords?(cost: number): boolean;
  /** Liczba fal do napisu „FALA 3 / 12”; bez niej pokazywany jest sam numer. */
  totalWaves?: number;
  waveCaption?(wave: number): string;
  /** Stan runu do odtworzenia Kredytów i implantów w nowym pokoju. */
  run?: RunHudSeed;
  /** Dziennik obrażeń gracza; bez niego ekran śmierci pokazuje tylko przyczynę. */
  damageLog?: DamageLog;
  /** Misja z samoczynnym odrodzeniem (bez ekranu śmierci): raport w bocznym panelu. */
  respawnReport?: boolean;
}

/** Na telefonie element HUD-u jest zarazem przyciskiem akcji (`TouchControls`). */
function touchSlot<T extends HTMLElement>(node: T, action: Action): T {
  node.dataset.touchAction = action;
  return node;
}

/** Liczba segmentów paska zdrowia. */
export const HEALTH_SEGMENTS = 10;
/** Maksymalna liczba slotów broni pokazywanych we wskaźniku. */
const MAX_WEAPON_SLOTS = 3;
const HEAT_WARM = 0.5;
const HEAT_HOT = 0.8;
const LOW_HEALTH = 0.3;
const RAD_TO_DEG = 180 / Math.PI;

/**
 * Kąt źródła obrażeń w stopniach, zgodnie z ruchem wskazówek od góry ekranu
 * (−180..180]. `dir` to kierunek lotu ataku (źródło → gracz), `yaw` to obrót kamery.
 */
export function damageIndicatorAngle(
  dir: { x: number; z: number },
  yaw: number,
): number {
  const sx = -dir.x;
  const sz = -dir.z;
  const forward = sx * -Math.sin(yaw) + sz * -Math.cos(yaw);
  const right = sx * Math.cos(yaw) + sz * -Math.sin(yaw);
  return Math.atan2(right, forward) * RAD_TO_DEG;
}

/** Liczba znaków słowa, od której nazwa broni dostaje mniejszy krój. */
const WEAPON_NAME_LONG_WORD = 8;

export function heatLevel(ratio: number): 'cool' | 'warm' | 'hot' {
  return ratio >= HEAT_HOT ? 'hot' : ratio >= HEAT_WARM ? 'warm' : 'cool';
}

/** Gadżet (paralizator, EMP) nie ma przegrzewania — zamiast paska ciepła ma pierścień odnowienia. */
export function heatBarVisible(category: string | undefined): boolean {
  return category !== 'gadget';
}

/** Wypełnienie i-tego segmentu (0–1) dla stosunku zdrowia 0–1. */
export function segmentFill(ratio: number, index: number): number {
  return Math.min(1, Math.max(0, ratio * HEALTH_SEGMENTS - index));
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  content?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (content !== undefined) node.textContent = content;
  return node;
}

/** Liczba „bieżące / maks.”: bieżąca duża, maksimum drobne; węzły powstają raz. */
function createValue() {
  const node = element('span', 'hud__value');
  const now = element('b', 'hud__value-now', text.empty);
  const max = element('span', 'hud__value-max');
  node.append(now, max);
  return {
    node,
    set(current: number, limit: number): string {
      const rest = ` / ${Math.round(limit)}`;
      const shown = String(Math.round(current));
      setText(now, shown);
      setText(max, rest);
      return shown + rest;
    },
  };
}

const ratioOf = (current: number, max: number): number =>
  max > 0 ? Math.min(1, Math.max(0, current / max)) : 0;

/** Piktogram paska (kształt i kolor w CSS); nazwę podaje `aria-label` paska. */
const icon = (): HTMLElement => {
  const node = element('span', 'hud__meter-icon');
  node.setAttribute('aria-hidden', 'true');
  return node;
};

function createBar(kind: 'energy' | 'stamina' | 'heat') {
  const node = element('div', `hud__meter hud__meter--${kind}`);
  const value = createValue();
  const track = element('div', 'hud__track');
  const fill = element('div', 'hud__fill');
  fill.style.setProperty('--p', '0');
  track.setAttribute('role', 'progressbar');
  track.setAttribute('aria-label', text[kind]);
  track.setAttribute('aria-valuetext', text.empty);
  track.append(fill);
  node.append(icon(), track, value.node);
  let lastCurrent: number | undefined;
  let lastMax: number | undefined;
  let lastP = '0';
  return {
    node,
    pulse(): void {
      node.dataset.change = node.dataset.change === 'a' ? 'b' : 'a';
    },
    /** Zwraca stosunek 0–1 przy zmianie, inaczej undefined. */
    update(current: number, max: number): number | undefined {
      if (current === lastCurrent && max === lastMax) return undefined;
      if (
        lastCurrent !== undefined &&
        ((kind === 'energy' && current > lastCurrent) ||
          (kind === 'stamina' && current <= 0 && lastCurrent > 0))
      )
        node.dataset.change = node.dataset.change === 'a' ? 'b' : 'a';
      lastCurrent = current;
      lastMax = max;
      const ratio = ratioOf(current, max);
      const p = ratio.toFixed(3);
      if (p !== lastP) {
        fill.style.setProperty('--p', p);
        lastP = p;
      }
      const content = value.set(current, max);
      if (track.getAttribute('aria-valuetext') !== content)
        track.setAttribute('aria-valuetext', content);
      return ratio;
    },
  };
}

function createHealth() {
  const node = element('div', 'hud__meter hud__meter--health');
  const track = element('div', 'hud__segments');
  track.setAttribute('role', 'progressbar');
  track.setAttribute('aria-label', text.health);
  track.setAttribute('aria-valuetext', text.empty);
  const fills: HTMLElement[] = [];
  const ghosts: HTMLElement[] = [];
  const shown: string[] = [];
  for (let i = 0; i < HEALTH_SEGMENTS; i++) {
    const seg = element('span', 'hud__seg');
    const ghost = element('span', 'hud__seg-ghost');
    const fill = element('span', 'hud__seg-fill');
    fill.dataset.fill = '0';
    seg.append(ghost, fill);
    track.append(seg);
    fills.push(fill);
    ghosts.push(ghost);
    shown.push('0');
  }
  const value = createValue();
  node.append(icon(), track, value.node);
  let lastCurrent: number | undefined;
  let lastMax: number | undefined;
  return {
    node,
    update(current: number, max: number): number | undefined {
      if (current === lastCurrent && max === lastMax) return undefined;
      if (lastCurrent !== undefined && current < lastCurrent)
        node.dataset.change = node.dataset.change === 'a' ? 'b' : 'a';
      lastCurrent = current;
      lastMax = max;
      const ratio = ratioOf(current, max);
      for (let i = 0; i < HEALTH_SEGMENTS; i++) {
        const f = segmentFill(ratio, i).toFixed(2);
        if (f === shown[i]) continue;
        shown[i] = f;
        const fill = fills[i];
        const ghost = ghosts[i];
        if (!fill || !ghost) continue;
        fill.dataset.fill = f;
        fill.style.setProperty('--f', f);
        ghost.style.setProperty('--f', f);
      }
      const content = value.set(current, max);
      track.setAttribute('aria-valuetext', content);
      return ratio;
    },
  };
}

/** Element pokazywany animacją jednorazową; koniec animacji ukrywa go, kolejne show() restartuje. */
function createFlash(className: string) {
  const node = element('div', className);
  node.hidden = true;
  let alternate = false;
  const hide = (event: AnimationEvent): void => {
    if (event.target === node) node.hidden = true;
  };
  node.addEventListener('animationend', hide);
  return {
    node,
    show(): void {
      alternate = !alternate;
      node.classList.toggle('hud__flash--alternate', alternate);
      node.hidden = false;
    },
    dispose(): void {
      node.removeEventListener('animationend', hide);
    },
  };
}

/** Nazwa wyzwalacza dla gracza: synergia po id, implant po `implant:<id>:<numer>`. */
function triggerName(id: string): string {
  const [kind, owner = ''] = id.split(':');
  return (
    (kind === 'implant'
      ? implantDefinitions.get(owner)?.name
      : synergyDefinitions.find((def) => def.id === id)?.name) ?? id
  );
}

/** Widok stanu gracza; wszystkie dane rozgrywki pochodzą z EventBus. */
export class Hud {
  private readonly arenaMutator = element(
    'div',
    'hud__micro hud__arena-mutator',
  );

  setArenaMutator(name: string, ammo: number | null): void {
    setText(
      this.arenaMutator,
      `${text.arenaMutator} · ${name}${ammo === null ? '' : ` · ${text.arenaAmmo} ${ammo}`}`,
    );
    this.arenaMutator.hidden = !name;
  }

  /** Dłuższy opis nowych warunków walki, wiersze po znaku nowej linii. Pusty tekst chowa tylko ten opis. */
  notice(message: string): void {
    if (message) this.showToast(message, true);
    else if (this.toast.node.classList.contains('hud__toast--notice'))
      this.toast.node.hidden = true;
  }

  private showToast(message: string, notice = false): void {
    this.toast.node.style.color = '';
    this.toast.node.classList.toggle('hud__toast--notice', notice);
    setText(this.toast.node, message);
    this.toast.show();
  }
  private readonly unsubscribe: (() => void)[];
  private readonly root = element('div', 'hud');
  private readonly retryButton = element('button', 'hud__retry', text.retry);
  private readonly changeBuildButton = element(
    'button',
    'hud__retry hud__change-build',
    text.changeBuild,
  );
  private readonly death = element('section', 'hud__death');
  private readonly deathCause = element('p', 'hud__death-cause');
  private readonly deathTip = element('p', 'hud__death-tip');
  private deathReport: HTMLElement | null = null;
  private readonly respawnPanel = element('div', 'hud__death-report');
  private respawnPanelS = 0;
  /** Raport z ostatniej śmierci; scena pokazuje ekran dopiero po upadku kamery. */
  private lastReport: DeathReport | null = null;
  private readonly denial = createFlash('hud__denial');
  /** B-Z20: wskaźnik oznaczenia laserem Znacznika (obrażenia ×1,3), widoczny do końca statusu. */
  private readonly spottedTag = element('div', 'hud__spotted', text.spotted);
  private readonly damage = createFlash('hud__damage');
  private readonly lowHealth = element('div', 'hud__lowhp');
  private readonly damageDir = createFlash('hud__dmgdir');
  private readonly hitMarker = createFlash('hud__hitmarker');
  private hitPriorityS = 0;
  private readonly banner = createFlash('hud__banner');
  private readonly traitMessages: string[] = [];
  private readonly toast = createFlash('hud__toast');
  private readonly blade = element('div', 'hud__blade', text.bladeInFlight);
  private readonly crosshairTicks = element('div', 'hud__crosshair-ticks');
  private crosshair: HTMLElement | null = null;
  private aim = 0;
  private bow = false;
  private holdingBlade = false;

  private updateCrosshair(): void {
    if (this.crosshair)
      this.crosshair.hidden =
        this.aim >= 0.5 || (this.bow && !this.holdingBlade);
  }
  private readonly concealment = element(
    'div',
    'hud__concealed',
    text.concealed,
  );
  setConcealed(active: boolean): void {
    if (this.concealment.hidden === active) this.concealment.hidden = !active;
  }
  private readonly executeHint = element(
    'div',
    'hud__execute-hint',
    text.execute,
  );

  private panelLabel?: string;
  setExecuteHint(
    ready: boolean,
    panel?: keyof typeof text.elevator | 'hack' | { mechanism: string },
  ): void {
    const label =
      panel === undefined
        ? undefined
        : typeof panel === 'object'
          ? mechanismText.prompts[
              panel.mechanism as keyof typeof mechanismText.prompts
            ]
          : panel === 'hack'
            ? text.hack
            : text.elevator[panel];
    if (label !== this.panelLabel) {
      this.panelLabel = label;
      setInputHint(
        this.executeHint,
        label ? `[{power2}] ${label}` : text.execute,
      );
    }
    this.executeHint.hidden = !ready && !panel;
  }

  setCoolingHint(phase: CoolingPhase | undefined): void {
    if (this.overheat.dataset.cooling === phase) return;
    if (phase) this.overheat.dataset.cooling = phase;
    else delete this.overheat.dataset.cooling;
    const label = phase ? text.activeCooling[phase] : text.overheated;
    setInputHint(
      this.overheat,
      phase === 'window' ? `[{coolWeapon}] ${label}` : label,
    );
  }
  private overheated = false;
  private readonly overheat = element('div', 'hud__overheat', text.overheated);
  private readonly weaponName = element('span', 'hud__weapon-name');
  private readonly weaponArt = element('span', 'hud__weapon-art');
  private readonly weapon = element('div', 'hud__weapon');
  private readonly slots = element('div', 'hud__slots');
  /** Gadżet (slot 4): ikona z pierścieniem odnowienia, klawisz i pozostały czas. */
  private readonly gadget = element('div', 'hud__gadget');
  private readonly gadgetName = element('span', 'hud__gadget-name');
  private readonly gadgetTime = element('span', 'hud__gadget-time');
  private gadgetId = '';
  private gadgetCd = '';
  private readonly powers = element('div', 'hud__power-list');
  private readonly echoCharge = element('span', 'hud__echo-charge');
  private simulatedCharge?: number | null;
  private readonly waveLabel = element('span', 'hud__wave-label');
  private readonly waveLeft = element('span', 'hud__wave-left');
  private readonly waveFill = element('i', 'hud__wave-fill');
  private readonly wave = element('div', 'hud__wave');
  private waveCount = 0;
  private readonly heat = createBar('heat');
  private powerSlots: {
    id: string;
    cost: number;
    total: number;
    remaining: number;
    /** Czas działania efektu (tarcza, wilk, pancerz); 0 = nie działa. */
    active: number;
    activeTotal: number;
    paused: boolean;
    cd: string;
    node: HTMLElement;
    value: HTMLElement;
    denial: ReturnType<typeof createFlash>;
  }[] = [];
  private energyMeter: HTMLElement = this.root;
  private fireAlternate = false;
  private energy = 0;
  private jammed = false;
  private remaining = 0;
  private slotCount = 0;
  private activeSlot = -1;
  private damageDirection: { x: number; z: number } | null = null;
  private viewYaw = 0;
  private readonly telegraphs = new Map<EntityId, ThreatTelegraph>();
  private readonly threatNodes: HTMLElement[] = [];
  private shownAngle = 0;
  private previousFocus: HTMLElement | null = null;
  private readonly runHud: RunHud;
  private readonly perkHud: PerkHud;
  private disposed = false;

  constructor(
    bus: EventBus,
    private readonly opts: HudOptions,
  ) {
    const health = createHealth();
    const energy = createBar('energy');
    const stamina = createBar('stamina');
    const vitals = element('div', 'hud__vitals');
    const critical = element('span', 'hud__critical', text.healthCritical);
    critical.hidden = true;
    this.energyMeter = energy.node;
    vitals.append(critical, health.node, energy.node, stamina.node);

    const weapon = this.weapon;
    this.arenaMutator.hidden = true;
    const weaponHead = element('div', 'hud__weapon-head');
    this.weaponArt.setAttribute('aria-hidden', 'true');
    weaponHead.append(this.weaponArt, this.weaponName, this.slots);
    this.heat.node.dataset.level = 'cool';
    this.overheat.hidden = true;
    this.overheat.dataset.text = text.overheated;
    weapon.append(
      this.overheat,
      weaponHead,
      this.heat.node,
      this.gadget,
      this.arenaMutator,
    );
    this.gadget.hidden = true;
    const arsenal = element('div', 'hud__arsenal');
    this.powers.setAttribute('aria-label', text.powers);
    arsenal.append(weapon, this.powers);

    const crosshair = element('div', 'hud__crosshair');
    this.crosshair = crosshair;
    this.concealment.hidden = true;
    this.executeHint.hidden = true;
    setInputHint(this.executeHint, text.execute);
    crosshair.setAttribute('aria-hidden', 'true');
    for (const side of ['up', 'right', 'down', 'left'])
      this.crosshairTicks.append(
        element('span', `hud__tick hud__tick--${side}`),
      );
    crosshair.append(element('span', 'hud__dot'), this.crosshairTicks);
    this.damage.node.setAttribute('aria-hidden', 'true');
    this.damageDir.node.setAttribute('aria-hidden', 'true');
    this.damageDir.node.append(element('span', 'hud__dmgdir-arc'));
    if (opts.threats && opts.threatOrigin) {
      for (let i = 0; i < tuning.vfx.threatMaxIndicators; i++) {
        const node = element('div', 'hud__threat');
        node.hidden = true;
        node.setAttribute('aria-hidden', 'true');
        node.append(element('span', 'hud__threat-mark'));
        this.threatNodes.push(node);
        this.root.append(node);
      }
    }
    this.hitMarker.node.setAttribute('aria-hidden', 'true');
    this.hitMarker.node.append(
      element('span', 'hud__hit-bar'),
      element('span', 'hud__hit-bar'),
      element('span', 'hud__hit-bar'),
      element('span', 'hud__hit-bar'),
    );
    this.lowHealth.hidden = true;
    this.lowHealth.setAttribute('aria-hidden', 'true');
    this.blade.hidden = true;
    this.denial.node.setAttribute('role', 'status');
    this.banner.node.setAttribute('role', 'status');
    this.toast.node.setAttribute('role', 'status');
    this.wave.setAttribute('role', 'status');
    this.wave.hidden = true;
    this.waveFill.style.setProperty('--p', '1');
    const waveBar = element('span', 'hud__wave-bar');
    waveBar.append(this.waveFill);
    this.wave.append(this.waveLabel, waveBar, this.waveLeft);
    this.death.hidden = true;
    this.death.setAttribute('role', 'dialog');
    this.death.setAttribute('aria-label', text.died);
    this.retryButton.type = 'button';
    this.changeBuildButton.type = 'button';
    const actions = element('div', 'hud__actions');
    actions.append(this.retryButton);
    if (opts.onChangeBuild) actions.append(this.changeBuildButton);
    this.death.append(
      element('h1', 'hud__death-title', text.died),
      this.deathCause,
      this.deathTip,
      actions,
    );
    this.respawnPanel.hidden = true;
    this.respawnPanel.setAttribute('role', 'status');
    this.runHud = new RunHud(bus, opts.run);
    this.perkHud = new PerkHud(bus, opts.playerId);
    this.root.append(
      this.perkHud.node,
      this.runHud.node,
      this.lowHealth,
      this.damage.node,
      this.damageDir.node,
      vitals,
      arsenal,
      crosshair,
      this.concealment,
      this.executeHint,
      this.hitMarker.node,
      this.denial.node,
      this.spottedTag,
      this.blade,
      this.wave,
      this.banner.node,
      this.toast.node,
      this.respawnPanel,
      this.death,
    );
    (opts.root ?? document.body).append(this.root);
    this.refreshFlashes();
    this.setLoadout(opts.loadout ?? { weapons: [], powers: [] });
    this.retryButton.addEventListener('click', this.retry);
    this.changeBuildButton.addEventListener('click', this.changeBuild);
    window.addEventListener('keydown', this.onKeyDown, true);
    this.crosshairTicks.addEventListener('animationend', this.endFire);
    this.unsubscribe = [
      bindThreatSources(bus, opts.threats),
      bus.on('enemy_telegraph', ({ id, kind, durationS }) => {
        if (opts.threats) this.telegraphs.set(id, { kind, durationS });
      }),
      bus.on('health_changed', ({ id, current, max }) => {
        if (id !== opts.playerId) return;
        // Perk `resBloodCast` płaci zdrowiem, więc od niego też zależy, na co gracza stać.
        this.refreshDim();
        const ratio = health.update(current, max);
        if (ratio === undefined) return;
        const low = current > 0 && ratio <= LOW_HEALTH;
        if (this.lowHealth.hidden !== low) return;
        this.lowHealth.hidden = !low;
        critical.hidden = !low;
        health.node.toggleAttribute('data-low', low);
      }),
      bus.on('energy_changed', ({ id, current, max }) => {
        if (id !== opts.playerId) return;
        energy.update(current, max);
        if (current !== this.energy) {
          this.energy = current;
          this.refreshDim();
        }
      }),
      bus.on('stamina_changed', ({ id, current, max }) => {
        if (id === opts.playerId) stamina.update(current, max);
      }),
      bus.on('stamina_denied', ({ user }) => {
        if (user !== opts.playerId) return;
        stamina.pulse();
        setText(this.denial.node, text.noStamina);
        this.denial.show();
      }),
      bus.on('heat_changed', ({ id, current, max, overheated: next }) => {
        if (id !== opts.playerId) return;
        const ratio = this.heat.update(current, max);
        if (ratio !== undefined) {
          const level = heatLevel(ratio);
          if (this.heat.node.dataset.level !== level)
            this.heat.node.dataset.level = level;
        }
        if (this.overheated !== next) {
          this.overheated = next;
          this.heat.node.classList.toggle('hud__meter--overheated', next);
          this.overheat.hidden = !next;
        }
      }),
      bus.on('held_item_changed', ({ owner, held }) => {
        if (owner !== opts.playerId) return;
        this.holdingBlade = held === 'blade';
        this.updateCrosshair();
        this.weapon.classList.toggle(
          'hud__weapon--inactive',
          this.holdingBlade,
        );
      }),
      bus.on('weapon_switched', ({ owner, weapon, slot }) => {
        if (owner !== opts.playerId) return;
        this.showWeapon(weapon);
        this.setActiveSlot(slot);
        this.gadget.classList.toggle(
          'hud__gadget--active',
          weapon === this.gadgetId,
        );
      }),
      bus.on('gadget_charge', ({ owner, weapon, remainingS, totalS }) => {
        if (owner !== opts.playerId || weapon !== this.gadgetId) return;
        this.showGadgetCharge(remainingS, totalS);
      }),
      bus.on('weapon_spread', ({ owner, halfAngleDeg }) => {
        if (owner === opts.playerId)
          this.crosshairTicks.style.setProperty(
            '--spread',
            halfAngleDeg * tuning.weapons.crosshairPxPerDeg + 'px',
          );
      }),
      bus.on('weapon_fired', ({ owner }) => {
        if (owner !== opts.playerId) return;
        this.fireAlternate = !this.fireAlternate;
        this.crosshairTicks.classList.toggle(
          'hud__flash--alternate',
          this.fireAlternate,
        );
        this.crosshairTicks.classList.add('hud__crosshair-ticks--fire');
      }),
      bus.on('power_echo_charge', ({ user, charge, total }) => {
        if (user !== opts.playerId) return;
        this.simulatedCharge = charge;
        this.showEchoCharge(charge, total);
      }),
      bus.on('power_cooldown', ({ user, power, cooldownS }) => {
        if (user !== opts.playerId) return;
        for (const slot of this.powerSlots) {
          if (slot.id !== power) continue;
          slot.remaining = cooldownS;
          slot.total = cooldownS;
          this.showCooldown(slot);
        }
      }),
      bus.on('power_active', ({ user, power, remainingS }) => {
        if (user !== opts.playerId) return;
        for (const slot of this.powerSlots) {
          if (slot.id !== power) continue;
          slot.activeTotal =
            remainingS > slot.active ? remainingS : slot.activeTotal;
          slot.active = remainingS;
          this.showCooldown(slot);
        }
      }),
      bus.on('power_cooldown_paused', ({ user, power, paused }) => {
        if (user !== opts.playerId) return;
        for (const slot of this.powerSlots) {
          if (slot.id !== power) continue;
          slot.paused = paused;
          this.showCooldown(slot);
        }
      }),
      // F2-09: Chwyt nie ma odnowienia w trakcie trzymania; odnowienie pokaże power_cooldown po puszczeniu.
      bus.on('power_used', ({ user, power }) => {
        if (user !== opts.playerId) return;
        if (powerDefinitions.get(power)?.kind !== 'grab') return;
        for (const slot of this.powerSlots) {
          if (slot.id !== power) continue;
          slot.remaining = 0;
          this.setCooldownFill(slot, 0);
          setText(slot.value, text.holding);
          slot.node.dataset.state = 'holding';
        }
      }),
      bus.on('power_denied', ({ user, power, reason }) => {
        if (user !== opts.playerId) return;
        setText(
          this.denial.node,
          {
            no_energy: text.noEnergy,
            cooldown: text.cooldown,
            jammed: text.jammed,
            too_heavy: text.tooHeavy,
            out_of_range: text.outOfRange,
            full_health: text.fullHealth,
            no_space: text.noSpace,
          }[reason],
        );
        this.denial.show();
        for (const slot of this.powerSlots)
          if (slot.id === power) slot.denial.show();
      }),
      bus.on('status_applied', ({ target, status }) => {
        if (target === opts.playerId && status === 'jammed')
          this.setJammed(true);
        if (target === opts.playerId && status === 'spotted')
          this.spottedTag.hidden = false;
      }),
      bus.on('status_expired', ({ target, status }) => {
        if (target === opts.playerId && status === 'jammed')
          this.setJammed(false);
        if (target === opts.playerId && status === 'spotted')
          this.spottedTag.hidden = true;
      }),
      bus.on(
        'damage_dealt',
        ({
          source,
          target,
          amount,
          dir,
          killed,
          headshot,
          weakPoint,
          tags,
        }) => {
          if (!(amount > 0)) return;
          if (target === opts.playerId) {
            if (loadSettings().flashes) this.damage.show();
            if (dir && source !== opts.playerId) {
              this.damageDirection = { x: dir.x, z: dir.z };
              this.placeDamageDir(true);
              this.damageDir.show();
            }
          } else if (source === opts.playerId) {
            const head = headshot === true && tags.includes('#gun');
            const critical = tags.includes('#critical');
            const weak = weakPoint === true && !head;
            const marker = this.hitMarker.node;
            const classes = marker.classList;
            // Śrut, przebicia i obrażenia okresowe potrafią nadejść w jednym kroku.
            if (!marker.hidden && this.hitPriorityS > 0) {
              const wasKill = classes.contains('hud__hitmarker--kill');
              if (wasKill && !killed) return;
              if (wasKill === killed && !head && !weak && !critical) return;
            }
            classes.toggle('hud__hitmarker--kill', killed);
            classes.toggle('hud__hitmarker--head', head);
            classes.toggle('hud__hitmarker--critical', critical);
            classes.toggle('hud__hitmarker--weak', weak);
            if (head || critical || weak) playUiSound('headshot');
            this.hitPriorityS =
              killed || head || critical || weak
                ? tuning.weapons.hitPriorityS
                : 0;
            this.hitMarker.show();
          }
        },
      ),
      bus.on('enemy_killed', () => {
        if (this.remaining > 0) this.setRemaining(this.remaining - 1);
      }),
      bus.on('wave_started', ({ wave: number, count }) => {
        if (opts.showWaves === false) return;
        this.wave.hidden = false;
        const total = opts.totalWaves;
        const wave = `${text.wave} ${number}`;
        const caption = opts.waveCaption?.(number);
        setText(
          this.waveLabel,
          `${wave}${total ? ` / ${total}` : ''}${caption ? ` · ${caption}` : ''}`,
        );
        this.waveCount = count;
        this.setRemaining(count);
        this.showBanner(caption ? `${wave} · ${caption}` : wave, false);
      }),
      bus.on('wave_cleared', () => {
        if (opts.showWaves === false) return;
        this.setRemaining(0);
        this.showBanner(text.waveCleared, true);
      }),
      bus.on('perk_triggered', () => this.refreshDim()),
      bus.on('synergy_triggered', ({ synergy, user }) => {
        if (user !== opts.playerId) return;
        this.showToast(triggerName(synergy));
      }),
      bus.on('metroEjected', () => {
        this.showToast(text.metroEjected);
      }),
      bus.on('trait_message', ({ text }) => {
        this.traitMessages.push(text);
      }),
      bus.on('mechanism_message', (event) => {
        this.showToast(
          mechanismText.messages[
            event.text as keyof typeof mechanismText.messages
          ],
        );
      }),
      bus.on('blade_thrown', ({ owner }) => {
        if (owner === opts.playerId) this.blade.hidden = false;
      }),
      bus.on('blade_returned', ({ owner }) => {
        if (owner === opts.playerId) this.blade.hidden = true;
      }),
      bus.on('player_died', ({ id, cause }) => {
        if (id === opts.playerId) this.setJammed(false);
        if (id !== opts.playerId) return;
        const report = opts.damageLog
          ? buildDeathReport(opts.damageLog, cause)
          : null;
        this.lastReport = report;
        if (opts.deathScreen === false) {
          if (opts.respawnReport && report) this.showRespawnReport(report);
          return;
        }
        if (this.death.hidden) this.showDeath(cause);
      }),
    ];
  }

  /** Ekran śmierci; także podgląd z konsoli debug (`death demo`). */
  showDeath(cause?: string, report = this.lastReport): void {
    if (this.death.hidden)
      this.previousFocus =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
    const message = defeatMessage(cause);
    this.deathCause.textContent = message.cause;
    this.deathTip.textContent = message.tip;
    this.deathReport?.remove();
    this.deathReport = report ? createDeathReport(report) : null;
    this.deathCause.hidden = !!report;
    this.deathTip.hidden = !!report;
    if (this.deathReport) this.deathTip.after(this.deathReport);
    this.death.hidden = false;
    this.retryButton.focus();
  }

  private showRespawnReport(report: DeathReport): void {
    this.respawnPanel.replaceChildren(createDeathReport(report));
    this.respawnPanel.hidden = false;
    this.respawnPanelS = tuning.damageLog.respawnPanelS;
  }

  clearImplants(): void {
    this.runHud.clearImplants();
  }

  /** Dane startowe ekwipunku; dalsze zmiany zasobów pochodzą wyłącznie ze zdarzeń. */
  setLoadout(loadout: HudLoadout): void {
    this.telegraphs.clear();
    for (const node of this.threatNodes) node.hidden = true;
    this.jammed = false;
    this.spottedTag.hidden = true;
    for (const slot of this.powerSlots) slot.denial.dispose();
    this.powerSlots = [];
    this.powers.replaceChildren(this.echoCharge);
    this.showEchoCharge(
      this.simulatedCharge === undefined
        ? loadout.cores?.power === echo.id
          ? 0
          : null
        : this.simulatedCharge,
      echo.casts,
    );
    this.showWeapon(loadout.weapons[0] ?? '');
    const gadgetId = gadgetOf(loadout.weapons, weaponCategoryOf);
    const gunIds = loadout.weapons.filter((id) => id !== gadgetId);
    this.slotCount = Math.min(gunIds.length, MAX_WEAPON_SLOTS);
    this.slots.replaceChildren();
    // Glif to klawisz slotu broni: 2 — główna, 3 — podręczna (1 to ostrze, 4 — gadżet).
    const guns = gunSlotsOf(loadout.weapons, weaponCategoryOf);
    for (let i = 0; i < this.slotCount; i++)
      this.slots.append(
        touchSlot(
          setInputGlyph(
            element('kbd', 'hud__slot'),
            gunIds[i] === guns.primary ? 'weapon2' : 'weapon3',
          ),
          gunIds[i] === guns.primary ? 'weapon2' : 'weapon3',
        ),
      );
    this.setGadget(gadgetId);
    this.slots.hidden = this.slotCount <= 1;
    this.activeSlot = -1;
    this.setActiveSlot(0);
    for (const [index, key] of POWER_ACTIONS.entries()) {
      const id = loadout.powers[index] ?? '';
      // Trzeci slot pojawia się dopiero z perkiem, więc pusty nie zajmuje miejsca.
      if (index === 2 && !id) continue;
      const level = loadout.powerLevels?.[id] ?? 1;
      const def = powerDefinitions.has(id)
        ? powerAtLevel(id, level)
        : undefined;
      const node = touchSlot(element('div', 'hud__power'), key);
      if (!def) node.classList.add('hud__power--empty');
      const value = element('span', 'hud__power-cooldown', '');
      const denial = createFlash('hud__power-denial');
      node.append(
        element('span', 'hud__power-face'),
        ...(def ? [createPowerIcon(def.id, 'hud__power-icon')] : []),
        element('span', 'hud__power-shade'),
        setInputGlyph(element('kbd', 'hud__power-key'), key),
        element('span', 'hud__power-name', def?.name ?? text.empty),
        element('span', 'hud__power-jammed', text.jammed),
        value,
        denial.node,
      );
      if (def) {
        const pips = element('span', 'hud__power-level');
        pips.setAttribute(
          'aria-label',
          text.powerLevel.replace('{n}', String(level)),
        );
        for (let i = 1; i <= 3; i++)
          pips.append(element('i', i <= level ? 'is-on' : ''));
        node.append(pips);
      }
      node.style.setProperty('--cd', '0');
      this.powers.append(node);
      this.powerSlots.push({
        id: def?.id ?? '',
        cost: def?.cost ?? 0,
        total: 0,
        remaining: 0,
        active: 0,
        activeTotal: 0,
        paused: false,
        cd: '0',
        node,
        value,
        denial,
      });
    }
    this.refreshDim();
    this.death.hidden = true;
    this.denial.node.hidden = true;
    this.damage.node.hidden = true;
    this.damageDir.node.hidden = true;
    this.hitMarker.node.hidden = true;
    this.banner.node.hidden = true;
    this.toast.node.hidden = true;
    this.blade.hidden = true;
    this.lowHealth.hidden = true;
    this.executeHint.hidden = true;
    this.overheated = false;
    this.overheat.hidden = true;
    this.heat.node.classList.remove('hud__meter--overheated');
    this.restoreFocus();
  }

  /** Obrót kamery (rad), by znacznik kierunku obrażeń podążał za widokiem. */
  /** Celowanie 0–1: celownik wygasa podczas podnoszenia przyrządów do oka. */
  setAim(aim: number): void {
    if (this.disposed || !this.crosshair) return;
    const k = Math.round(Math.min(1, Math.max(0, aim)) * 100) / 100;
    if (k === this.aim) return;
    this.aim = k;
    this.crosshair.style.setProperty('--aim', String(k));
    this.updateCrosshair();
  }

  setViewYaw(yaw: number): void {
    if (this.disposed) return;
    this.refreshFlashes();
    this.updateThreats(yaw);
    if (yaw === this.viewYaw) return;
    this.viewYaw = yaw;
    if (!this.damageDir.node.hidden) this.placeDamageDir(false);
  }

  /** Czas gracza, także 0 podczas hitstopu; bez odpytywania obiektów symulacji. */
  step(dt: number): void {
    if (this.disposed) return;
    this.refreshFlashes();
    if (!(dt > 0)) return;
    if (this.respawnPanelS > 0) {
      this.respawnPanelS -= dt;
      if (this.respawnPanelS <= 0) this.respawnPanel.hidden = true;
    }
    if (this.traitMessages.length && this.toast.node.hidden) {
      this.showToast(this.traitMessages.shift()!);
      this.toast.node.style.color = '#fff1e4';
    }
    this.perkHud.step(dt);
    this.hitPriorityS = Math.max(0, this.hitPriorityS - dt);
    for (const slot of this.powerSlots) {
      if (slot.active > 0) {
        slot.active = Math.max(0, slot.active - dt);
        this.showCooldown(slot);
      }
      if (!(slot.remaining > 0) || slot.paused) continue;
      slot.remaining = Math.max(0, slot.remaining - dt);
      if (slot.remaining < Number.EPSILON * 16) slot.remaining = 0;
      this.showCooldown(slot);
    }
  }

  private refreshFlashes(): void {
    const disabled = !loadSettings().flashes;
    if (this.root.classList.contains('hud--no-flashes') !== disabled)
      this.root.classList.toggle('hud--no-flashes', disabled);
  }

  private updateThreats(yaw: number): void {
    if (!this.opts.threats || !this.opts.threatOrigin) return;
    const sources = this.opts.threats();
    const active = new Set(
      sources
        .filter(
          (s) =>
            !s.removed &&
            (s.current.state === 'telegraph' || s.current.state === 'aim'),
        )
        .map((s) => s.id),
    );
    for (const id of this.telegraphs.keys())
      if (!active.has(id)) this.telegraphs.delete(id);
    const k = tuning.vfx;
    const indicators = selectThreatIndicators(
      sources,
      this.telegraphs,
      this.opts.threatOrigin(),
      yaw,
      {
        radiusM: k.threatRadiusM,
        halfAngleDeg: k.threatHalfAngleDeg,
        maxIndicators: k.threatMaxIndicators,
      },
    );
    this.threatNodes.forEach((node, index) => {
      const indicator = indicators[index];
      node.hidden = !indicator;
      if (!indicator) return;
      node.dataset.kind = indicator.kind;
      node.style.setProperty('--angle', `${indicator.angleDeg}deg`);
      node.style.setProperty('--progress', String(indicator.progress));
      node.style.setProperty(
        '--threat-color',
        indicator.kind === 'heavy'
          ? k.heavyTelegraphColor
          : tuning.render.enemy,
      );
      node.style.setProperty('--threat-end', k.heavyTelegraphEndColor);
      node.style.setProperty(
        '--white',
        `${
          Math.max(
            0,
            Math.min(
              1,
              (indicator.progress - (1 - k.heavyTelegraphEndFraction)) /
                Math.max(k.heavyTelegraphEndFraction, Number.EPSILON),
            ),
          ) * 100
        }%`,
      );
    });
  }

  private placeDamageDir(force: boolean): void {
    if (!this.damageDirection) return;
    const angle = Math.round(
      damageIndicatorAngle(this.damageDirection, this.viewYaw),
    );
    if (!force && angle === this.shownAngle) return;
    this.shownAngle = angle;
    this.damageDir.node.style.setProperty('--angle', `${angle}deg`);
  }

  private showWeapon(id: string): void {
    const def = weaponDefinitions.get(id);
    this.bow = def?.fireMode === 'lob' && !!def.draw;
    this.updateCrosshair();
    this.heat.node.hidden = this.bow || !heatBarVisible(weaponCategoryOf(id));
    const name = def?.name ?? text.empty;
    setText(this.weaponName, name);
    this.weaponArt.style.backgroundImage = def
      ? itemImage('weapon', id)
      : 'none';
    // Długie jedno słowo (np. „Rozpraszacz”) dostaje mniejszy krój zamiast łamania w środku słowa.
    const longest = Math.max(
      0,
      ...name.split(/\s+/).map((word) => word.length),
    );
    this.weaponName.classList.toggle(
      'hud__weapon-name--long',
      longest > WEAPON_NAME_LONG_WORD,
    );
  }

  private setActiveSlot(slot: number): void {
    if (slot === this.activeSlot) return;
    this.activeSlot = slot;
    [...this.slots.children].forEach((child, index) =>
      child.classList.toggle('hud__slot--active', index === slot),
    );
  }

  /** Ikona gadżetu (slot 4) z pierścieniem odnowienia; ukryta, gdy slot jest pusty. */
  private setGadget(id: string | null): void {
    this.gadgetId = id ?? '';
    this.gadgetCd = '';
    this.gadget.hidden = id === null;
    this.gadget.replaceChildren();
    if (id === null) return;
    setText(this.gadgetName, weaponDefinitions.get(id)?.name ?? text.empty);
    this.gadget.append(
      element('span', 'hud__gadget-ring'),
      setInputGlyph(element('kbd', 'hud__gadget-key'), 'weapon4'),
      this.gadgetName,
      this.gadgetTime,
    );
    this.gadget.setAttribute('aria-label', text.gadget);
    this.showGadgetCharge(0, 1);
  }

  private showGadgetCharge(remainingS: number, totalS: number): void {
    const fraction =
      remainingS > 0 && totalS > 0 ? Math.min(1, remainingS / totalS) : 0;
    const cd = fraction.toFixed(2);
    if (cd !== this.gadgetCd) {
      this.gadgetCd = cd;
      this.gadget.style.setProperty('--cd', cd);
    }
    this.gadget.dataset.ready = String(remainingS <= 0);
    setText(
      this.gadgetTime,
      remainingS > 0
        ? `${remainingS.toFixed(1)} ${text.seconds}`
        : text.gadgetReady,
    );
  }

  private setRemaining(count: number): void {
    this.remaining = count;
    setText(this.waveLeft, `${text.enemiesLeft} ${count}`);
    this.waveFill.style.setProperty(
      '--p',
      ratioOf(count, this.waveCount).toFixed(3),
    );
  }

  private showBanner(content: string, clear: boolean): void {
    setText(this.banner.node, content);
    this.banner.node.classList.toggle('hud__banner--clear', clear);
    this.banner.show();
  }

  private setJammed(active: boolean): void {
    this.jammed = active;
    this.refreshDim();
  }

  private affords(cost: number): boolean {
    return this.opts.affords?.(cost) ?? this.energy >= cost;
  }

  private refreshDim(): void {
    let any = false;
    let affordable = false;
    for (const slot of this.powerSlots) {
      const dim = slot.id !== '' && (this.jammed || !this.affords(slot.cost));
      slot.node.classList.toggle(
        'hud__power--jammed',
        this.jammed && slot.id !== '',
      );
      if (slot.node.classList.contains('hud__power--dim') !== dim)
        slot.node.classList.toggle('hud__power--dim', dim);
      if (slot.id === '' || this.jammed) continue;
      // Pasek energii gaśnie dopiero, gdy nie starcza na żaden spell.
      if (!dim) affordable = true;
      any = true;
    }
    const empty = any && !affordable;
    if (this.energyMeter.hasAttribute('data-empty') !== empty)
      this.energyMeter.toggleAttribute('data-empty', empty);
  }

  private setCooldownFill(
    slot: (typeof this.powerSlots)[number],
    fraction: number,
  ): void {
    const cd = fraction.toFixed(2);
    if (cd === slot.cd) return;
    slot.cd = cd;
    slot.node.style.setProperty('--cd', cd);
  }

  private showEchoCharge(charge: number | null, total: number): void {
    this.echoCharge.hidden = charge === null;
    if (charge === null) return;
    setText(this.echoCharge, '●'.repeat(charge) + '○'.repeat(total - charge));
    this.echoCharge.setAttribute(
      'aria-label',
      `${echo.name} ${charge}/${total}`,
    );
  }

  private showCooldown(slot: (typeof this.powerSlots)[number]): void {
    // Działający efekt ma pierwszeństwo przed odnowieniem: gracz pyta najpierw, ile jeszcze ma osłony.
    const active = slot.active > 0;
    const shown = active ? slot.active : slot.remaining;
    setText(slot.value, shown > 0 ? `${shown.toFixed(1)} ${text.seconds}` : '');
    const state = active
      ? 'active'
      : slot.remaining <= 0
        ? 'ready'
        : slot.paused
          ? 'paused'
          : 'cooling';
    if (slot.node.dataset.state !== state) {
      slot.node.dataset.state = state;
      slot.node.title =
        state === 'active'
          ? text.powerActive
          : state === 'paused'
            ? text.powerPaused
            : '';
    }
    if (active)
      slot.node.style.setProperty(
        '--active',
        (slot.active / Math.max(slot.activeTotal, 1e-6)).toFixed(2),
      );
    this.setCooldownFill(
      slot,
      slot.remaining > 0 && slot.total > 0
        ? Math.min(1, slot.remaining / slot.total)
        : 0,
    );
  }

  private readonly endFire = (event: AnimationEvent): void => {
    if (event.target === this.crosshairTicks)
      this.crosshairTicks.classList.remove('hud__crosshair-ticks--fire');
  };

  private readonly retry = (): void => {
    if (this.disposed || this.death.hidden) return;
    this.death.hidden = true;
    this.restoreFocus();
    this.opts.onRetry?.();
  };

  private readonly changeBuild = (): void => {
    if (this.disposed || this.death.hidden) return;
    this.death.hidden = true;
    this.previousFocus = null;
    this.changeBuildButton.blur();
    this.opts.onChangeBuild?.();
  };

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (this.death.hidden || event.repeat) return;
    const target = event.target;
    if (
      target instanceof Element &&
      (target === this.changeBuildButton ||
        (!this.death.contains(target) &&
          target.closest('dialog, input, textarea, select')))
    )
      return;
    if (
      event.key !== 'Enter' &&
      event.code !== 'KeyR' &&
      event.key.toLowerCase() !== 'r'
    )
      return;
    event.preventDefault();
    event.stopPropagation();
    this.retry();
  };

  private restoreFocus(): void {
    if (this.previousFocus?.isConnected) this.previousFocus.focus();
    else this.retryButton.blur();
    this.previousFocus = null;
  }

  dispose(): void {
    this.concealment.remove();
    this.executeHint.remove();
    if (this.disposed) return;
    this.disposed = true;
    for (const unsubscribe of this.unsubscribe) unsubscribe();
    window.removeEventListener('keydown', this.onKeyDown, true);
    this.retryButton.removeEventListener('click', this.retry);
    this.changeBuildButton.removeEventListener('click', this.changeBuild);
    this.crosshairTicks.removeEventListener('animationend', this.endFire);
    this.runHud.dispose();
    this.perkHud.dispose();
    this.denial.dispose();
    this.damage.dispose();
    this.damageDir.dispose();
    this.hitMarker.dispose();
    this.banner.dispose();
    this.toast.dispose();
    for (const slot of this.powerSlots) slot.denial.dispose();
    this.restoreFocus();
    this.root.remove();
  }
}
