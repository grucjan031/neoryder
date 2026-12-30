import copy from '../../data/ui/gameplay.pl.json';
import { format } from '../../core/i18n';
import { z } from 'zod';
import { weeklyChallenge, currentWeek, weeklyRules } from '../../world/weekly';
import { raceTime } from '../../world/speedrun';
import rematchText from '../../data/ui/rematch.pl.json';
import {
  highestRematchTier,
  rematchRules,
  rematchUnlocked,
  REMATCH_TIERS,
  type RematchTier,
} from '../../world/rematch';
import speedrunText from '../../data/ui/speedrun.pl.json';
import { medalBadge } from '../speedrunSummary';
import { loadoutDefinitions } from '../../progression/loadout';
import { freeplayUnlocked } from '../../core/endlessSave';
import { freeplayText, endlessRecordLabel } from '../endlessScreens';
import endlessText from '../../data/ui/endless.pl.json';
import { loadSettings, saveSettings } from '../../core/save';
import { bulwarUnlocked } from '../../world/sectors';
import type { ModeId } from '../../world/modeSchema';
import modeText from '../../data/ui/modes.pl.json';
import { missionDefinitions } from '../../world/missions';
import type { MissionDefinition } from '../../world/missionSchema';
import { MissionDialogue } from '../missionDialogue';
import '../missionUi.css';
import missionText from '../../data/ui/missionDialogue.pl.json';
import textData from '../../data/ui/missions.pl.json';
import { threatLevels } from '../../progression/threatSchema';
import type { ThreatLevel } from '../../progression/threatSchema';
import { playUiSound } from '../../audio/uiSounds';
import uiText from '../../data/ui/ui.pl.json';
import { uiButton } from '../components/button';
import { uiBadge } from '../components/controls';
import { el } from '../components/dom';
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

interface CardParts {
  button: HTMLButtonElement;
  state: HTMLElement;
  threat: HTMLElement;
  meta: HTMLElement;
}

