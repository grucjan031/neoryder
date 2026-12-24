// Zrzuty map run28–run30 do oceny wizualnej: node tools/screens/placeShots.mjs <run28|run29|run30> [katalog]
// Lista kadrów („x,z,yaw,pitch,y”) trafia do mapTour.mjs, który sam uruchamia i zamyka serwer.
import { spawnSync } from 'node:child_process';

const SHOTS = {
  run28: [
    // Nabrzeże, trap, sala gry.
    '0,18.8,0,6',
    '-14,18,-30,4',
    '18,17,60,6',
    '0,7,0,5',
    '-2,2,0,8',
    '7,-4,120,2',
    '0,-7.6,180,4,0.8',
    '-3,-3.6,120,0',
    // Bar, kambuz, automaty, kasa.
    '-9.3,6.8,40,0',
    '-20.8,3,-60,0',
    '-14.6,-2.4,60,-4',
    '-20.8,-7.2,-130,-4',
    '14.6,4.6,60,-2',
    '14.9,-7.8,140,-2',
    '8.8,-2.4,-40,-4',
    // Galeria, salon, gabinet, mostek, obchód.
    '-6.5,-2,-60,-10,4',
    '-6.6,4.6,-130,-6,4',
    '-9.4,6.5,50,-4,4',
    '-21,6.5,-50,-2,4',
    '-9.4,-2.4,60,-4,4',
    '-21,-3,-90,-4,4',
    '9.2,6.4,-40,0,4',
    '15.2,6.6,30,-2,4',
    '-23.5,6,10,-4,4',
    '17.5,-7,180,-4,4',
    // Pod pokładem.
    '-21,-7.4,-140,-4,-3.6',
    '-7.5,6.8,50,0,-3.6',
    '3,2.4,45,-4,-3.6',
    '4.8,-2.4,-60,0,-3.6',
    '14.9,2.4,80,-2,-3.6',
    '5,6.8,-60,0,-3.6',
    // Pokłady, rzeka, ponton.
    '-27,9,120,-14',
    '0,-12.2,20,-10',
    '34,-0.5,90,6',
    '26,9,60,4',
    '12.4,-10.5,0,2',
    '12,-15,180,4',
  ],
  run29: [
    // Plac, brama, karuzela.
    '0,27,0,8',
    '10,27,40,4',
    '0,16,0,4',
    '-7,12,-60,4',
    '0,-3,180,8',
    '-8.5,20,30,2',
    // Alejka bud i strefa jedzenia.
    '-20,22,150,4',
    '-22,21,20,4',
    '-20,9,-60,4',
    '-17,3,10,4',
    '16,23,-150,2',
    '30,24,60,4',
    // Autodrom, statek, młyn.
    '17,11,-60,0,0.6',
    '28,17,45,-2,0.6',
    '4,-5,0,14',
    '-4,-7,-30,8',
    '21,-2,0,14',
    '26,-20,150,10',
    // Tunel strachu, gabinet luster, warsztat.
    '-22,-2,0,8',
    '-22,-9.5,20,2',
    '-28,-13,-130,2',
    '-28.5,-20,-100,2',
    '-13.5,-15.5,150,0',
    '-12,-21.5,-160,2',
    '-3,-27,-110,0',
    '12,-28,120,0',
    // Dach, peron, podwórze, wyjście.
    '-13,-12,40,0,4.4',
    '-20,-9.5,-20,0,4.4',
    '8,-24.5,100,0,4.4',
    '-3,-24,-60,4,4.4',
    '-12,-25,90,2',
    '28,-28,140,14',
    '22,-24,0,4',
  ],
};
const [id, out = 'artifacts/maps'] = process.argv.slice(2);
if (!SHOTS[id])
  throw new Error(
    'Użycie: node tools/screens/placeShots.mjs <run28|run29|run30> [katalog]',
  );
const { status } = spawnSync(
  process.execPath,
  [
    'tools/screens/mapTour.mjs',
    id,
    '--out',
    out,
    '--prefix',
    's',
    '--wait',
    '1500',
    `--at=${SHOTS[id].join(';')}`,
  ],
  { stdio: 'inherit' },
);
process.exitCode = status ?? 1;
