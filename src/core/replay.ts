import { z } from 'zod';
import { actionSchema, type InputSnapshot } from './input';
import { choiceSchema } from './replayChoices';
import { SIM_DT } from './loop';
import {
  metaSchema,
  runSchema,
  missionSaveSchema,
  settingsSchema,
} from './save';
import { difficultyIdSchema } from '../world/difficulty';

const index = z.int().positive();
const stick = z.object({ x: z.number(), y: z.number() });
const actions = z.array(actionSchema).max(actionSchema.options.length);
const changeSchema = z.object({
  step: index,
  held: actions.optional(),
  pressed: actions.optional(),
  released: actions.optional(),
  lookDelta: stick.optional(),
  gamepad: z
    .object({ move: stick, look: stick, aimAssist: z.boolean() })
    .nullable()
    .optional(),
  mouse: settingsSchema
    .pick({ mouseSensitivity: true, invertY: true })
    .optional(),
  playerDt: z.number().nonnegative().nullable().optional(),
  dt: z.number().nonnegative().nullable().optional(),
});
export const replaySettingsSchema = settingsSchema.pick({
  mouseSensitivity: true,
  invertY: true,
  lastDistrict: true,
  difficulty: true,
  quality: true,
});
const headerSchema = z.object({
  bot: z.object({ peaceful: z.boolean() }).optional(),
  debug: z.boolean(),
  startedAt: z.int().nonnegative(),
  buildInfo: z.object({ version: z.string(), build: z.string() }),
  scene: z.string().min(1),
  seed: z.string(),
  missionId: z.string().nullable(),
  mode: z.enum(['speedrun', 'weekly', 'freeplay']).nullable(),
  difficulty: difficultyIdSchema,
  params: z.record(z.string(), z.string()),
  settings: replaySettingsSchema,
  meta: metaSchema.nullable(),
  run: runSchema.nullable(),
  mission: missionSaveSchema.nullable(),
});
export const replaySchema = z
  .object({
    replayVersion: z.literal(1, {
      error: 'Nieobsługiwana wersja przebiegu (wymagana wersja 1).',
    }),
    header: headerSchema,
    steps: z.int().nonnegative(),
    changes: z.array(changeSchema),
    choices: z.array(choiceSchema).default([]),
    checksums: z.array(z.object({ step: index, value: z.uint32() })),
  })
  .refine(
    (file) =>
      file.choices.every(
        (choice, i) =>
          choice.step <= file.steps &&
          choice.step >= (file.choices[i - 1]?.step ?? 0),
      ) &&
      [file.changes, file.checksums].every((list) =>
        list.every(
          (v, i) => v.step <= file.steps && v.step > (list[i - 1]?.step ?? 0),
        ),
      ),
    'Nieprawidłowa kolejność kroków.',
  );
export type ReplayFile = z.infer<typeof replaySchema>;
export type ReplayHeader = ReplayFile['header'];
type Change = z.infer<typeof changeSchema>;
type MouseSettings = NonNullable<Change['mouse']>;
function emptyInput(): InputSnapshot {
  return {
    held: new Set(),
    pressed: new Set(),
    released: new Set(),
    lookDelta: { x: 0, y: 0 },
  };
}
export class ReplayRecorder {
  readonly file: ReplayFile;
  private previous = emptyInput();
  private dt = SIM_DT;
  private relativePlayerDt: number | null = null;
  private mouse: MouseSettings;
  constructor(header: ReplayHeader) {
    this.mouse = {
      mouseSensitivity: header.settings.mouseSensitivity,
      invertY: header.settings.invertY,
    };
    this.file = {
      replayVersion: 1,
      header: structuredClone(header),
      steps: 0,
      changes: [],
      checksums: [],
      choices: [],
    };
  }
  capture(
    step: number,
    snapshot: InputSnapshot,
    dt: number,
    playerDt = dt,
    mouse = this.mouse,
  ) {
    if (step !== this.file.steps + 1) throw new Error('Nieciągły numer kroku.');
    const delta: Change = { step };
    if (
      this.mouse.mouseSensitivity !== mouse.mouseSensitivity ||
      this.mouse.invertY !== mouse.invertY
    ) {
      this.mouse = {
        mouseSensitivity: mouse.mouseSensitivity,
        invertY: mouse.invertY,
      };
      delta.mouse = this.mouse;
    }
    for (const key of ['held', 'pressed', 'released'] as const) {
      const current = [...snapshot[key]];
      const previous = [...this.previous[key]];
      if (
        current.length !== previous.length ||
        current.some((a, i) => a !== previous[i])
      )
        delta[key] = current;
    }
    const { x, y } = snapshot.lookDelta;
    if (x !== this.previous.lookDelta.x || y !== this.previous.lookDelta.y)
      delta.lookDelta = { x, y };
    if (
      JSON.stringify(snapshot.gamepad) !== JSON.stringify(this.previous.gamepad)
    )
      delta.gamepad = structuredClone(snapshot.gamepad ?? null);
    const relativePlayerDt = playerDt === dt ? null : playerDt;
    if (this.relativePlayerDt !== relativePlayerDt)
      delta.playerDt = relativePlayerDt;
    this.relativePlayerDt = relativePlayerDt;
    if (dt !== this.dt) delta.dt = dt === SIM_DT ? null : dt;
    if (Object.keys(delta).length > 1) {
      this.file.changes.push(delta);
      this.previous = structuredClone(snapshot);
    }
    this.dt = dt;
    this.file.steps = step;
  }
}
export class ReplayPlayer {
  private cursor = 0;
  private checksumIndex = 0;
  private diverged = false;
  private current = emptyInput();
  step = 0;
  dt = SIM_DT;
  private relativePlayerDt: number | null = null;
  get playerDt() {
    return this.relativePlayerDt ?? this.dt;
  }
  mouseChange?: MouseSettings;
  constructor(readonly file: ReplayFile) {}
  compareChecksum(read: () => number | null) {
    const expected = this.file.checksums[this.checksumIndex];
    if (this.diverged || expected?.step !== this.step) return null;
    this.checksumIndex++;
    const actual = read();
    if (expected.value === actual) return null;
    this.diverged = true;
    return { step: this.step, expected: expected.value, actual };
  }
  next(): InputSnapshot | null {
    if (this.step >= this.file.steps) return null;
    this.step++;
    const change = this.file.changes[this.cursor];
    this.mouseChange = change?.step === this.step ? change.mouse : undefined;
    if (change?.step === this.step) {
      this.cursor++;
      for (const key of ['held', 'pressed', 'released'] as const)
        if (change[key]) this.current[key] = new Set(change[key]);
      if (change.lookDelta) this.current.lookDelta = change.lookDelta;
      if (change.gamepad !== undefined) {
        if (change.gamepad) this.current.gamepad = change.gamepad;
        else delete this.current.gamepad;
      }
      if (change.playerDt !== undefined)
        this.relativePlayerDt = change.playerDt;
      if (change.dt !== undefined) this.dt = change.dt ?? SIM_DT;
    }
    return structuredClone(this.current);
  }
}
