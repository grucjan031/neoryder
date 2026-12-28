import type { EventBus } from '../core/events';
import type { Vec3 } from '../core/math';
import type { Tuning } from '../core/tuning';
import type { NpcConversation } from './hubNpcs';

export interface ChatterLine {
  conversation: string;
  npc: string;
  text: string;
  point?: Vec3 | null;
}
interface Conversation {
  def: NpcConversation;
  positions: readonly Vec3[];
  lines: ChatterLine[];
  cooldown: number;
  /** Ile razy rozmowa padła do końca — najpierw grają te słyszane najrzadziej. */
  plays: number;
}

/** Rozmowa o ostatniej misji (ma `until`) znika po następnej, więc idzie przed codziennymi. */
const topical = ({ def }: Conversation): boolean => def.until !== undefined;

/** Deterministyczny zegar rozmów. Pozycje uczestników są referencjami do stanu symulacji. */
export class HubChatter {
  private readonly conversations: Conversation[];
  private active: Conversation | null = null;
  private current: ChatterLine | null = null;
  private lastSpeaker = -1;
  private index = 0;
  private left = 0;
  private gap = false;
  private forced = false;

  constructor(
    defs: readonly NpcConversation[],
    positions: ReadonlyMap<string, Vec3>,
    private readonly tuning: Tuning['hub'],
    private readonly bus?: EventBus,
  ) {
    this.conversations = defs.map((def) => ({
      def,
      positions: def.npcs.map((id) => {
        const position = positions.get(id);
        if (!position)
          throw new Error(`Nieznany NPC w rozmowie ${def.id}: ${id}.`);
        return position;
      }),
      lines: def.lines.map(({ npc, text }) => ({
        conversation: def.id,
        npc,
        text,
      })),
      cooldown: 0,
      plays: 0,
    }));
  }

  get activeId(): string | null {
    return this.active?.def.id ?? null;
  }

  get line(): ChatterLine | null {
    return this.current;
  }

  interrupt(cooldown = false): void {
    // Przerwana przez gracza rozmowa wycisza też inne rozmowy tych samych NPC,
    // żeby uciszona postać nie zaczynała od razu kolejnej.
    const active = this.active;
    if (cooldown && active)
      for (const entry of this.conversations)
        if (
          entry === active ||
          entry.def.npcs.some((npc) => active.def.npcs.includes(npc))
        )
          entry.cooldown = this.tuning.chatterCooldownS;
    if (this.active) this.bus?.emit('hub_chatter_stopped', {});
    this.active = null;
    this.current = null;
    this.lastSpeaker = -1;
    this.forced = false;
  }

  /**
   * Cel spojrzenia uczestnika podsłuchanej rozmowy wieloosobowej: słuchacz patrzy na mówiącego
   * (także w przerwie między kwestiami), mówiący na najbliższego innego uczestnika.
   * `null` = rozmowa jednoosobowa, powitanie albo NPC spoza rozmowy (patrzy jak dotąd na gracza).
   */
  lookTargetFor(npcId: string): Vec3 | null {
    const entry = this.active;
    if (!entry || entry.positions.length < 2 || this.lastSpeaker < 0)
      return null;
    const own = entry.def.npcs.indexOf(npcId);
    if (own < 0) return null;
    if (own !== this.lastSpeaker) return entry.positions[this.lastSpeaker]!;
    const from = entry.positions[own]!;
    let best: Vec3 | null = null;
    let bestDistance = Infinity;
    for (let i = 0; i < entry.positions.length; i++) {
      if (i === own) continue;
      const other = entry.positions[i]!;
      const distance = Math.hypot(other.x - from.x, other.z - from.z);
      if (distance < bestDistance) {
        best = other;
        bestDistance = distance;
      }
    }
    return best;
  }

  force(id: string): boolean {
    const entry = this.conversations.find(({ def }) => def.id === id);
    if (!entry) return false;
    this.start(entry, true);
    return true;
  }

  say(line: ChatterLine): void {
    this.start(
      {
        def: {
          id: line.conversation,
          npcs: [line.npc],
          lines: [{ npc: line.npc, text: line.text }],
        },
        positions: [],
        lines: [line],
        cooldown: 0,
        plays: 0,
      },
      true,
    );
  }

