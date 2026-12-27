"""Składa nagrania ElevenLabs w pliki gry (public/assets/sfx) i wpisuje je do danych.

Wejście: dziennik tools/audio/elevenlabs.json (generacje) i katalog z surowymi MP3 <id>.mp3.
Użycie: FFMPEG=... python tools/audio/buildRecordings.py <katalog_mp3> <poziomy_syntezy.json>
Poziomy docelowe to dBA najgłośniejszych 100 ms w grze (z `volume`, przed masterGain).
"""
import json
import os
import subprocess
import sys

import numpy as np

from audioMeasure import FF, SR, env, lfilter, load, meas, A, B

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
OUT = os.path.join(ROOT, 'public', 'assets', 'sfx')
SFX = os.path.join(ROOT, 'src', 'data', 'audio', 'sfx.json')
LOOPS = os.path.join(ROOT, 'src', 'data', 'audio', 'loops.json')
UI = os.path.join(ROOT, 'src', 'data', 'audio', 'uiSamples.json')
LOG = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'elevenlabs.json')
SAMPLE_GAIN = 0.6
MARGIN = 0.1
PEAK = 0.84
# Nagrania sprzed tego skryptu o tych samych nazwach zostają nietknięte.
FIRST = {'telegraph': 4, 'telegraphHeavy': 2, 'telegraphAim': 2}

