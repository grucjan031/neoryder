import { expect, it } from 'vitest';
import { tuning } from '../../src/core/tuning';
import { metroCarCenters, metroTrain } from '../../src/world/metroSchema';
import { distanceToBlockXZ } from '../../src/world/roomSchema';
import { roomDefinitions } from '../../src/world/rooms';

const { capsuleHeight, capsuleRadius } = tuning.player;

// Odstęp od brył na wysokości stojącego gracza na płaskiej podłodze.
function clearance(id: string, x: number, y: number, z: number) {
  const room = roomDefinitions.get(id)!;
  return Math.min(
    ...room.blocks
      .filter(
        (b) =>
          b.position.y + b.size.y / 2 > y + 0.01 &&
          b.position.y - b.size.y / 2 < y + capsuleHeight,
      )
      .map((b) => distanceToBlockXZ(b, x, z)),
  );
}

it('run7: obie bramki biometryczne mają wolne wyjścia, a obraz nie przecina drzwi', () => {
  for (const x of [-4, 4])
    for (const z of [8.2, 7.55, 6.75])
      expect(clearance('run7', x, 0, z)).toBeGreaterThan(capsuleRadius);
  const decor = roomDefinitions.get('run7')!.decor!;
  const doors = decor.filter((d) => d.model === 'res_interior_door_frame');
  const pictures = decor.filter((d) => d.model === 'res_wall_art_triptych');
  expect(doors.length).toBeGreaterThan(0);
  for (const { position: p } of pictures)
    for (const { position: door } of doors)
      if (p.y >= door.y && p.y < door.y + 3.6)
        expect(Math.hypot(p.x - door.x, p.z - door.z)).toBeGreaterThan(2);
});

it('run12: gracz nie mieści się w ślepej kieszeni za szafą serwerową', () => {
  expect(clearance('run12', 17.56, 0, -17.93)).toBeLessThan(capsuleRadius);
});

it('run16: gracz może wyjść z każdych drzwi i stanąć w punkcie powrotu na peron', () => {
  const { tracks, stopX, floorY } = roomDefinitions.get('run16')!.metro!;
  for (const track of tracks)
    for (const center of metroCarCenters)
      for (const dx of metroTrain.doorX) {
        const x = stopX + (center + dx) * track.direction;
        const edge = track.z + (track.direction * metroTrain.widthM) / 2;
        for (const offset of [
          0,
          tuning.metro.platformReturnM / 2,
          tuning.metro.platformReturnM,
        ])
          expect(
            clearance('run16', x, floorY, edge + track.direction * offset),
          ).toBeGreaterThan(capsuleRadius);
      }
});

it('run19: kapsuły stoją poza obrysem ramp kładki', () => {
  const { blocks, decor } = roomDefinitions.get('run19')!;
  const ramps = blocks.filter((b) => b.walkable && b.rotation?.x);
  expect(ramps.length).toBeGreaterThan(0);
  const pods = decor!.filter((d) => d.model === 'bio_pod');
  expect(pods).toHaveLength(6);
  for (const { position } of pods)
    for (const ramp of ramps)
      expect(distanceToBlockXZ(ramp, position.x, position.z)).toBeGreaterThan(
        0.7,
      );
});

it('run25: środek szklarni i wejście do kabiny dekontaminacyjnej są wolne', () => {
  expect(clearance('run25', -23.5, 0, -12.62)).toBeGreaterThan(capsuleRadius);
  expect(clearance('run25', 22.6, 0, 10.925)).toBeGreaterThan(capsuleRadius);
});

it('run26: tablice i szafy nie zasłaniają ściany dowodzenia ani monitorów CCTV', () => {
  const wall = roomDefinitions
    .get('run26')!
    .decor!.filter(
      ({ position: p }) =>
        p.y < 3 &&
        p.z < -20.6 &&
        ((p.y < 0 && p.x < -10) || Math.abs(p.x) < 10),
    );
  expect(wall.map((d) => d.model)).toEqual(
    Array(3).fill('res_cctv_monitor_wall'),
  );
});

it('run26: recepcja ma jedną ladę, a tablice wiszą nad podłogą', () => {
  const decor = roomDefinitions.get('run26')!.decor!;
  expect(decor.filter((d) => d.model === 'off_reception_desk')).toHaveLength(1);
  const boards = decor.filter(
    (d) =>
      d.model === 'off_whiteboard_wall' || d.model === 'lab_corkboard_evidence',
  );
  expect(boards.length).toBeGreaterThan(0);
  for (const board of boards) expect(board.position.y).toBeGreaterThan(0);
});

it('run28: między kontenerem a pachołkiem można wyjść z krańca nabrzeża', () => {
  for (let x = -25.4; x <= -19; x += 0.25)
    expect(clearance('run28', x, 0, 17.65)).toBeGreaterThan(capsuleRadius);
});