/** Tablica misji: karty pogrupowane (Fabuła / Tryby / Run), z prawej szczegóły wyboru, Poziom zagrożenia i start. */
export const createMissionsPanel: HubPanelFactory = (ctx): HubPanel => {
  const { manager } = ctx;
  const root = el('div', 'missions-panel');
  root.dataset.panel = 'missions';

  const squadPicker = createSquadPicker({
    completed: () => manager.state.campaign.completed,
  });

  const mainCol = el('div', 'missions-panel__main ui-scroll');
  mainCol.setAttribute('aria-label', text.boardLabel);
  const side = el('aside', 'missions-panel__side ui-scroll');
  side.setAttribute('aria-label', text.detailsLabel);

  const sector = el('section', 'missions-panel__sector');
  const firstClear = el('p', 'missions-panel__reward');
  firstClear.dataset.firstClear = '';
  firstClear.hidden = true;
  const sectorName = el('h2', 'missions-panel__sector-name', text.sector.name);
  const sectorDescription = el(
    'p',
    'missions-panel__sector-text',
    text.sector.description,
  );
  const sectorArt = missionArtImage('regular', 'missions-panel__art');
  sectorArt.loading = 'eager';
  const showArt = (id: string): void => {
    const url = missionArt(id);
    if (url && sectorArt.getAttribute('src') !== url) sectorArt.src = url;
  };
  sector.append(sectorArt, sectorName, sectorDescription, firstClear);
  const districtText = textData.missions.district;
  const districtLabel = el('section', 'missions-panel__seed');
  const districtGrid = el('div', 'missions-panel__districts');
  districtGrid.setAttribute('role', 'group');
  districtGrid.setAttribute('aria-label', districtText.label);
  districtLabel.append(
    el('h3', 'missions-panel__heading ui-heading', districtText.label),
    districtGrid,
  );
  let selectedDistrict: 'kurogane' | 'bulwar' = 'kurogane';
  const lock = el('small', 'missions-panel__lock-note', districtText.locked);
  const districtButtons = (['kurogane', 'bulwar'] as const).map((id) => {
    const button = el(
      'button',
      'missions-panel__level ui-interactive',
      districtText[id],
    );
    button.type = 'button';
    if (id === 'bulwar') button.append(lock);
    button.addEventListener('click', () => {
      saveSettings({ ...loadSettings(), lastDistrict: id });
      refresh();
    });
    bindUiFeedback(button, false);
    districtGrid.append(button);
    return { id, button };
  });
  const describe = (mission?: MissionDefinition) => {
    // Misje liniowe mają własnych towarzyszy z danych poziomu.
    squadPicker.root.hidden = !!mission?.level;
    districtLabel.hidden = !!mission;
    const onBulwar = selectedDistrict === 'bulwar';
    showArt(mission?.id ?? (onBulwar ? 'bulwar' : 'regular'));
    sectorName.textContent =
      mission?.title ?? (onBulwar ? districtText.title : text.sector.name);
    sectorDescription.textContent =
      mission?.summary ??
      (onBulwar ? districtText.description : text.sector.description);
    firstClear.hidden = !mission?.level;
    firstClear.textContent = !mission?.level
      ? ''
      : completedFor(mission).includes(mission.id)
        ? fill(text.firstClear.claimed, {
            percent: Math.round(runRewardsConfig.missionRepeatMult * 100),
          })
        : fill(text.firstClear.reward, {
            data: mission.rewards.firstClear.data,
          });
  };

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
  const status = el('p', 'missions-panel__status');
  status.setAttribute('role', 'status');

  let selectedMission: MissionDefinition | undefined;
  let selectedMode: ModeId | undefined;
  let dialogue: MissionDialogue | undefined;
  const disposeDialogue = () => {
    dialogue?.dispose();
    dialogue = undefined;
  };
  const choices = el('section', 'missions-panel__board');
  choices.dataset.missionList = '';
  const briefing = el('section', 'missions-panel__briefing');
  briefing.dataset.missionBriefing = '';
  briefing.hidden = true;

  const cards = new Map<string, CardParts>();
  let rematchPicked = false;
  let rematchTier: RematchTier = '1';
  const markSelected = (key: string): void => {
    for (const [id, parts] of cards)
      parts.button.setAttribute('aria-pressed', String(id === key));
    showRematch(key === 'rematch');
  };

  /** Karta: ikona typu, tytuł, stan, plakietki (typ, zagrożenie) i nagroda. */
  const card = (
    key: string,
    title: string,
    icon: MissionIconKind,
    type: string,
    onClick: () => void,
    reward?: string,
    art = key,
  ): CardParts => {
    const button = el('button', 'mission-card ui-interactive');
    button.type = 'button';
    button.setAttribute('aria-pressed', 'false');
    const iconBox = el('span', 'mission-card__icon');
    iconBox.append(missionIcon(icon));
    const body = el('span', 'mission-card__body');
    const state = el('span', 'mission-card__state');
    const meta = el('span', 'mission-card__meta');
    const threat = el('span', 'mission-card__threat');
    meta.append(uiBadge(type, 'neutral'), threat);
    if (reward) meta.append(el('span', 'mission-card__reward', reward));
    body.append(el('span', 'mission-card__title', title), state, meta);
    button.append(missionArtImage(art, 'mission-card__art'), iconBox, body);
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-disabled') === 'true') {
        playUiSound('error');
        return;
      }
      markSelected(key);
      onClick();
    });
    bindUiFeedback(button, false);
    const parts = { button, state, threat, meta };
    cards.set(key, parts);
    return parts;
  };

  const group = (title: string): HTMLElement => {
    const section = el('section', 'missions-panel__group');
    section.append(el('h3', 'missions-panel__group-title ui-heading', title));
    const grid = el('div', 'missions-panel__grid');
    section.append(grid);
    choices.append(section);
    return grid;
  };

  const storyGrid = group(text.groups.story);
  const sideGrid = group(text.groups.side);
  const completedFor = (mission: MissionDefinition) =>
    mission.kind === 'side'
      ? (manager.state.sideMissions?.completed ?? [])
      : manager.state.campaign.completed;
  const missionCards = [...missionDefinitions.values()]
    .sort((a, b) => a.number - b.number)
    .map((mission) => {
      const reward = mission.level
        ? fill(text.cardReward, { data: mission.rewards.firstClear.data })
        : undefined;
      const parts = card(
        mission.id,
        mission.title,
        'story',
        mission.kind === 'side' ? text.types.side : text.types.story,
        () => {
          selectedMission = mission;
          selectedMode = undefined;
          describe(mission);
          const back = uiButton({
            label: missionText.back,
            variant: 'secondary',
            sound: 'back',
            onClick: () => {
              disposeDialogue();
              selectedMission = undefined;
              describe();
              briefing.hidden = true;
              choices.hidden = false;
              heading.hidden = false;
              list.hidden = false;
              caption.hidden = false;
              details.hidden = false;
              setStartLabel(text.start);
              markSelected('regular');
              parts.button.focus();
            },
          });
          back.dataset.padBack = '';
          disposeDialogue();
          const title = `${missionText.briefing} · ${mission.title}`;
          dialogue = new MissionDialogue([
            ...(mission.interlude
              ? [{ ...mission.interlude, interlude: true }]
              : []),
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
          choices.hidden = true;
          heading.hidden = true;
          list.hidden = true;
          caption.hidden = true;
          details.hidden = true;
          setStartLabel(missionText.start);
          (dialogue.root.hidden ? back : dialogue.root).focus({
            preventScroll: true,
          });
          sector.scrollIntoView?.({ block: 'start' });
        },
      );
      parts.button.dataset.mission = mission.id;
      const race = uiButton({
        label: speedrunText.title,
        variant: 'secondary',
        onClick: () =>
          ctx.navigate(
            '?' +
              new URLSearchParams({
                scene: 'mission',
                mission: mission.id,
                speedrun: '1',
              }),
          ),
      });
      race.dataset.speedrun = mission.id;
      race.setAttribute(
        'aria-label',
        `${speedrunText.title} · ${mission.title}`,
      );
      const best = el('span', 'mission-tile__record');
      const raceBody = race.querySelector('.ui-button__body')!;
      raceBody.append(best);
      const footer = el('div', 'mission-tile__footer');
      footer.append(race);
      const rewardLine = reward
        ? el('span', 'mission-card__reward', reward)
        : undefined;
      const tile = el('div', 'mission-tile');
      tile.append(parts.button, footer);
      (mission.kind === 'side' ? sideGrid : storyGrid).append(tile);
      return { mission, parts, race, best, footer, tile, rewardLine };
    });

  const modeGrid = group(text.groups.modes);
  const freeplay = card(
    'freeplay',
    freeplayText.title,
    'run',
    text.types.mode,
    () => {
      const params = new URLSearchParams({ scene: 'freeplay' });
      const picks = squadPicker.selected();
      if (picks.length) params.set('squad', squadParam(picks));
      if (seedInput.value.trim()) params.set('seed', seedInput.value.trim());
      ctx.navigate(`?${params}`);
    },
    freeplayText.description,
  );
  freeplay.button.dataset.mode = 'freeplay';
  freeplay.threat.hidden = true;
  modeGrid.append(freeplay.button);
  let record = endlessRecordLabel(null);
  if (freeplayUnlocked(manager.state.campaign.completed))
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
  const challenge = weeklyChallenge(currentWeek(ctx.debug ?? false));
  const weekly = card(
    'weekly',
    copy.weekly,
    'run',
    text.types.mode,
    () => ctx.navigate('?scene=weekly'),
    format(copy.weeklyGoal, {
      mutators: challenge.mutators.map((m) => m.name).join(' · '),
      loadout: loadoutDefinitions.get(challenge.loadout)?.name ?? copy.any,
      n: challenge.goal,
      data: weeklyRules.reward.data,
    }),
  );
  weekly.button.dataset.mode = 'weekly';
  weekly.threat.hidden = true;
  modeGrid.append(weekly.button);
  let weeklyRecord = endlessRecordLabel(null);
  if (freeplayUnlocked(manager.state.campaign.completed))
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
  const rematch = card(
    'rematch',
    rematchText.title,
    'assault',
    text.types.mode,
    () => {
      disposeDialogue();
      briefing.hidden = true;
      selectedMission = undefined;
      selectedMode = undefined;
      rematchTier = String(
        highestRematchTier(manager.state.rematch),
      ) as RematchTier;
      refresh();
      start.focus();
    },
  );
  rematch.button.dataset.mode = 'rematch';
  rematch.threat.hidden = true;
  modeGrid.append(rematch.button);
  const runGrid = group(text.groups.run);
  const selectDefault = (): void => {
    disposeDialogue();
    selectedMode = undefined;
    selectedMission = undefined;
    describe();
    briefing.hidden = true;
    setStartLabel(text.start);
  };
  const regular = card(
    'regular',
    missionText.regular,
    'run',
    text.types.run,
    () => {
      selectDefault();
      start.focus();
    },
  );
  regular.button.dataset.mission = 'regular';
  regular.state.textContent = missionText.available;
  runGrid.append(regular.button);
  markSelected('regular');
  if (ctx.missionSave) {
    const saved = ctx.missionSave;
    const resume = card(
      'continue-mission',
      `${missionText.continueMission} · ${missionDefinitions.get(saved.missionId)?.title ?? saved.missionId}`,
      'continue',
      text.types.story,
      () =>
        ctx.navigate(
          `?scene=mission&mission=${encodeURIComponent(saved.missionId)}&continue=1`,
        ),
      undefined,
      saved.missionId,
    );
    resume.button.dataset.action = 'continue-mission';
    resume.state.textContent = missionText.available;
    resume.threat.hidden = true;
    runGrid.prepend(resume.button);
  }

  const modeDefs: {
    id: ModeId;
    title: string;
    description: string;
    start: string;
    icon: MissionIconKind;
  }[] = [
    {
      id: 'conquest',
      title: modeText.conquest,
      description: modeText.description,
      start: modeText.start,
      icon: 'conquest',
    },
    {
      id: 'assault',
      title: modeText.assault.title,
      description: modeText.assault.description,
      start: modeText.assault.start,
      icon: 'assault',
    },
    {
      id: 'heist',
      title: modeText.heist.title,
      description: modeText.heist.description,
      start: modeText.heist.start,
      icon: 'heist',
    },
  ];
  for (const mode of modeDefs) {
    const parts = card(mode.id, mode.title, mode.icon, text.types.mode, () => {
      disposeDialogue();
      briefing.hidden = true;
      selectedMode = mode.id;
      showArt(mode.id);
      districtLabel.hidden = true;
      selectedMission = undefined;
      sectorName.textContent = mode.title;
      sectorDescription.textContent = mode.description;
      firstClear.hidden = true;
      setStartLabel(mode.start);
      start.focus();
    });
    parts.button.dataset.mode = mode.id;
    parts.state.textContent = missionText.available;
    modeGrid.append(parts.button);
  }
  for (const title of modeText.soon) {
    const parts = card(
      `soon:${title}`,
      title,
      'assault',
      text.types.mode,
      () => {},
      undefined,
      'soon',
    );
    parts.button.setAttribute('aria-disabled', 'true');
    parts.state.textContent = missionText.soon;
    modeGrid.append(parts.button);
  }
  mainCol.append(choices, briefing);

  let disposed = false;
  let busy = false;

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
  rematchSection.hidden = true;
  const rematchTiers = REMATCH_TIERS.map((id) => {
    const button = el('button', 'missions-panel__level ui-interactive');
    button.type = 'button';
    button.dataset.tier = id;
    button.append(
      el('strong', 'ui-num', id),
      el('span', 'ui-sr', fill(rematchText.tier, { n: id })),
    );
    button.addEventListener('click', () => {
      if (Number(id) > highestRematchTier(manager.state.rematch)) {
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
  function showRematch(on: boolean): void {
    if (on === rematchPicked) return;
    rematchPicked = on;
    rematchSection.hidden = !on;
    for (const node of [heading, list, caption, details, squadPicker.root])
      node.hidden = on;
    if (!on) {
      setStartLabel(text.start);
      squadPicker.refresh();
    }
  }

  /** Kafelek i opis rewanży: blokada, wybrany stopień, rekord i nagroda. */
  function refreshRematch(): void {
    const state = manager.state;
    const unlocked = rematchUnlocked(state.achievements.unlocked);
    const highest = highestRematchTier(state.rematch);
    const record = state.rematch?.[rematchTier];
    const time =
      record?.bestS === undefined || record.bestS === null
        ? rematchText.noTime
        : `${rematchText.bestTime} ${raceTime(record.bestS)}`;
    rematch.button.setAttribute('aria-disabled', String(!unlocked));
    rematch.button.dataset.state = unlocked ? 'available' : 'locked';
    rematch.state.textContent = unlocked
      ? `${fill(rematchText.tier, { n: rematchTier })} · ${time}`
      : rematchText.locked;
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
    if (!rematchPicked) return;
    districtLabel.hidden = true;
    squadPicker.root.hidden = true;
    firstClear.hidden = true;
    showArt('rematch');
    sectorName.textContent = rematchText.title;
    sectorDescription.textContent = rematchText.description;
    setStartLabel(rematchText.start);
    rematchCaption.textContent = rematchText.tiers[rematchTier];
    rematchDetails.replaceChildren(
      ...[
        time,
        ...(record?.bosses
          ? [fill(rematchText.bestBosses, { n: record.bosses })]
          : []),
        record?.bestS !== undefined && record.bestS !== null
          ? rematchText.rewardClaimed
          : fill(rematchText.reward, {
              n: rematchRules.tiers[rematchTier].reward,
            }),
        ...(highest < 3 ? [fill(rematchText.tierLocked, { n: highest })] : []),
      ].map((line) => el('li', undefined, line)),
    );
  }

  const seedLabel = el('label', 'missions-panel__seed', text.seed.label);
  const seedInput = el('input', 'missions-panel__seed-input');
  seedInput.type = 'text';
  seedInput.placeholder = text.seed.placeholder;
  seedInput.autocomplete = 'off';
  seedLabel.append(seedInput);

  const start = uiButton({
    label: text.start,
    variant: 'primary',
    onClick: () => {
      if (rematchPicked) {
        const params = new URLSearchParams({
          scene: 'rematch',
          tier: rematchTier,
        });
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
      if (!selectedMission && !selectedMode && selectedDistrict === 'bulwar')
        params.set('district', 'bulwar');
      const squad = squadPicker.selected();
      if (!selectedMission?.level && squad.length > 0)
        params.set('squad', squadParam(squad));
      ctx.navigate(`?${params}`);
    },
  });
  start.classList.add('missions-panel__start');
  start.dataset.action = 'start-run';
  const footer = el('div', 'missions-panel__footer');
  footer.append(start);
  const setStartLabel = (label: string): void => {
    const node = start.querySelector('.ui-button__label');
    if (node) node.textContent = label;
    start.setAttribute('aria-label', label);
  };

  side.append(
    sector,
    districtLabel,
    heading,
    list,
    caption,
    details,
    rematchSection,
    squadPicker.root,
    status,
    seedLabel,
    footer,
  );
  root.append(mainCol, side);

  function refresh(): void {
    const state = manager.state;
    const unlocked = bulwarUnlocked(state.campaign.completed);
    selectedDistrict = unlocked
      ? (loadSettings().lastDistrict ?? 'kurogane')
      : 'kurogane';
    lock.hidden = unlocked;
    for (const { id, button } of districtButtons) {
      button.disabled = id === 'bulwar' && !unlocked;
      const selected = id === selectedDistrict;
      button.setAttribute('aria-pressed', String(selected));
      button.dataset.state = button.disabled
        ? 'locked'
        : selected
          ? 'selected'
          : 'available';
    }
    if (!selectedMode) describe(selectedMission);
    squadPicker.refresh();
    const completed = state.campaign.completed;
    const available = freeplayUnlocked(completed);
    weekly.button.setAttribute('aria-disabled', String(!available));
    weekly.button.dataset.state = available ? 'available' : 'locked';
    weekly.state.textContent = available
      ? [
          challenge.week,
          weeklyRecord,
          state.weekly.lastClaimedWeek === challenge.week ? copy.claimed : '',
        ]
          .filter(Boolean)
          .join(' · ')
      : freeplayText.locked;
    freeplay.button.setAttribute('aria-disabled', String(!available));
    freeplay.button.dataset.state = available ? 'available' : 'locked';
    freeplay.state.textContent = available ? record : freeplayText.locked;
    const { max, selected } = manager.state.threat;
    const threatName = threatLevels[selected];
    const badge = fill(text.threatBadge, { level: selected });
    for (const parts of cards.values()) {
      parts.threat.textContent = badge;
      if (threatName) parts.threat.title = threatName.name;
    }
    sideGrid.parentElement!.hidden =
      !manager.state.sideMissions?.accepted.length;
    for (const {
      mission,
      parts,
      race,
      best,
      footer,
      tile,
      rewardLine,
    } of missionCards) {
      if (mission.kind === 'side')
        tile.hidden = !manager.state.sideMissions?.accepted.includes(
          mission.id,
        );
      const missing = mission.requires.filter((id) => !completed.includes(id));
      const locked = !mission.level || missing.length > 0;
      parts.button.setAttribute('aria-disabled', String(locked));
      parts.button.dataset.state = !mission.level
        ? 'soon'
        : missing.length
          ? 'locked'
          : completedFor(mission).includes(mission.id)
            ? 'completed'
            : 'available';
      parts.state.textContent = !mission.level
        ? missionText.soon
        : missing.length
          ? `${missionText.locked} · ${missionText.requires}${missing
              .map((id) => missionDefinitions.get(id)?.title ?? id)
              .join(', ')}`
          : completedFor(mission).includes(mission.id)
            ? missionText.completed
            : missionText.available;
      const canRace = !locked && completed.includes(mission.id);
      footer.hidden = !canRace;
      tile.classList.toggle('mission-tile--timed', canRace);
      if (rewardLine) {
        if (canRace && rewardLine.parentElement !== footer)
          footer.prepend(rewardLine);
        else if (!canRace && rewardLine.parentElement !== parts.meta)
          parts.meta.append(rewardLine);
      }
      const record = state.speedrun[mission.id];
      best.hidden = !record;
      if (record) {
        const time = raceTime(record.bestS);
        const badge = medalBadge(record.medal);
        best.replaceChildren(el('span', 'mission-tile__time', time), badge);
        race.setAttribute(
          'aria-description',
          `${speedrunText.bestTime} ${time} · ${badge.textContent}`,
        );
      } else {
        best.replaceChildren();
        race.removeAttribute('aria-description');
      }
      parts.threat.hidden = locked;
    }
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
    const current = threatLevels[selected];
    caption.textContent = current
      ? fill(text.levelCaption, { level: selected, name: current.name })
      : '';
    details.replaceChildren(
      ...(current ? detailLines(current) : []).map((line) =>
        el('li', undefined, line),
      ),
    );
    refreshRematch();
  }

  refresh();
  return {
    root,
    refresh,
    dispose(): void {
      disposed = true;
      disposeDialogue();
      squadPicker.dispose();
      root.remove();
    },
    actions: [
      { keys: '{navigate}', label: uiText.navigate, decorative: true },
      { keys: '{confirm}', label: uiText.select, decorative: true },
    ],
  };
};