# dźwięk: (początek promptu, ile wersji, poziom dBA albo None = jak synteza, opcje)
# opcje: st = stereo, max = najdłużej (s), trim = próg początku względem szczytu (dB)
# telegraphPush, telegraphNullZone i telegraphGrenade celowo bez nagrań: dwa pierwsze brzmią niemal tak samo
# (dudnienie ok. 55 Hz), a trzecie jak zwykły cios; synteza odróżnia je lepiej.
M = {
    'spell_fireball': ('Fireball launch', 3, -23, dict(st=1, max=1.4)),
    'spell_timeRewind': ('Time rewinding', 2, -22, dict(st=1, max=1.4, trim=-24)),
    'spell_heal': ('Healing energy surge', 3, -25, dict(st=1, max=1.6)),
    'spell_quantumAllies': ('Three ghostly', 3, -24, dict(st=1, max=1.3)),
    'spell_stun': ('Stunning shock', 3, -21, dict(st=1, max=1)),
    'spell_spectralArmor': ('Energy armor plates', 3, -23, dict(st=1, max=0.8)),
    'spell_spectralDaggers': ('Several thin', 3, -24, dict(st=1, max=0.6)),
    'spell_spectralWolf': ('Ghostly wolf', 3, -23, dict(st=1, max=1.3)),
    'spell_gravityWell': ('Gravity well', 3, -28, dict(st=1, max=1.6)),
    'spell_phaseStep': ('Short phase', 2, -24, dict(st=1, max=0.6)),
    'spell_soulBind': ('Binding energy', 3, -25, dict(st=1, max=1.1)),
    'spell_burst': ('Energy blast', 3, -22, dict(max=0.8)),
    'spell_discharge': ('Electric discharge', 3, -27, dict(max=0.5)),
    'spell_collapse': ('Singularity coll', 3, -19, dict(max=1.4)),
    'spell_rift': ('Small rift', 3, -29, dict(max=0.6)),
    'spell_bite': ('Fierce wolf', 4, -26, dict(max=0.5)),
    'spell_slash': ('Ghostly energy sword', 4, -27, dict(max=0.4)),
    'spell_block': ('Bullet absorbed', 4, -27, dict(max=0.4)),
    'spell_shatter': ('Energy armor shattering', 3, -20, dict(st=1, max=0.9)),
    'spell_arrive': ('Snapping back', 2, -24, dict(st=1, max=0.6)),
    'spell_heartbeat': ('Single deep heartbeat', 2, -37, dict(max=0.65)),
    'spell_end': ('Magic energy fading', 3, -35, dict(max=0.8)),
    'perkOn': ('Cybernetic boost', 3, -28, dict(max=0.6)),
    'bossEnter': ('Boss arrival', 2, -21, dict(max=2.8)),
    'bossPhase': ('Huge enemy powering', 2, -19, dict(max=2)),
    'bossBlinkOut': ('Teleport vanish', 3, -23, dict(max=0.7)),
    'bossBlinkIn': ('Teleport reappearance', 3, -21, dict(max=0.75)),
    'bossSplit': ('Energy being splitting', 2, -21, dict(max=1.3)),
    'bossMerge': ('Two energy bodies', 2, -20, dict(max=1.1)),
    'bossDeflect': ('Plasma blade deflecting', 3, -25, dict(max=0.55)),
    'bossLand': ('Giant armored brute', 3, -20, dict(max=0.8, trim=-8)),
    'bossWallImpact': ('Charging giant', 3, -20, dict(max=1)),
    'telegraph': ('Melee attack warning', 3, None, {}),
    'telegraphAim': ('Targeting laser', 3, None, {}),
    'telegraphFuse': ('Explosive vest', 2, None, {}),
    'telegraphHeavy': ('Heavy unblockable', 3, None, {}),
    'telegraphMortar': ('Mortar launch', 2, None, {}),
    'telegraphRocket': ('Rocket launcher', 2, None, {}),
    'telegraphShield': ('Energy shield projector', 2, None, {}),
    'telegraphSummon': ('Reinforcement signal', 2, None, {}),
    'telegraphDeploy': ('Turret deploying', 2, -25, dict(max=2.1)),
    'telegraphBlink': ('Enemy about to teleport', 2, None, {}),
    'telegraphBarrier': ('Glass-like', 2, -23, {}),
    'telegraphGrab': ('Loud steel cable', 2, -26, {}),
    'telegraphLaser': ('Loud industrial laser', 2, None, {}),
    'telegraphGridHack': ('Loud computer glitch', 2, None, {}),
    'telegraphSlam': ('Giant raising fists', 2, -26, {}),
    'telegraphSwipe': ('Metal claws', 2, None, {}),
    'telegraphCharge': ('Armored brute starting', 2, -26, {}),
    'telegraphLeap': ('Loud mechanical spring', 2, None, {}),
    'telegraphWave': ('Wave of energy', 2, -26, {}),
    'telegraphSweep': ('Beam sweeping', 2, -27, {}),
    'telegraphCombo': ('Blade flourish', 2, -26, {}),
    'telegraphDash': ('Enemy dash', 2, -27, {}),
    'telegraphSpin': ('Spinning blade', 2, -26, {}),
    'telegraphThrow': ('Heavy object ripped', 2, None, {}),
    'telegraphSplit': ('Clone splitting', 2, None, {}),
    'telegraphSwap': ('Two fighters', 2, None, {}),
    'telegraphRain': ('Barrage incoming', 2, -23, {}),
    'telegraphSwarm': ('Swarm of tiny', 2, None, {}),
    'telegraphMalfunction': ('Machine malfunctioning', 2, -26, {}),
    'telegraphMineArm': ('Land mine', 2, None, {}),
    'telegraphMark': ('Tactical target', 2, None, {}),
    'telegraphHeal': ('Loud sci-fi healing', 2, -27, {}),
    'telegraphDecoys': ('Holographic decoys', 2, -27, {}),
    'telegraphCloak': ('Loud digital invis', 2, -24, {}),
    'telegraphPull': ('Chain hook', 2, None, {}),
    'telegraphNet': ('Net gun', 2, -27, {}),
    'telegraphCone': ('Flamethrower', 2, -23, {}),
    'telegraphRelease': ('Overloaded capacitor', 2, -25, {}),
    'telegraphShockwave': ('Hydraulic hammer', 2, -25, {}),
    'telegraphHop': ('Small robot hopping', 2, -27, {}),
    'telegraphHatch': ('Mechanical nest', 2, -26, {}),
    'blinkArrive': ('Enemy materializing', 2, None, {}),
    'turretRoll': ('Small wheeled combat', 3, -36, dict(max=0.5)),
    'turretBrake': ('Small wheeled turret braking', 2, -34, {}),
    'enemyStep': ('Heavy armored combat', 6, -35, dict(cut=0.32)),
    'mech_lever': ('Big industrial lever', 2, -29, {}),
    'mech_button': ('Large industrial push', 2, -32, {}),
    'mech_valve': ('Rusty pipe', 2, -31, {}),
    'mech_breaker': ('High voltage', 2, -26, {}),
    'mech_warn': ('Industrial machine warning', 2, -27, {}),
    'mech_move': ('Heavy crane', 2, -30, dict(trim=-26)),
    'mech_stop': ('Heavy machinery', 2, -31, {}),
    'mech_impact': ('Shipping container', 3, -19, {}),
    'mech_steam': ('High pressure steam', 2, -23, {}),
    'mech_electric': ('Transformer disch', 2, -25, {}),
    'mech_fire': ('Gas flame', 2, -24, {}),
    'mech_frost': ('Cryogenic', 2, -25, {}),
    'mech_lights': ('Big hall lights', 1, -29, {}),
    'mech_supply': ('Supply crate', 2, -28, {}),
    'mech_bell': ('Huge bronze', 1, -22, dict(max=3.2)),
    'metroApproach': ('Subway train approaching', 1, None, dict(max=5, trim=-60)),
    'metroArrive': ('Subway train braking', 2, -25, dict(max=2)),
    'metroDoors': ('Subway train sliding', 1, -31, dict(max=3)),
    'metroDepart': ('Subway train departing', 1, -29, dict(max=5, trim=-40)),
    'bagHit': ('Punching a heavy', 4, -35, dict(cut=0.5)),
    'hub_draisine_joint': ('Handcar', 3, -36, {}),
    'hub_draisine_stop': ('Small rail cart', 2, -32, {}),
    'hub_ferry_pole': ('Wooden boat pole', 3, -37, {}),
    'hub_ferry_dock': ('Small boat bump', 2, -30, {}),
    'hub_ferry_winch': ('Hand winch', 2, -36, {}),
    'hub_ferry_crate': ('Heavy wooden crate', 2, -34, {}),
    'hub_pool_click': ('Pool table break', 3, -35, dict(cut=0.14)),
    'hub_pool_pocket': ('Billiard ball dropping', 2, -33, {}),
    'hub_boat_splash': ('Small object plop', 2, -35, {}),
    'hub_bell': ('Small brass ship', 2, -27, {}),
    'hub_knife_throw': ('Throwing knife leaving', 2, -37, {}),
    'hub_knife_stick': ('Throwing knife sticking', 3, -30, {}),
    'hub_knife_clang': ('Knife bouncing', 2, -29, {}),
    'hub_applause': ('Small crowd of about', 2, -35, dict(max=3)),
    'hub_puppet_crank': ('Old mechanical puppet', 2, -33, {}),
    'hub_puppet_fall': ('Wooden marionette', 2, -32, {}),
    'hub_turnstile': ('Metal subway turnstile', 2, -34, {}),
    'step_concrete': ('Footsteps of one person in rubber', 6, -42, dict(cut=0.3)),
    'step_metal': ('Footsteps of one person in boots walking on a metal', 6, -40, dict(cut=0.38)),
    'step_wood': ('Footsteps of one person in boots walking on old', 6, -41, dict(cut=0.32)),
    'step_dirt': ('Footsteps of one person in boots walking on dirt', 6, -41, dict(cut=0.34)),
    'step_water': ('Footsteps of one person in boots walking through', 6, -39, dict(cut=0.3)),
    'shieldHit': ('Bullet hitting an energy', 3, -30, {}),
    'enemyAlert': ('Enemy notices', 3, -28, {}),
    'alarm': ('Security alarm', 1, -26, dict(max=2.4)),
    'implant': ('Cybernetic implant', 2, -23, dict(st=1, max=1.7)),
    'playerJump': ('Person jumping', 3, -42, {}),
    'slide': ('Person sliding', 3, -35, {}),
    'bladeThrow': ('Plasma blade thrown', 3, -26, {}),
    'bladeReturn': ('Plasma blade caught', 3, -31, {}),
    'weaponSwitch': ('Switching weapons', 3, -36, {}),
    'propBreak': ('Wooden crate and', 4, -28, {}),
    'worldHit': ('Single bullet impact', 3, -34, dict(max=0.35)),
    'playerDeath': ('Hero defeated', 2, -27, dict(st=1, max=2.8)),
    'levelUp': ('Level up', 2, -23, dict(st=1, max=1.7)),
    'enemyShieldDown': ('Enemy energy shield', 3, -24, {}),
    'ui_bookOpen': ('Opening a heavy leather', 2, None, dict(max=0.7)),
    'ui_pageFlip': ('Turning a single', 3, None, dict(max=0.4)),
}
# Dźwięki korzystające z cudzych nagrań (bez nowych plików).
SHARE = {
    'hub_ride_lever': ('mech_lever', -32),
    'hub_ride_joint': ('hub_draisine_joint', -38),
    'hub_ride_brake': ('hub_draisine_stop', -34),
    'hub_drill_jab': ('bagHit', -37),
    'hub_drill_cross': ('bagHit', -35),
}
# pętla: (początek promptu, kanały, kb/s)
LOOP = {
    'rain': ('Steady night rain', 2, 112), 'wind': ('Cold wind', 2, 96),
    'fire': ('Fire burning', 1, 64), 'generator': ('Diesel', 1, 56),
    'drip': ('Water dripping', 1, 64), 'steam': ('Steam leaking', 1, 64),
    'screens': ('Server room', 1, 56), 'crowd': ('Crowd murmur', 2, 96),
    'radio': ('Old radio', 1, 56), 'cooking': ('Street food', 1, 64),
    'purr': ('Cat purring', 1, 48), 'water': ('Canal water', 1, 64),
    'rumble': ('Deep underground', 1, 48), 'hum': ('Neon sign', 1, 56),
    'resonance': ('Mysterious', 1, 64), 'keys': ('Fast typing', 1, 64),
    'snore': ('Person snoring', 1, 48), 'press': ('Factory stamping', 1, 64),
    'hammer': ('Blacksmith', 1, 64), 'train': ('Fast subway', 1, 80),
    'blade': ('Plasma blade held', 1, 64), 'drone': ('Small military', 1, 64),
}
# Impulsowe pętle porównujemy po najgłośniejszych 100 ms, resztę po średniej.
IMPULSE = {'drip', 'keys', 'press', 'hammer', 'snore'}
LEVEL = {'blade': -40, 'drone': -34}


