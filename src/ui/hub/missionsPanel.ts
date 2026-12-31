import copy from '../../data/ui/gameplay.pl.json';
import { tuning } from '../../core/tuning';
import { format } from '../../core/i18n';
import { z } from 'zod';
import { weeklyChallenge, currentWeek, weeklyRules } from '../../world/weekly';
import { raceTime } from '../../world/speedrun';
import rematchText from '../../data/ui/rematch.pl.json';
import {
  highestRematchTier,
  rematchConditions,
  rematchRules,
  rematchUnlocked,
  REMATCH_TIERS,
  type RematchTier,
} from '../../world/rematch';
import speedrunText from '../../data/ui/speedrun.pl.json';
import { medalBadge } from '../speedrunSummary';
import { loadoutDefinitions } from '../../progression/loadout';
import { freeplayUnlocked } from '../../core/endlessSave';
import { isModeLocked } from '../../world/lockedModes';
import { freeplayText, endlessRecordLabel } from '../endlessScreens';
import endlessText from '../../data/ui/endless.pl.json';
import type { ModeId } from '../../world/modeSchema';
import modeText from '../../data/ui/modes.pl.json';
import { missionDefinitions } from '../../world/missions';
import { isOptional, type MissionDefinition } from '../../world/missionSchema';
import { MissionDialogue } from '../missionDialogue';
import '../missionUi.css';
import missionText from '../../data/ui/missionDialogue.pl.json';
import textData from '../../data/ui/missions.pl.json';
import { threatLevels } from '../../progression/threatSchema';
import type { ThreatLevel } from '../../progression/threatSchema';
import { playUiSound } from '../../audio/uiSounds';
import uiText from '../../data/ui/ui.pl.json';
import { uiButton } from '../components/button';
import { createStepper } from '../components/controls';
import { el, uniqueId } from '../components/dom';
import { bindUiFeedback } from '../components/feedback';
import type { HubPanel, HubPanelFactory } from './hubPanel';
import { createSquadPicker } from '../squadPicker';
import { squadParam } from '../../allies/roster';
import { missionArt, missionArtImage } from '../missionArt';
import { missionIcon } from './missionIcons';
import { runRewardsConfig } from '../../progression/runRewardCards';
import type { MissionIconKind } from './missionIcons';
import './missionsPanel.css';

const text = z
  .object({
    firstClear: z.object({
      reward: z.string(),
      claimed: z.string(),
    }),
    groups: z.object({
      story: z.string(),
      side: z.string(),
      modes: z.string(),
      run: z.string(),
    }),
    types: z.object({
      story: z.string(),
      side: z.string(),
      mode: z.string(),
      run: z.string(),
    }),
    carousel: z.object({
      previous: z.string(),
      next: z.string(),
      goal: z.string(),
      change: z.string(),
      progress: z.string(),
      start: z.string(),
      role: z.string(),
      briefing: z.string(),
    }),
    cardReward: z.string(),
    threatBadge: z.string(),
    boardLabel: z.string(),
    detailsLabel: z.string(),
    levelCaption: z.string(),
    sector: z.object({ name: z.string(), description: z.string() }),
    threat: z.object({
      heading: z.string(),
      level: z.string(),
      recommended: z.string(),
      locked: z.string(),
      modifiers: z.string(),
      baseline: z.string(),
      reward: z.string(),
      baseReward: z.string(),
      victoryData: z.string(),
      saveError: z.string(),
    }),
    seed: z.object({ label: z.string(), placeholder: z.string() }),
    start: z.string(),
  })
  .parse(textData.missions);

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ''));

const percent = (fraction: number): number => Math.round(fraction * 100);

/** Seed runu z kryjówki: czysto interfejsowy (symulacja dostaje go przez URL), więc nie przechodzi przez `Rng`. */
function defaultRunSeed(): string {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), (value) =>
    value.toString(16),
  ).join('-');
}

function detailLines(level: ThreatLevel): string[] {
  const neutral =
    level.enemyHealth === 0 &&
    level.enemyDamage === 0 &&
    level.budgetMult === 1;
  const lines = [
    neutral
      ? text.threat.baseline
      : fill(text.threat.modifiers, {
          health: percent(level.enemyHealth),
          damage: percent(level.enemyDamage),
          budget: percent(level.budgetMult - 1),
        }),
    level.rewardMult === 1
      ? text.threat.baseReward
      : fill(text.threat.reward, { percent: percent(level.rewardMult - 1) }),
  ];
  if (level.victoryData > 0)
    lines.push(fill(text.threat.victoryData, { count: level.victoryData }));
  return lines;
}