  /** Uczestnicy z trasami bywają daleko od siebie; rozmowa czeka, aż się spotkają. */
  private gathered(entry: Conversation): boolean {
    const limit = this.tuning.chatterSpreadM;
    return entry.positions.every((a, i) =>
      entry.positions
        .slice(i + 1)
        .every((b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) <= limit),
    );
  }

  /** Uczestnik trwającej rozmowy co najmniej dwóch osób przystaje na trasie do jej końca. */
  holds(npcId: string): boolean {
    const npcs = this.active?.def.npcs;
    return npcs !== undefined && npcs.length > 1 && npcs.includes(npcId);
  }

  /** Odległość w poziomie; rozmowa z innego piętra jest nieskończenie daleko (strop tłumi głosy). */
  private distance(entry: Conversation, player: Vec3): number {
    let x = 0,
      y = 0,
      z = 0;
    for (const position of entry.positions) {
      x += position.x;
      y += position.y;
      z += position.z;
    }
    if (
      Math.abs(player.y - y / entry.positions.length) >
      this.tuning.chatterFloorM
    )
      return Infinity;
    return Math.hypot(
      player.x - x / entry.positions.length,
      player.z - z / entry.positions.length,
    );
  }

  private start(entry: Conversation, forced: boolean): void {
    if (this.active) this.interrupt();
    this.active = entry;
    this.forced = forced;
    this.index = 0;
    this.showLine();
  }

  private showLine(): void {
    const line = this.active!.lines[this.index]!;
    this.lastSpeaker = this.active!.def.npcs.indexOf(line.npc);
    this.current = {
      ...line,
      point: line.point ?? this.active!.positions[this.lastSpeaker] ?? null,
    };
    this.gap = false;
    this.left =
      this.tuning.chatterLineBaseS +
      this.tuning.chatterLineCharS * line.text.length;
    this.bus?.emit('hub_chatter_line', this.current);
  }

  step(dt: number, player: Vec3, blocked: boolean): void {
    if (!(dt > 0)) return;
    for (const entry of this.conversations)
      entry.cooldown = Math.max(0, entry.cooldown - dt);
    if (blocked) {
      this.interrupt();
      return;
    }
    if (!this.active) {
      // W zasięgu wygrywa rozmowa słyszana najrzadziej, przy remisie ta o ostatniej misji, dalej najbliższa —
      // ta sama grupa NPC nie powtarza jednej wymiany, dopóki ma inne.
      let nearest: Conversation | null = null;
      let nearestDistance = Infinity;
      for (const entry of this.conversations) {
        if (entry.cooldown > 0) continue;
        const distance = this.distance(entry, player);
        if (distance > (entry.def.radiusM ?? this.tuning.chatterRadiusM))
          continue;
        if (!this.gathered(entry)) continue;
        if (
          !nearest ||
          entry.plays < nearest.plays ||
          (entry.plays === nearest.plays &&
            (topical(entry) === topical(nearest)
              ? distance < nearestDistance
              : topical(entry)))
        ) {
          nearest = entry;
          nearestDistance = distance;
        }
      }
      if (nearest) this.start(nearest, false);
      return;
    }
    if (
      !this.forced &&
      this.distance(this.active, player) >
        (this.active.def.radiusM ?? this.tuning.chatterRadiusM) +
          this.tuning.chatterExitMarginM
    ) {
      this.interrupt();
      return;
    }
    let remaining = dt;
    while (this.active && remaining >= this.left) {
      remaining -= this.left;
      if (this.gap) {
        this.index++;
        this.showLine();
      } else if (this.index === this.active.lines.length - 1) {
        const done = this.active;
        done.plays++;
        done.cooldown = this.tuning.chatterCooldownS;
        // Ta sama grupa robi przerwę, zanim zacznie kolejny temat.
        for (const entry of this.conversations)
          if (
            entry !== done &&
            entry.def.npcs.some((npc) => done.def.npcs.includes(npc))
          )
            entry.cooldown = Math.max(
              entry.cooldown,
              this.tuning.chatterGroupGapS,
            );
        this.interrupt();
      } else {
        this.current = null;
        this.gap = true;
        this.left = this.tuning.chatterGapS;
      }
    }
    if (this.active) this.left -= remaining;
  }
}