def fade(x, a, b):
    n, m = min(len(x) // 4, int(a * SR)), min(len(x) // 3, int(b * SR))
    w = np.ones(len(x))
    if n:
        w[:n] = np.linspace(0, 1, n)
    w[-m:] *= np.cos(np.linspace(0, np.pi / 2, m)) ** 2
    return x * (w if x.ndim == 1 else w[:, None])


def slices(x, gap=0.18):
    t, e = env(x, 0.02, 0.002)
    out, last = [], -9
    for i in range(8, len(e)):
        if e[i] > e.max() - 22 and e[i] - e[i - 8] > 8 and t[i] - last > gap:
            out.append(max(0, t[i] - 0.004))
            last = t[i]
    return out


def is_warning(name):
    return name.startswith('telegraph') or name == 'blinkArrive'


def onset_ok(m):
    """Zapowiedź: wyraźny początek w 50 ms i szczyt niedługo po nim (albo początek równy szczytowi)."""
    return m['first50'] >= -8 and (m['tmax'] <= 250 or m['first50'] >= -3)


def shape(x, o):
    """Przycina ciszę z przodu i z tyłu, skraca, wygasza koniec."""
    t, e = env(x, 0.02, 0.002)
    on = t[np.argmax(e > e.max() + o.get('trim', -18))]
    x = x[max(0, int((on + (0.012 if on > 0 else 0)) * SR)):]
    x = x[:int(o.get('max', 9) * SR)]
    t, e = env(x, 0.02, 0.002)
    end = t[len(e) - 1 - np.argmax(e[::-1] > e.max() - 48)] + 0.04
    x = x[:max(int(0.06 * SR), int(end * SR))]
    return fade(x, 0.001, min(0.12, len(x) / SR * 0.25))


def drive(x, want):
    """Szczyt do PEAK; gdy bas nie dosięga poziomu, lekkie nasycenie dodaje harmoniczne."""
    x = x / np.abs(x).max() * PEAK
    k = 1.0
    while meas(x if k == 1 else np.tanh(x * k) * PEAK)['dba'] < want and k < 2.5:
        k *= 1.12
    return x if k == 1 else np.tanh(x * k) * PEAK


def write(x, path, kbps):
    ch = 1 if x.ndim == 1 else 2
    subprocess.run([FF, '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-i', '-',
                    '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', path],
                   input=x.astype(np.float32).tobytes(), check=True)


def main():
    raw, synth = sys.argv[1], json.load(open(sys.argv[2]))
    log = json.load(open(LOG, encoding='utf8'))
    sfx = json.load(open(SFX, encoding='utf8'))
    owned = {f for g in log['generations'] for f in g.pop('files', [])}
    gens = log['generations']
    levels, report, ui, measured = {}, [], {}, {}

    def target(file):
        path = os.path.join(OUT, file)
        assert file in owned or not os.path.exists(path), f'{file}: nie jest z tego skryptu'
        return path

    def take(prefix):
        got = [g for g in gens if g['prompt'].startswith(prefix)]
        assert got, prefix
        return got

    for name, (prefix, count, want, o) in M.items():
        s = sfx['sounds'].get(name)
        vol = s['volume'] if s else 1
        if want is None:
            want = -30 if name.startswith('ui_') else round(
                max(-29, min(-22, synth['sfx'][name]['dba'] + 20 * np.log10(vol))), 1)
        cands = []
        for g in take(prefix):
            x = load(os.path.join(raw, g['id'] + '.mp3'), 2 if o.get('st') else 1)
            if 'cut' in o:
                parts = [x[int(a * SR):int((a + o['cut']) * SR)] for a in slices(x)]
                parts = [p for p in parts if len(p) >= o['cut'] * SR * 0.95]
            else:
                parts = [x]
            for p in parts:
                if np.abs(p).max() < 0.02:
                    continue
                clip = meas(p)['clip']
                y = shape(p, o)
                m = meas(y)
                bad = clip * 0.2 + max(0, -10 - m['first50']) * 3 + max(0, m['tmax'] - 250) / 40
                if m['s'] < 0.12:
                    bad += 50
                if is_warning(name) and not onset_ok(m):
                    bad += 30
                if m['dba'] < -44:
                    bad += 20 * (not name.startswith(('hub_', 'step_')))
                cands.append((bad, g, y))
        if 'cut' in o:  # kroki: wersje najbliższe medianie poziomu
            mid = np.median([meas(c[2])['dba'] for c in cands])
            cands = [(c[0] + abs(meas(c[2])['dba'] - mid), c[1], c[2]) for c in cands]
        cands.sort(key=lambda c: c[0])
        files, gains = [], {}
        chosen = [c for c in cands[:count] if c[0] < 50] or cands[:1]
        if is_warning(name):
            chosen = [c for c in chosen if onset_ok(meas(c[2]))]
            assert chosen, f'{name}: żadna wersja nie ostrzega na czas'
        for i, (bad, g, y) in enumerate(chosen, FIRST.get(name, 1)):
            y = drive(y, want + 1)
            file = f'{name}_{i}.mp3'
            path = target(file)
            write(y, path, 128 if y.ndim == 2 else 80)
            m = meas(load(path, y.ndim))
            levels[file] = m['dba']
            measured[file] = {k: m[k] for k in ('s', 'on', 'tmax', 'first50', 'dba', 'cen', 'clip')}
            files.append(file)
            peak = np.abs(load(path, y.ndim)).max()
            total = min(10 ** ((want - m['dba']) / 20), 0.95 / peak)
            gains[file] = round(float(total / (vol * (1 if name.startswith('ui_') else SAMPLE_GAIN))), 3)
            g.setdefault('files', []).append(file)
            report.append((name, file, m, want))
        if s:
            s['samples'], s['sampleGains'] = files, gains
        else:
            assert name.startswith('ui_'), name
            ui[name[3:]] = [dict(file=f, gain=v) for f, v in gains.items()]
    for name, (src, want) in SHARE.items():
        s = sfx['sounds'][name]
        s['samples'] = list(sfx['sounds'][src]['samples'])
        s['sampleGains'] = {f: round(float(10 ** ((want - levels[f]) / 20) / (s['volume'] * SAMPLE_GAIN)), 3)
                            for f in s['samples']}

    loops = {}
    for kind, (prefix, ch, kbps) in LOOP.items():
        best = None
        for g in take(prefix):
            x = load(os.path.join(raw, g['id'] + '.mp3'), ch)
            w = lfilter(B, A, x, axis=0)
            q = [10 * np.log10((p * p).mean() + 1e-12) for p in np.array_split(w, 8)]
            if best is None or np.std(q) < best[0]:
                best = (np.std(q), g, x)
        _, g, x = best
        # Ogranicznik: pojedyncze stuknięcia nie mogą wyskakiwać ponad tło.
        t, e = env(x, 0.02, 0.005)
        limit = 26 if kind in IMPULSE else 14
        over = np.maximum(0, e - (np.median(e) + limit))
        over = np.convolve(over, np.hanning(9) / np.hanning(9).sum(), 'same')
        att = np.interp(np.arange(len(x)) / SR, t + 0.01, 10 ** (-over / 20))
        x = x * (att if x.ndim == 1 else att[:, None])
        xf = int(0.4 * SR)
        n = len(x) - xf
        ramp = np.linspace(0, np.pi / 2, xf)
        fi, fo = np.sin(ramp), np.cos(ramp)
        if x.ndim == 2:
            fi, fo = fi[:, None], fo[:, None]
        y = x[:n].copy()
        y[:xf] = x[:xf] * fi + x[n:] * fo
        y = y / np.abs(y).max() * 0.85
        k = int(MARGIN * SR)
        file = f'loop_{kind}.mp3'
        write(np.concatenate([y[-k:], y, y[:k]]), target(file), kbps)
        z = load(os.path.join(OUT, file), ch)
        w = lfilter(B, A, z, axis=0)
        leq = 10 * np.log10((w * w).mean() + 1e-12)
        peak = env(z)[1].max()
        if kind in LEVEL:
            gain = LEVEL[kind] - leq
        elif kind in IMPULSE:
            gain = synth['amb'][kind]['dba'] - peak
        else:
            gain = synth['amb'][kind]['leq'] - leq
        loops[kind] = dict(file=file, lengthS=round(n / SR, 4), gain=round(float(10 ** (gain / 20)), 3))
        g['files'] = [file]
        report.append((kind, file, dict(s=round(n / SR, 1), dba=round(float(peak), 1), leq=round(float(leq), 1)), ''))
    player = {k: loops.pop(k) for k in LEVEL}
    json.dump(dict(ambience=loops, voices=player), open(LOOPS, 'w', encoding='utf8'), indent=2)
    json.dump(ui, open(UI, 'w', encoding='utf8'), indent=2)
    json.dump(sfx, open(SFX, 'w', encoding='utf8'), indent=2, ensure_ascii=False)
    log['measured'] = measured
    json.dump(log, open(LOG, 'w', encoding='utf8'), indent=1, ensure_ascii=False)
    for name, file, m, want in report:
        print(name, file, want, *[f'{k}={v}' for k, v in m.items()])


main()
