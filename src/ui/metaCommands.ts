import type { SaveStore } from '../core/save';
import { registerAllyProgressCommands } from '../allies/sceneProgress';
import type { MetaManager } from '../progression/meta';
import { saveMetaManager } from '../progression/metaSave';
import { powerShop } from '../progression/powerShop';
import { bestiaryContent, bestiaryRules } from '../progression/bestiary';
import { openKlaser } from './klaser/klaser';
import rewardChoiceText from '../data/ui/runRewardChoice.pl.json';

export interface CommandHost {
  register(
    name: string,
    help: string,
    run: (args: string[]) => string,
  ): () => void;
}

export interface MetaCommandsHandle {
  /** Wyrejestrowuje komendy. */
  dispose(): void;
  /** Rozwiązuje się, gdy zapisy zleconych komend dobiegną końca (testy, e2e). */
  settled(): Promise<void>;
}

const amount = (args: readonly string[]): number | null => {
  const value = Number(args[0]);
  return args.length === 1 && Number.isInteger(value) && value >= 0
    ? value
    : null;
};

/**
 * Komendy debug meta-progresu (ADR 0007 pkt 11): `meta state`, `meta xp <n>`, `meta data <n>`,
 * `meta threat <n>`, `meta unlock all`, `meta reset`, `achievement grant <id>`. Każda zmiana zapisuje meta przez `SaveStore`.
 * `host` to `ctx.commands` sceny (może być `undefined` poza trybem debug).
 */
