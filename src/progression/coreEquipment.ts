import type { GameContext } from '../core/context';
import { coreDefinitions, type CorePath } from './coreDefinitions';

type Selection = Partial<Record<CorePath, string | undefined>>;
interface CoreSlot {
  setCore(id: string | undefined): void;
}
interface PowerCoreSlot extends CoreSlot {
  readonly storedEchoCharge?: number;
  restoreEchoCharge?(charge: number): void;
}

/** Jeden zestaw na scenę gry, współdzielony z kontekstami kolejnych pokoi. */
export class CoreEquipment {
  private selected: Selection = {};
  private blade?: CoreSlot;
  private power?: PowerCoreSlot;
  private savedCharge = 0;

  get selection(): Selection {
    return { ...this.selected };
  }

  load(selection: Selection = {}, echoCharge = 0): void {
    this.power?.setCore(undefined);
    this.power = undefined;
    this.savedCharge = echoCharge;
    this.selected = { ...selection };
  }

  bind(blade?: CoreSlot, power?: PowerCoreSlot): void {
    if (this.power !== power && this.power) {
      this.savedCharge = this.power.storedEchoCharge ?? 0;
      this.power.setCore(undefined);
    }
    this.blade = blade;
    blade?.setCore(this.selected.blade);
    power?.setCore(this.selected.power);
    if (power && this.power !== power) {
      power.restoreEchoCharge?.(this.savedCharge);
      this.savedCharge = 0;
    }
    this.power = power;
  }

  command(args: string[]): string {
    const [path, id] = args;
    if (
      args.length !== 2 ||
      (path !== 'blade' && path !== 'power') ||
      !id ||
      (id !== 'none' && coreDefinitions.get(id)?.path !== path)
    )
      return 'Użycie: core <blade|power> <id|none>';
    if (id === 'none') delete this.selected[path];
    else this.selected[path] = id;
    if (path === 'power') this.savedCharge = 0;
    this[path]?.setCore(this.selected[path]);
    return JSON.stringify(this.selection);
  }
}

export function sceneCores(ctx: GameContext): CoreEquipment {
  return (ctx.cores ??= new CoreEquipment());
}
