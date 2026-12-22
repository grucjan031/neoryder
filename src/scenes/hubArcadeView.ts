import {
  CanvasTexture,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three';
import type { Tuning } from '../core/tuning';
import type { ArcadeTexts, ArcadeThing, HubArcade } from '../world/hubArcade';

const W = 320;
const H = 240;
/** Szczur stoi w stałym miejscu; tory rosną od dna do stropu. */
const RAT_X = 62;
const LANE_Y = [184, 130, 76] as const;
const INK = {
  back: '#0b0f26',
  brick: '#141b3d',
  pipe: '#2b3768',
  rim: '#3d7bff',
  cable: '#4a4030',
  amber: '#ffae1a',
  green: '#6dff4a',
  violet: '#8a5cff',
  blue: '#3d7bff',
  cream: '#fff1d6',
  rat: '#a9b0cf',
  dark: '#05070f',
};
const STAGE_BRICKS = ['#141b3d', '#1d2a22', '#201a45', '#33240f'];
/** Szczur: `#` futro, `o` oko, `h` kask, `n` nos, `.` nic. */
const RAT = [
  [
    '............hhhh....',
    '...........hhhhhh...',
    '..........#hhhhhh#..',
    '...########o#####n..',
    '..###############...',
    '.################...',
    '#..##.###..##.##....',
    '..##.......##.......',
  ],
  [
    '............hhhh....',
    '...........hhhhhh...',
    '#.........#hhhhhh#..',
    '.#.########o#####n..',
    '..###############...',
    '..###############...',
    '....##.##.##.##.....',
    '.....##.....##......',
  ],
] as const;
const PX = 2;

/** Ekran automatu: rysuje grę w płótnie 320×240 i kładzie je na tafli modelu `kz_net_arcade`. */
export class HubArcadeView {
  readonly mesh: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly canvas: HTMLCanvasElement | null = null;
  private readonly texture: CanvasTexture | null = null;
  private timeS = 0;
  private waitS = 0;

  constructor(
    private readonly game: HubArcade,
    private readonly t: Tuning['hub'],
    private readonly texts: ArcadeTexts,
    yaw: number,
  ) {
    if (typeof document !== 'undefined') {
      this.canvas = document.createElement('canvas');
      this.canvas.width = W;
      this.canvas.height = H;
      this.texture = new CanvasTexture(this.canvas);
      this.texture.colorSpace = SRGBColorSpace;
      this.texture.magFilter = NearestFilter;
      this.texture.generateMipmaps = false;
    }
    this.mesh = new Mesh(
      new PlaneGeometry(t.arcadeScreenM.w, t.arcadeScreenM.h),
      new MeshBasicMaterial({ map: this.texture, toneMapped: false }),
    );
    this.mesh.name = 'hub-arcade';
    this.mesh.userData.noOutline = true;
    this.mesh.position.set(game.point.x, game.point.y, game.point.z);
    this.mesh.rotation.y = yaw;
    this.draw(1);
  }

  /** Z daleka ekran stoi, z bliska odświeża się rzadko, w czasie gry co klatkę. */
  update(alpha: number, dt: number, distanceM: number): void {
    if (distanceM > this.t.arcadeCullM) return;
    this.timeS += dt;
    this.waitS -= dt;
    if (this.game.phase === 'title' && this.waitS > 0) return;
    this.waitS = this.t.arcadeIdleFrameS;
    this.draw(alpha);
  }

  private draw(alpha: number): void {
    const c = this.canvas?.getContext('2d');
    if (!c || !this.texture) return;
    const { game } = this;
    const title = game.phase === 'title';
    const travel = title
      ? this.timeS * 40
      : game.previousDistance + (game.distance - game.previousDistance) * alpha;
    this.pipe(c, travel, title ? 0 : game.stage);
    if (title) this.titleCard(c);
    else {
      for (const thing of game.things) this.thing(c, thing, travel);
      const y = game.previousY + (game.y - game.previousY) * alpha;
      const blink = game.safeS > 0 && Math.floor(game.safeS * 12) % 2 === 0;
      if (!blink) this.rat(c, RAT_X, laneY(y), travel, game.helmet);
      this.hud(c);
      if (game.phase === 'over') this.overCard(c);
    }
    // Linie kineskopu.
    c.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = 0; y < H; y += 3) c.fillRect(0, y, W, 1);
    this.texture.needsUpdate = true;
  }

  private pipe(c: CanvasRenderingContext2D, travel: number, stage: number) {
    c.fillStyle = INK.back;
    c.fillRect(0, 0, W, H);
    c.fillStyle = STAGE_BRICKS[Math.min(stage, STAGE_BRICKS.length - 1)]!;
    for (let row = 0; row < 7; row++) {
      const shift = (travel * 0.45 + (row % 2) * 18) % 36;
      for (let x = -shift; x < W; x += 36)
        c.fillRect(Math.round(x), 46 + row * 23, 33, 20);
    }
    // Strop i dno z kołnierzami rury.
    c.fillStyle = INK.pipe;
    c.fillRect(0, 34, W, 14);
    c.fillRect(0, 206, W, 14);
    c.fillStyle = INK.rim;
    c.fillRect(0, 47, W, 1);
    c.fillRect(0, 206, W, 1);
    for (let x = -(travel % 80); x < W; x += 80) {
      c.fillStyle = INK.dark;
      c.fillRect(Math.round(x), 30, 10, 20);
      c.fillRect(Math.round(x), 204, 10, 20);
    }
    c.fillStyle = INK.cable;
    c.fillRect(0, LANE_Y[1] + 11, W, 3);
    for (let x = -(travel % 52); x < W; x += 52)
      c.fillRect(Math.round(x), LANE_Y[1] + 9, 4, 7);
  }

  private rat(
    c: CanvasRenderingContext2D,
    x: number,
    y: number,
    travel: number,
    helmet: boolean,
  ): void {
    const frame = RAT[Math.floor(travel / 14) % 2]!;
    // Na stropie szczur biegnie do góry nogami.
    const flipped = y < (LANE_Y[1] + LANE_Y[2]) / 2;
    frame.forEach((line, row) => {
      const r = flipped ? frame.length - 1 - row : row;
      for (let i = 0; i < line.length; i++) {
        const cell = line[i]!;
        if (cell === '.') continue;
        c.fillStyle =
          cell === 'o'
            ? INK.dark
            : cell === 'n'
              ? INK.amber
              : cell === 'h'
                ? helmet
                  ? INK.amber
                  : INK.rat
                : INK.rat;
        if (cell === 'h' && !helmet && row < 2) continue;
        c.fillRect(
          Math.round(x - 20 + i * PX),
          Math.round(y - 8 + r * PX),
          PX,
          PX,
        );
      }
    });
  }

  private thing(
    c: CanvasRenderingContext2D,
    { kind, lane, at }: ArcadeThing,
    travel: number,
  ): void {
    const x = Math.round(RAT_X + at - travel);
    if (x < -30 || x > W + 30) return;
    const y = LANE_Y[lane]!;
    const flick = Math.floor(this.timeS * 14) % 2;
    if (kind === 'spark') {
      c.fillStyle = flick ? INK.amber : INK.cream;
      for (const [dx, dy] of [
        [0, -14],
        [-5, -7],
        [3, -2],
        [-4, 4],
        [2, 9],
      ] as const)
        c.fillRect(x + dx - 3 + flick * 2, y + dy, 7, 6);
    } else if (kind === 'grate') {
      c.fillStyle = INK.blue;
      for (let i = 0; i < 4; i++) c.fillRect(x - 11 + i * 7, y - 18, 3, 36);
      c.fillRect(x - 13, y - 18, 28, 4);
      c.fillRect(x - 13, y + 14, 28, 4);
    } else if (kind === 'drone') {
      const bob = Math.round(Math.sin(this.timeS * 7 + at) * 3);
      c.fillStyle = INK.violet;
      c.fillRect(x - 11, y - 5 + bob, 22, 11);
      c.fillRect(x - 16 + flick * 4, y - 11 + bob, 28, 2);
      c.fillStyle = INK.cream;
      c.fillRect(x - 7, y - 2 + bob, 5, 5);
    } else if (kind === 'nut') {
      c.fillStyle = INK.green;
      c.fillRect(x - 6, y - 4, 12, 8);
      c.fillRect(x - 4, y - 6, 8, 12);
      c.fillStyle = INK.dark;
      c.fillRect(x - 2, y - 2, 4, 4);
    } else {
      c.fillStyle = INK.amber;
      c.fillRect(x - 8, y - 2, 17, 5);
      c.fillRect(x - 5, y - 7, 11, 6);
      c.fillStyle = INK.cream;
      c.fillRect(x - 2, y - 6, 4, 4);
    }
  }

  private print(
    c: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    px: number,
    color: string,
    align: CanvasTextAlign = 'center',
  ): void {
    c.font = `700 ${px}px "Share Tech Mono", Consolas, monospace`;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillStyle = INK.dark;
    c.fillText(text, x + 1.5, y + 1.5, W - 12);
    c.fillStyle = color;
    c.fillText(text, x, y, W - 12);
  }

  private hud(c: CanvasRenderingContext2D): void {
    const { game, texts } = this;
    const stage = texts.stages[Math.min(game.stage, texts.stages.length - 1)]!;
    this.print(c, String(game.score), 10, 17, 20, INK.cream, 'left');
    this.print(c, stage, W - 10, 17, 14, INK.amber, 'right');
  }

  private shade(c: CanvasRenderingContext2D, y: number, h: number): void {
    c.fillStyle = 'rgba(5,7,15,0.82)';
    c.fillRect(0, y, W, h);
  }

  private titleCard(c: CanvasRenderingContext2D): void {
    const { game, texts } = this;
    this.shade(c, 56, 142);
    this.print(c, texts.title, W / 2, 25, 27, INK.amber);
    const rows = [...texts.rows, { name: texts.you, score: game.best }].sort(
      (a, b) => b.score - a.score,
    );
    rows.forEach(({ name, score }, i) => {
      const color = name === texts.you ? INK.green : INK.cream;
      const y = 72 + i * 21;
      this.print(c, `${i + 1}. ${name}`, 62, y, 17, color, 'left');
      this.print(c, String(score), W - 62, y, 17, color, 'right');
    });
    this.print(c, texts.controls, W / 2, 186, 13, INK.cream);
    if (Math.floor(this.timeS * 1.6) % 2 === 0)
      this.print(c, texts.press, W / 2, 226, 16, INK.green);
    this.rat(c, 30, LANE_Y[0], this.timeS * 60, true);
  }

  private overCard(c: CanvasRenderingContext2D): void {
    const { game, texts } = this;
    this.shade(c, 78, 96);
    this.print(c, texts.over, W / 2, 97, 26, INK.amber);
    this.print(c, `${texts.score} ${game.score}`, W / 2, 127, 20, INK.cream);
    if (game.newRecord && Math.floor(this.timeS * 5) % 2 === 0)
      this.print(c, texts.record, W / 2, 151, 18, INK.green);
    if (!game.newRecord && game.phaseS >= this.t.arcadeRetryS)
      this.print(c, texts.press, W / 2, 151, 15, INK.green);
  }

  dispose(): void {
    this.texture?.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

function laneY(lane: number): number {
  const low = Math.min(LANE_Y.length - 2, Math.floor(lane));
  return LANE_Y[low]! + (LANE_Y[low + 1]! - LANE_Y[low]!) * (lane - low);
}