interface Entry {
  key: string;
  title: string;
  type: string;
  icon: MissionIconKind;
  description: string;
  mission?: MissionDefinition;
  mode?: ModeId;
  launch: string;
  shortcut: HTMLButtonElement;
  state: HTMLElement;
}

export const createMissionsPanel: HubPanelFactory = (ctx): HubPanel => {
  const { manager } = ctx;
  const root = el('div', 'missions-panel');
  root.dataset.panel = 'missions';
  root.setAttribute('role', 'region');
  root.setAttribute('aria-label', text.boardLabel);
  root.setAttribute('aria-roledescription', text.carousel.role);
  let disposed = false;
  let busy = false;
  let dialogue: MissionDialogue | undefined;
  const squadPicker = createSquadPicker({
    completed: () => manager.state.campaign.completed,
  });

  const shortcuts = el('nav', 'missions-panel__shortcuts');
  shortcuts.setAttribute('aria-label', text.groups.modes);
  const stage = el('div', 'missions-panel__stage');
  stage.tabIndex = -1;
  const tile = el('article', 'mission-card');
  const cover = el('div', 'mission-card__cover');
  const art = missionArtImage('regular', 'mission-card__art');
  art.loading = 'eager';
  const type = el('span', 'mission-card__type');
  const threat = el('span', 'mission-card__difficulty');
  const sectorName = el('h2', 'missions-panel__sector-name');
  sectorName.id = uniqueId('mission-name');
  tile.setAttribute('aria-labelledby', sectorName.id);
  const stateLabel = el('p', 'mission-card__state');
  const legend = el('div', 'mission-card__legend');
  legend.append(type, threat, sectorName, stateLabel);
  cover.append(art, legend);
  const briefing = el('section', 'missions-panel__briefing ui-scroll');
  briefing.dataset.missionBriefing = '';
  briefing.hidden = true;

  const side = el('div', 'missions-panel__side');
  const content = el('div', 'missions-panel__content ui-scroll');
  content.setAttribute('role', 'region');
  content.setAttribute('aria-label', text.detailsLabel);
  const sector = el('section', 'missions-panel__sector');
  const sectorDescription = el('p', 'missions-panel__sector-text');
  const goal = el('p', 'missions-panel__goal');
  const firstClear = el('p', 'missions-panel__reward');
  firstClear.dataset.firstClear = '';
  sector.append(sectorDescription, goal, firstClear);
  const announcement = el('span', 'ui-sr');
  announcement.setAttribute('aria-live', 'polite');
  announcement.setAttribute('aria-atomic', 'true');
  const progress = el('section', 'missions-panel__progress');
  progress.dataset.missionList = '';
  const count = el('span', 'missions-panel__count');
  const markers = el('div', 'missions-panel__markers');
  markers.setAttribute('role', 'group');
  markers.setAttribute('aria-label', text.groups.story);
  const sideTitle = el('span', 'missions-panel__contracts', text.groups.side);
  progress.append(count, markers);
  const heading = el(
    'h3',
    'missions-panel__heading ui-heading',
    text.threat.heading,
  );
  const list = el('div', 'missions-panel__levels');
  list.setAttribute('role', 'group');
  list.setAttribute('aria-label', text.threat.heading);
  const caption = el('p', 'missions-panel__caption');
  const details = el('ul', 'missions-panel__details');
  details.setAttribute('aria-live', 'polite');
  const threatOptions = el('div', 'missions-panel__threat-options');
  threatOptions.id = uniqueId('mission-threat');
  threatOptions.append(heading, list, caption, details);
  const threatToggle = el('button', 'missions-panel__threat-toggle');
  threatToggle.type = 'button';
  threatToggle.setAttribute('aria-controls', threatOptions.id);
  threatToggle.setAttribute('aria-expanded', 'false');
  threatToggle.addEventListener('click', () => {
    const expanded = threatToggle.getAttribute('aria-expanded') === 'true';
    threatToggle.setAttribute('aria-expanded', String(!expanded));
    if (!expanded) content.scrollTop = 0;
  });
  bindUiFeedback(threatToggle, 'tab');
  cover.append(threatToggle);
  const status = el('p', 'missions-panel__status');
  status.setAttribute('role', 'status');

  const challenge = weeklyChallenge(currentWeek(ctx.debug ?? false));
  let record = endlessRecordLabel(null);
  let weeklyRecord = endlessRecordLabel(null);
  if (freeplayUnlocked(manager.state.campaign.completed)) {
    void ctx.freeplayBest?.().then(
      (best) => {
        record = endlessRecordLabel(best);
        if (!disposed) refresh();
      },
      () => {
        record = endlessText.loadError;
        if (!disposed) refresh();
      },
    );
    void ctx.weeklyBest?.(challenge.key).then(
      (best) => {
        weeklyRecord = endlessRecordLabel(best);
        if (!disposed) refresh();
      },
      () => {
        weeklyRecord = endlessText.loadError;
        if (!disposed) refresh();
      },
    );
  }

  const entries: Entry[] = [];
  let current: Entry;
  let visible: Entry[] = [];
  function add(data: Omit<Entry, 'shortcut' | 'state'>): Entry {
    const { mission, key, title } = data;
    const shortcut = el('button', mission ? 'mission-marker' : 'mission-link');
    shortcut.type = 'button';
    const state = el('span', 'ui-sr');
    const entry = { ...data, shortcut, state };
    if (mission) {
      shortcut.dataset.mission = key;
      shortcut.dataset.padAdjust = '';
      shortcut.append(
        el('span', 'ui-num', String(mission.number).padStart(2, '0')),
        el('span', 'ui-sr', title),
        state,
      );
      markers.append(shortcut);
    } else {
      if (key === 'regular') shortcut.dataset.mission = key;
      else shortcut.dataset.mode = key;
      shortcut.append(title, state);
      shortcuts.append(shortcut);
    }
    shortcut.addEventListener('click', () => {
      const active = current === entry;
      choose(entry);
      if (locked(entry)) {
        next.button.focus({ preventScroll: true });
        playUiSound('error');
      } else if (mission && active) openBriefing(mission);
      else start.focus({ preventScroll: true });
    });
    bindUiFeedback(shortcut, false);
    entries.push(entry);
    return entry;
  }

  const sorted = [...missionDefinitions.values()].sort(
    (a, b) => a.number - b.number,
  );
  for (const mission of sorted) {
    if (mission.kind === 'side' && !sideTitle.parentElement)
      markers.append(sideTitle);
    add({
      key: mission.id,
      title: mission.title,
      icon: 'story',
      type: mission.kind === 'side' ? text.types.side : text.types.story,
      mission,
      description: mission.summary,
      launch: text.carousel.briefing,
    });
  }
  const story = el('button', 'mission-link', text.groups.story);
  story.type = 'button';
  story.addEventListener('click', () => choose(latest()));
  bindUiFeedback(story, 'tab');
  shortcuts.append(story);
  add({
    key: 'regular',
    title: missionText.regular,
    type: text.types.run,
    icon: 'run',
    description: text.sector.description,
    launch: text.start,
  });
  for (const mode of ['conquest', 'assault', 'heist'] as const) {
    const definition =
      mode === 'conquest'
        ? { ...modeText, title: modeText.conquest }
        : modeText[mode];
    add({
      key: mode,
      mode,
      icon: mode,
      title: definition.title,
      type: text.types.mode,
      description: definition.description,
      launch: definition.start,
    });
  }
  add({
    key: 'freeplay',
    title: freeplayText.title,
    icon: 'run',
    type: text.groups.modes,
    description: freeplayText.description,
    launch: text.carousel.start,
  });
  add({
    key: 'weekly',
    title: copy.weekly,
    icon: 'run',
    type: text.groups.modes,
    description: format(copy.weeklyGoal, {
      mutators: challenge.mutators.map((m) => m.name).join(' · '),
      loadout: loadoutDefinitions.get(challenge.loadout)?.name ?? copy.any,
      n: challenge.goal,
      data: weeklyRules.reward.data,
    }),
    launch: text.carousel.start,
  });
  add({
    key: 'rematch',
    title: rematchText.title,
    icon: 'assault',
    type: text.types.mode,
    description: rematchText.description,
    launch: rematchText.start,
  });
  for (const title of modeText.soon) {
    add({
      key: 'soon',
      title,
      icon: 'assault',
      type: text.types.mode,
      description: missionText.soon,
      launch: missionText.soon,
    });
  }
  if (ctx.missionSave) {
    const { missionId } = ctx.missionSave;
    const resume = uiButton({
      label: `${missionText.continueMission} · ${missionDefinitions.get(missionId)?.title ?? missionId}`,
      onClick: () =>
        ctx.navigate(
          `?scene=mission&mission=${encodeURIComponent(missionId)}&continue=1`,
        ),
    });
    resume.dataset.action = 'continue-mission';
    resume.prepend(missionIcon('continue'));
    shortcuts.prepend(resume);
  }

  function openBriefing(mission: MissionDefinition): void {
    threatToggle.setAttribute('aria-expanded', 'false');
    content.scrollTop = 0;
    const back = uiButton({
      label: missionText.back,
      variant: 'secondary',
      sound: 'back',
      onClick: () => {
        dialogue?.dispose();
        dialogue = undefined;
        briefing.replaceChildren();
        briefing.hidden = true;
        render();
        start.focus({ preventScroll: true });
      },
    });
    back.dataset.padBack = '';
    const title = `${missionText.briefing} · ${mission.title}`;
    dialogue = new MissionDialogue([
      ...(mission.interlude ? [{ ...mission.interlude, interlude: true }] : []),
      { title, lines: mission.briefing },
    ]);
    const briefingHeading = el('h3', 'ui-heading', title);
    briefingHeading.hidden = !dialogue.root.hidden;
    briefing.replaceChildren(
      missionArtImage(mission.id, 'missions-panel__briefing-art'),
      briefingHeading,
      dialogue.root,
      back,
    );
    briefing.hidden = false;
    render();
    (dialogue.root.hidden ? back : dialogue.root).focus();
  }

  async function select(level: number): Promise<void> {
    const { max, selected } = manager.state.threat;
    if (busy || disposed || level > max) {
      if (level > max) playUiSound('error');
      return;
    }
    if (level === selected) return;
    busy = true;
    try {
      manager.selectThreat(level);
      await ctx.save();
      status.textContent = '';
    } catch (error) {
      status.textContent =
        error instanceof Error ? error.message : text.threat.saveError;
      playUiSound('error');
    } finally {
      busy = false;
    }
    if (!disposed) refresh();
  }

  const buttons = threatLevels.map((level) => {
    const button = el('button', 'missions-panel__level ui-interactive');
    button.type = 'button';
    button.dataset.level = String(level.level);
    button.append(el('strong', 'ui-num', String(level.level)));
    // Pełny opis dla czytników i podpowiedzi; na kafelku widać tylko numer.
    const label = el(
      'span',
      'ui-sr',
      `${fill(text.threat.level, { level: level.level })} · ${level.name}`,
    );
    const note = el('span', 'ui-sr missions-panel__note');
    button.append(label, note);
    button.title = level.name;
    button.addEventListener('click', () => void select(level.level));
    bindUiFeedback(button, false);
    list.append(button);
    return { level, button, note };
  });

  const highestTier = () => highestRematchTier(manager.state.rematch);
  let rematchTier = String(highestTier()) as RematchTier;
  const rematchSection = el('section', 'missions-panel__rematch');
  const rematchList = el('div', 'missions-panel__levels');
  rematchList.setAttribute('role', 'group');
  rematchList.setAttribute('aria-label', rematchText.tierHeading);
  const rematchCaption = el('p', 'missions-panel__caption');
  const rematchDetails = el('ul', 'missions-panel__details');
  rematchDetails.setAttribute('aria-live', 'polite');
  rematchSection.append(
    el('h3', 'missions-panel__heading ui-heading', rematchText.tierHeading),
    rematchList,
    rematchCaption,
    rematchDetails,
  );
  /** Warunek walki: mutator areny na całą próbę. Pierwsza pozycja to próba bez warunku. */
  let condition: (typeof rematchConditions)[number] | null = null;
  const conditionDone = (id: string) =>
    manager.state.rematchConditions?.includes(id) ?? false;
  const conditionCaption = el('p', 'missions-panel__caption');
  conditionCaption.setAttribute('aria-live', 'polite');
  const conditionPicker = createStepper({
    label: rematchText.conditionHeading,
    values: [null, ...rematchConditions],
    index: 0,
    format: (value) =>
      value
        ? `${value.name}${conditionDone(value.id) ? ' ✓' : ''}`
        : rematchText.conditionNone,
    onChange: (value) => {
      condition = value;
      refreshRematch();
    },
  });
  conditionPicker.node.classList.add('missions-panel__condition');
  const conditionHeading = el('h3', 'missions-panel__heading ui-heading');
  rematchSection.append(
    conditionHeading,
    conditionPicker.node,
    conditionCaption,
  );
  const rematchTiers = REMATCH_TIERS.map((id) => {
    const button = el('button', 'missions-panel__level ui-interactive');
    button.type = 'button';
    button.dataset.tier = id;
    button.append(
      el('strong', 'ui-num', id),
      el('span', 'ui-sr', fill(rematchText.tier, { n: id })),
    );
    button.addEventListener('click', () => {
      if (Number(id) > highestTier()) {
        playUiSound('error');
        return;
      }
      rematchTier = id;
      refresh();
    });
    bindUiFeedback(button, false);
    rematchList.append(button);
    return { id, button };
  });
  function rematchTime(): string {
    const record = manager.state.rematch?.[rematchTier];
    return record?.bestS === undefined || record.bestS === null
      ? rematchText.noTime
      : `${rematchText.bestTime} ${raceTime(record.bestS)}`;
  }
  /** Stopnie, rekord i nagroda rewanży pod opisem karty. */
  function refreshRematch(): void {
    const highest = highestTier();
    const record = manager.state.rematch?.[rematchTier];
    for (const { id, button } of rematchTiers) {
      const locked = Number(id) > highest;
      button.setAttribute('aria-disabled', String(locked));
      button.setAttribute('aria-pressed', String(id === rematchTier));
      button.dataset.state = locked
        ? 'locked'
        : id === rematchTier
          ? 'selected'
          : 'available';
      button.title = locked
        ? fill(rematchText.tierLocked, { n: Number(id) - 1 })
        : fill(rematchText.tier, { n: id });
    }
    conditionHeading.textContent = `${rematchText.conditionHeading} · ${fill(
      rematchText.conditionCount,
      {
        n: rematchConditions.filter(({ id }) => conditionDone(id)).length,
        all: rematchConditions.length,
      },
    )}`;
    conditionCaption.textContent = condition
      ? `${condition.description} ${
          conditionDone(condition.id)
            ? rematchText.conditionClaimed
            : fill(rematchText.conditionReward, {
                n: rematchRules.conditions.reward,
              })
        }`
      : rematchText.conditionHint;
    rematchCaption.textContent = rematchText.tiers[rematchTier];
    rematchDetails.replaceChildren(
      ...[
        fill(rematchText.recommendedLevel, {
          n: rematchRules.recommendedLevel,
        }),
        ...(condition
          ? [rematchText.conditionNoRecord]
          : [
              rematchTime(),
              ...(record?.bosses
                ? [fill(rematchText.bestBosses, { n: record.bosses })]
                : []),
              record?.bestS !== undefined && record.bestS !== null
                ? rematchText.rewardClaimed
                : fill(rematchText.reward, {
                    n: rematchRules.tiers[rematchTier].reward,
                  }),
              ...(highest < 3
                ? [fill(rematchText.tierLocked, { n: highest })]
                : []),
            ]),
      ].map((line) => el('li', undefined, line)),
    );
  }

  const seedLabel = el('label', 'missions-panel__seed', text.seed.label);
  const seedInput = el('input', 'missions-panel__seed-input');
  seedInput.type = 'text';
  seedInput.placeholder = text.seed.placeholder;
  seedInput.autocomplete = 'off';
  seedLabel.append(seedInput);

  const race = uiButton({
    label: speedrunText.title,
    variant: 'secondary',
    onClick: () => {
      if (!race.hidden)
        ctx.navigate(
          '?' +
            new URLSearchParams({
              scene: 'mission',
              mission: current.key,
              speedrun: '1',
            }),
        );
    },
  });
  const best = el('span', 'mission-tile__record');
  race.querySelector('.ui-button__body')!.append(best);

  const start = uiButton({
    label: text.start,
    variant: 'primary',
    onClick: () => {
      if (locked(current)) return;
      const { mission: selectedMission, mode: selectedMode, key } = current;
      if (selectedMission && !dialogue) {
        openBriefing(selectedMission);
        return;
      }
      if (key === 'weekly') {
        ctx.navigate('?scene=weekly');
        return;
      }
      if (key === 'rematch') {
        const params = new URLSearchParams({
          scene: 'rematch',
          tier: rematchTier,
        });
        if (condition) params.set('condition', condition.id);
        if (seedInput.value.trim()) params.set('seed', seedInput.value.trim());
        ctx.navigate(`?${params}`);
        return;
      }
      if (key === 'freeplay') {
        const params = new URLSearchParams({ scene: 'freeplay' });
        const picks = squadPicker.selected();
        if (picks.length) params.set('squad', squadParam(picks));
        if (seedInput.value.trim()) params.set('seed', seedInput.value.trim());
        ctx.navigate(`?${params}`);
        return;
      }
      const params = new URLSearchParams({
        scene: selectedMission?.level ? 'mission' : 'run',
        loadout: 'meta',
      });
      const seed = seedInput.value.trim();
      params.set('seed', seed || defaultRunSeed());
      if (selectedMission) params.set('mission', selectedMission.id);
      if (selectedMode) params.set('mode', selectedMode);
      // Seed z losu: run może pominąć ostatnio grane mapy.
      if (!seed && !selectedMission && !selectedMode)
        params.set('randomSeed', '1');
      const squad = squadPicker.selected();
      if (!selectedMission?.level && squad.length > 0)
        params.set('squad', squadParam(squad));
      ctx.navigate(`?${params}`);
    },
  });
  start.classList.add('missions-panel__start');
  start.dataset.action = 'start-run';
  start.dataset.padAdjust = '';
  const footer = el('div', 'missions-panel__footer');
  footer.append(seedLabel, race, start);
  content.append(
    sector,
    threatOptions,
    rematchSection,
    status,
    squadPicker.root,
  );
  side.append(content, footer);
  tile.append(cover, briefing, side);

  function neighbour(direction: 1 | -1): Entry {
    return visible[
      (visible.indexOf(current) + direction + visible.length) % visible.length
    ]!;
  }
  function peek(direction: 1 | -1) {
    const button = el('button', 'missions-panel__peek');
    button.type = 'button';
    button.dataset.padAdjust = '';
    const label = direction < 0 ? text.carousel.previous : text.carousel.next;
    const arrow = el(
      'span',
      'missions-panel__arrow',
      direction < 0 ? '‹' : '›',
    );
    const title = el('span', 'missions-panel__peek-title');
    const image = missionArtImage('regular', 'mission-card__art');
    button.append(image, arrow, title);
    button.addEventListener('click', () => choose(neighbour(direction)));
    bindUiFeedback(button, 'tab');
    return {
      button,
      update() {
        const entry = neighbour(direction);
        showArt(image, entry);
        button.dataset.state = entry.shortcut.dataset.state;
        title.textContent = entry.title;
        button.setAttribute('aria-label', `${label} · ${entry.title}`);
      },
    };
  }
  const prev = peek(-1);
  const next = peek(1);
  stage.append(prev.button, tile, next.button);
  root.append(progress, stage, shortcuts, announcement);

  function showArt(image: HTMLImageElement, entry: Entry): void {
    const url = missionArt(entry.key);
    image.hidden = !url;
    if (url && image.getAttribute('src') !== url) image.src = url;
  }
  function locked(entry: Entry): boolean {
    return entry.shortcut.getAttribute('aria-disabled') === 'true';
  }
  function latest(): Entry {
    return (
      [...visible]
        .reverse()
        .find(
          (entry) =>
            entry.mission && entry.mission.kind !== 'side' && !locked(entry),
        ) ?? visible[0]!
    );
  }

  function choose(entry: Entry): void {
    if (dialogue || entry === current || !visible.includes(entry)) return;
    const direction = entry === neighbour(-1) ? 'prev' : 'next';
    const focused = document.activeElement;
    current = entry;
    threatToggle.setAttribute('aria-expanded', 'false');
    content.scrollTop = 0;
    render();
    cover.dataset.direction = direction;
    cover.getAnimations?.().forEach((animation) => {
      animation.currentTime = 0;
    });
    if (markers.contains(focused) && entry.mission) {
      (locked(entry) ? next.button : entry.shortcut).focus({
        preventScroll: true,
      });
    } else if (
      focused instanceof HTMLElement &&
      root.contains(focused) &&
      (markers.contains(focused) ||
        focused.closest('[hidden], [aria-disabled="true"]'))
    ) {
      (locked(entry) ? next.button : start).focus({ preventScroll: true });
    }
  }
  function cycleTab(direction: 1 | -1): void {
    if (disposed || dialogue || document.activeElement === seedInput) return;
    const focused = document.activeElement;
    choose(neighbour(direction));
    // Po obejrzeniu blokady A/Enter znów zatwierdza wybór, zamiast przewijać dalej.
    if (
      (focused === prev.button || focused === next.button) &&
      !locked(current)
    )
      start.focus({ preventScroll: true });
  }
  root.addEventListener('keydown', (event) => {
    if (
      dialogue ||
      event.defaultPrevented ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.target instanceof HTMLInputElement
    )
      return;
    const left =
      event.key === 'ArrowLeft' ||
      event.code === 'KeyA' ||
      event.key.toLowerCase() === 'a';
    const right =
      event.key === 'ArrowRight' ||
      event.code === 'KeyD' ||
      event.key.toLowerCase() === 'd';
    if (!left && !right) return;
    event.preventDefault();
    cycleTab(left ? -1 : 1);
  });

  let lastWheel = -Infinity;
  stage.addEventListener(
    'wheel',
    (event) => {
      if (dialogue || event.ctrlKey || event.target instanceof HTMLInputElement)
        return;
      const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
      if (
        !horizontal &&
        event.target instanceof Node &&
        content.contains(event.target) &&
        content.scrollHeight > content.clientHeight
      )
        return;
      const delta = horizontal ? event.deltaX : event.deltaY;
      if (!delta) return;
      event.preventDefault();
      const elapsed = event.timeStamp - lastWheel;
      lastWheel = event.timeStamp;
      if (elapsed >= tuning.ui.missionBoard.wheelPauseMs)
        choose(neighbour(delta > 0 ? 1 : -1));
    },
    { passive: false },
  );

  let drag: { id: number; x: number; y: number } | undefined;
  stage.addEventListener('pointerdown', (event) => {
    if (
      dialogue ||
      !event.isPrimary ||
      event.pointerType !== 'touch' ||
      (event.target instanceof Element && event.target.closest('input,button'))
    )
      return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    stage.setPointerCapture?.(event.pointerId);
  });
  stage.addEventListener('pointercancel', () => {
    drag = undefined;
  });
  stage.addEventListener('pointerup', (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x,
      dy = event.clientY - drag.y;
    drag = undefined;
    if (
      Math.abs(dx) >= tuning.ui.missionBoard.swipePx &&
      Math.abs(dx) > Math.abs(dy)
    )
      choose(neighbour(dx < 0 ? 1 : -1));
  });

  function render(): void {
    const { mission, key, shortcut } = current;
    const briefingOpen = !!dialogue;
    const weekly = key === 'weekly';
    const rematch = key === 'rematch';
    const title = key === 'regular' ? text.sector.name : current.title;
    tile.dataset.selection = key;
    tile.dataset.state = shortcut.dataset.state;
    const unavailable = locked(current);
    const completed = shortcut.dataset.state === 'completed';
    shortcuts.hidden =
      progress.hidden =
      cover.hidden =
      prev.button.hidden =
      next.button.hidden =
        briefingOpen;
    root.classList.toggle('missions-panel--briefing', briefingOpen);
    showArt(art, current);
    prev.update();
    next.update();
    type.replaceChildren(
      missionIcon(current.icon),
      mission
        ? `${current.type} ${String(mission.number).padStart(2, '0')}`
        : current.type,
    );
    threat.hidden = weekly || rematch || key === 'freeplay' || key === 'soon';
    threat.textContent = fill(text.threatBadge, {
      level: manager.state.threat.selected,
    });
    sectorName.textContent = title;
    stateLabel.textContent = current.state.textContent;
    const message = `${title} · ${stateLabel.textContent}`;
    if (announcement.textContent !== message)
      announcement.textContent = message;
    // Krótkie wprowadzenie na karcie, pełny opis pozostaje w odprawie.
    sectorDescription.textContent =
      mission && !briefingOpen
        ? current.description.split(/(?<=[.!?])\s+/, 1)[0]!
        : current.description;
    const objective = mission?.objectives.find((o) => !isOptional(o));
    goal.hidden = !objective;
    goal.replaceChildren(
      el('strong', undefined, text.carousel.goal),
      objective?.label ?? '',
    );
    firstClear.hidden = !mission?.level;
    firstClear.title = mission?.level
      ? fill(text.cardReward, { data: mission.rewards.firstClear.data })
      : '';
    firstClear.textContent = !mission?.level
      ? ''
      : completed
        ? fill(text.firstClear.claimed, {
            percent: Math.round(runRewardsConfig.missionRepeatMult * 100),
          })
        : fill(text.firstClear.reward, {
            data: mission.rewards.firstClear.data,
          });
    squadPicker.root.hidden = !!mission || weekly || rematch;
    rematchSection.hidden = !rematch || unavailable;
    threatToggle.hidden =
      threatOptions.hidden =
      heading.hidden =
      list.hidden =
      caption.hidden =
      details.hidden =
        briefingOpen || weekly || rematch || key === 'freeplay';
    seedLabel.hidden = weekly;
    start.setAttribute('aria-disabled', String(unavailable));
    const label = briefingOpen
      ? missionText.start
      : unavailable
        ? mission && shortcut.dataset.state !== 'soon'
          ? missionText.locked
          : current.state.textContent!
        : current.launch;
    start.querySelector('.ui-button__label')!.textContent = label;
    start.setAttribute('aria-label', label);
    race.hidden =
      briefingOpen || !mission || mission.kind === 'side' || !completed;
    if (!race.hidden) {
      race.dataset.speedrun = key;
      race.setAttribute('aria-label', `${speedrunText.title} · ${title}`);
      const record = manager.state.speedrun[key];
      best.hidden = !record;
      best.replaceChildren();
      race.removeAttribute('aria-description');
      if (record) {
        const time = raceTime(record.bestS);
        const badge = medalBadge(record.medal);
        best.append(el('span', 'mission-tile__time', time), badge);
        race.setAttribute(
          'aria-description',
          `${speedrunText.bestTime} ${time} · ${badge.textContent}`,
        );
      }
    } else delete race.dataset.speedrun;
    story.setAttribute('aria-pressed', String(!!mission));
    for (const entry of visible) {
      entry.shortcut.setAttribute('aria-pressed', String(current === entry));
      if (entry.mission) entry.shortcut.tabIndex = entry === current ? 0 : -1;
    }
    if (!briefingOpen && root.isConnected)
      shortcut.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }

  function refresh(): void {
    const state = manager.state;
    squadPicker.refresh();
    const completed = state.campaign.completed;
    const available = freeplayUnlocked(completed);
    let total = 0,
      done = 0;
    for (const entry of entries) {
      const { key, shortcut, mission } = entry;
      const sideMission = mission?.kind === 'side';
      shortcut.hidden =
        sideMission && !state.sideMissions?.accepted.includes(key);
      if (shortcut.hidden) continue;
      let status = 'available';
      let label = missionText.available;
      if (mission) {
        const missing = mission.requires.filter(
          (id) => !completed.includes(id),
        );
        if (!sideMission) {
          total++;
          if (completed.includes(key)) done++;
        }
        if (!mission.level) {
          status = 'soon';
          label = missionText.soon;
        } else if (missing.length) {
          status = 'locked';
          label = `${missionText.locked} · ${missionText.requires}${missing.map((id) => missionDefinitions.get(id)?.title ?? id).join(', ')}`;
        } else if (
          sideMission
            ? state.sideMissions?.completed.includes(key)
            : completed.includes(key)
        ) {
          status = 'completed';
          label = missionText.completed;
        }
      } else if (
        (entry.mode && isModeLocked(entry.mode)) ||
        ((key === 'weekly' || key === 'freeplay') && isModeLocked(key))
      ) {
        status = 'locked';
        label = modeText.locked;
      } else if (key === 'weekly' || key === 'freeplay') {
        if (!available) {
          status = 'locked';
          label = freeplayText.locked;
        } else
          label =
            key === 'freeplay'
              ? record
              : [
                  challenge.week,
                  weeklyRecord,
                  state.weekly.lastClaimedWeek === challenge.week
                    ? copy.claimed
                    : '',
                ]
                  .filter(Boolean)
                  .join(' · ');
      } else if (key === 'rematch') {
        if (rematchUnlocked(state.achievements.unlocked))
          label = `${fill(rematchText.tier, { n: rematchTier })} · ${rematchTime()}`;
        else {
          status = 'locked';
          label = rematchText.locked;
        }
      } else if (key === 'soon') {
        status = 'soon';
        label = missionText.soon;
      }
      shortcut.dataset.state = status;
      shortcut.setAttribute(
        'aria-disabled',
        String(status === 'locked' || status === 'soon'),
      );
      entry.state.textContent = label;
      shortcut.title = `${entry.title} · ${label}`;
    }
    refreshRematch();
    visible = entries.filter((entry) => !entry.shortcut.hidden);
    sideTitle.hidden = !visible.some((entry) => entry.mission?.kind === 'side');
    count.textContent = `${text.groups.story}  ${done} / ${total}`;
    progress.setAttribute(
      'aria-label',
      fill(text.carousel.progress, { done, total }),
    );
    if (!visible.includes(current)) current = latest();
    const { max, selected } = manager.state.threat;
    for (const { level, button, note } of buttons) {
      const locked = level.level > max;
      button.setAttribute('aria-disabled', String(locked));
      button.setAttribute('aria-pressed', String(level.level === selected));
      button.dataset.state = locked
        ? 'locked'
        : level.level === selected
          ? 'selected'
          : 'available';
      note.textContent = locked
        ? fill(text.threat.locked, { level: level.level - 1 })
        : level.level === max && max > 0
          ? text.threat.recommended
          : '';
      if (note.textContent)
        button.title = `${level.name} · ${note.textContent}`;
      else button.title = level.name;
    }
    const level = threatLevels[selected];
    threatToggle.textContent = `${text.threat.heading} ${selected} · ${level?.name ?? ''}`;
    caption.textContent = level
      ? fill(text.levelCaption, { level: selected, name: level.name })
      : '';
    details.replaceChildren(
      ...(level ? detailLines(level) : []).map((line) =>
        el('li', undefined, line),
      ),
    );
    render();
  }

  refresh();
  queueMicrotask(() => {
    if (!disposed && root.isConnected)
      current.shortcut.scrollIntoView?.({
        block: 'nearest',
        inline: 'nearest',
      });
  });
  return {
    root,
    refresh,
    cycleTab,
    dispose(): void {
      disposed = true;
      dialogue?.dispose();
      squadPicker.dispose();
      root.remove();
    },
    actions: [
      {
        keys: 'A / D',
        padKeys: '{tabs}',
        label: text.carousel.change,
        decorative: true,
      },
      { keys: '{navigate}', label: uiText.navigate, decorative: true },
      { keys: '{confirm}', label: uiText.select, decorative: true },
    ],
  };
};