export function registerMetaCommands(
  host: CommandHost | undefined,
  manager: MetaManager,
  store: SaveStore,
  options: {
    allies?: boolean;
    /** Wołane po `reward roll` i `reward claim` (odświeżenie nakładki wyboru). */
    onRewardChoice?: () => void;
  } = {},
): MetaCommandsHandle {
  const offs: (() => void)[] = [];
  let pending: Promise<void> = Promise.resolve();
  const persist = (): void => {
    pending = saveMetaManager(store, manager).catch((error: unknown) => {
      console.warn('Nie można zapisać meta-progresu.', error);
    });
  };
  const summary = (): string => {
    const s = manager.state;
    return `Poziom ${manager.level} · XP ${s.xp} · NOX ${s.data}`;
  };
  const register = (
    name: string,
    help: string,
    run: (args: string[]) => string,
  ): void => {
    if (host) offs.push(host.register(name, help, run));
  };
  register('meta state', 'meta state — stan meta-progresu (JSON)', () =>
    JSON.stringify(manager.state),
  );
  if (options.allies)
    registerAllyProgressCommands(register, {
      addXp: (id, n) => manager.addAllyXp(id, n),
      equip: (id, gear) => manager.setDebugAllyGear(id, gear),
      changed: persist,
    });
  for (const [name, label, apply] of [
    ['xp', 'Doświadczenie', (n: number) => manager.debugAddXp(n)],
    ['data', 'NOX', (n: number) => manager.debugAddData(n)],
  ] as const)
    register(`meta ${name}`, `meta ${name} <n> — dodaj ${label}`, (args) => {
      const n = amount(args);
      if (n === null) return `Użycie: meta ${name} <liczba całkowita ≥ 0>`;
      apply(n);
      persist();
      return summary();
    });
  register('meta unlock', 'meta unlock all — odblokuj wszystko', (args) => {
    if (args.length !== 1 || args[0] !== 'all')
      return 'Użycie: meta unlock all';
    manager.debugUnlockAll();
    persist();
    return `Odblokowania: ${manager.state.unlocks.length}`;
  });
  const powerCommand = (
    name: string,
    help: string,
    run: (args: string[]) => string | null,
  ): void =>
    register(`power ${name}`, `power ${name} ${help}`, (args) => {
      let result: string | null;
      try {
        result = run(args);
      } catch (error) {
        return error instanceof Error ? error.message : String(error);
      }
      if (result === null) return `Użycie: power ${name} ${help}`;
      persist();
      return result;
    });
  // Skróty do sprawdzania spelli bez wizyty u mentora (stacja `mentor`).
  powerCommand('buy', '<id> — kup spell za NOX', ([id, ...rest]) => {
    if (!id || rest.length) return null;
    manager.buyPower(id);
    return `Kupiono: ${id} · ${summary()}`;
  });
  powerCommand('upgrade', '<id> — ulepsz spell za NOX', ([id, ...rest]) => {
    if (!id || rest.length) return null;
    return `${id}: poziom ${manager.upgradePower(id)} · ${summary()}`;
  });
  powerCommand(
    'level',
    '<id> <1|2|3> — ustaw poziom spella bez opłaty',
    ([id, value, ...rest]) => {
      const level = ([1, 2, 3] as const).find((n) => String(n) === value);
      if (!id || !level || rest.length) return null;
      manager.debugSetPowerLevel(id, level);
      return `${id}: poziom ${level}`;
    },
  );
  powerCommand(
    'all',
    '[1|2|3] — odblokuj wszystkie spelle na danym poziomie (domyślnie 3)',
    ([value = '3', ...rest]) => {
      const level = ([1, 2, 3] as const).find((n) => String(n) === value);
      if (!level || rest.length) return null;
      const ids = [...powerShop.keys()];
      for (const id of ids) manager.debugSetPowerLevel(id, level);
      return `Spelle: ${ids.length}, poziom ${level}`;
    },
  );
  powerCommand('equip', '<id> [id] [id] — obsadź sloty mocy', (ids) => {
    if (!ids.length) return null;
    manager.setLoadout({ ...manager.state.loadout, powers: ids });
    return `Moce: ${ids.join(', ')}`;
  });
  register(
    'meta threat',
    'meta threat <n> — ustaw najwyższy dostępny Poziom zagrożenia',
    (args) => {
      const n = amount(args);
      if (n === null) return 'Użycie: meta threat <liczba całkowita ≥ 0>';
      manager.debugSetThreatMax(n);
      persist();
      const { max, selected } = manager.state.threat;
      return `Poziom zagrożenia: max ${max}, wybrany ${selected}`;
    },
  );
  register(
    'achievement grant',
    'achievement grant <id> — oznacz naszywkę jako zdobytą (bez nagrody)',
    (args) => {
      if (args.length !== 1) return 'Użycie: achievement grant <id>';
      try {
        manager.debugGrantAchievement(args[0]!);
      } catch (error) {
        return error instanceof Error ? error.message : String(error);
      }
      persist();
      return `Naszywki: ${manager.state.achievements.unlocked.length}`;
    },
  );
  for (const action of ['give', 'fill', 'clear', 'list']) {
    const usage =
      'gear ' +
      action +
      (action === 'give'
        ? ' <defId> <1-5>'
        : action === 'fill'
          ? ' <1-5> <ile>'
          : '');
    register('gear ' + action, usage, (args) => {
      if (args.length !== (action === 'give' || action === 'fill' ? 2 : 0))
        return 'Użycie: ' + usage;
      if (action === 'list')
        return (
          manager
            .gearItems()
            .map((i) =>
              [i.uid, i.defId, i.rarity, i.locked ? '🔒' : ''].join(' '),
            )
            .join(' | ') || 'Pusty schowek.'
        );
      try {
        if (action === 'clear') manager.debugClearGear();
        else if (action === 'give')
          manager.debugGiveGear(args[0]!, Number(args[1]));
        else manager.debugGiveGear(null, Number(args[0]), Number(args[1]));
        persist();
        options.onRewardChoice?.();
        return 'Przedmioty: ' + manager.gearItems().length;
      } catch (error) {
        return error instanceof Error ? error.message : String(error);
      }
    });
  }
  const describeChoice = (): string => {
    const pending = manager.pendingRewardChoice;
    if (!pending) return rewardChoiceText.debugEmpty;
    return pending.cards
      .map((card, index) => `${index + 1}. ${card.id}`)
      .join(' | ');
  };
  register(
    'reward roll',
    'reward roll — wylosuj wybór nagrody po runie',
    () => {
      manager.debugRollRewardChoice();
      persist();
      options.onRewardChoice?.();
      return describeChoice();
    },
  );
  register(
    'reward claim',
    'reward claim <numer> — odbierz kartę z czekającego wyboru',
    (args) => {
      const pending = manager.pendingRewardChoice;
      const card = pending?.cards[Number(args[0]) - 1];
      if (!pending || !card || args.length !== 1)
        return pending
          ? rewardChoiceText.debugUsage
          : rewardChoiceText.debugEmpty;
      manager.claimRunRewardCard(pending.runId, card.id);
      persist();
      options.onRewardChoice?.();
      return `Odebrano: ${card.id}`;
    },
  );
  register(
    'reward legendary',
    'reward legendary — wymuś kartę fragmentu legendy w wyborze nagrody',
    () => {
      manager.debugRollRewardChoice(true);
      persist();
      options.onRewardChoice?.();
      return describeChoice();
    },
  );
  register(
    'legend give',
    'legend give <id> <n> — dopisz n brakujących fragmentów legendy',
    (args) => {
      const n = Number(args[1]);
      if (args.length !== 2 || !Number.isInteger(n) || n < 0)
        return 'Użycie: legend give <id> <liczba>';
      try {
        const added = manager.debugGiveLegendFragments(args[0]!, n);
        persist();
        return `Dopisano ${added}. Zebrano: ${manager.legendFragmentsOf(args[0]!).length}/16`;
      } catch (error) {
        return error instanceof Error ? error.message : String(error);
      }
    },
  );
  register(
    'legend reset',
    'legend reset — skasuj fragmenty, litość i odblokowania legend',
    () => {
      manager.debugResetLegends();
      persist();
      return 'Legendy zresetowane.';
    },
  );
  register('klaser', 'klaser [id] — otwórz Klaser', (args) => {
    openKlaser({
      state: () => ({ fragments: manager.state.legendFragments ?? {} }),
      exchange: { manager, save: (draft) => saveMetaManager(store, draft) },
      ...(args[0] ? { focus: { legendId: args[0] } } : {}),
    });
    return 'Klaser otwarty.';
  });
  register(
    'bestiary',
    'bestiary all|reset|<id> <liczba> — odsłoń lub wyczyść bestiariusz',
    ([target = '', ...rest]) => {
      const known = bestiaryContent.entries;
      const kills = amount(rest);
      if (target === 'reset') manager.debugResetBestiary();
      else if (target === 'all') {
        const most = Math.max(...Object.values(bestiaryRules.studied));
        for (const { id } of known) manager.debugSetBestiary(id, most);
      } else if (known.some((entry) => entry.id === target) && kills !== null)
        manager.debugSetBestiary(target, kills);
      else return 'Użycie: bestiary all|reset|<id wroga> <liczba ≥ 0>';
      persist();
      return `Bestiariusz: ${Object.keys(manager.state.bestiary ?? {}).length}/${known.length}`;
    },
  );
  register('meta reset', 'meta reset — stan startowy meta', () => {
    manager.debugReset();
    persist();
    return `Meta zresetowane. ${summary()}`;
  });
  return {
    dispose: () => {
      for (const off of offs.splice(0)) off();
    },
    settled: () => pending,
  };
}
