# Prompty dźwięków NEORYDER

Do generatora efektów (np. ElevenLabs Sound Effects). Prompty po angielsku. Nazwa pliku = identyfikator dźwięku w grze.

Ustawienia: WAV/OGG 44,1 kHz, mono (ambient stereo), bez ciszy na początku, bez muzyki i głosów. Z każdego promptu 3 warianty: `nazwa_1`, `nazwa_2`, `nazwa_3`.

Prompty nagrań z 27 XII 2026 (spelle, perki, bossowie, zapowiedzi, kroki, mechanizmy, metro, kryjówka, pętle otoczenia) są w dzienniku `tools/audio/elevenlabs.json`: prompt, długość, wpływ promptu, sesja, koszt i pliki. Tabele niżej opisują pierwszą partię.

## 1. Rdzeń walki

| Plik | Długość | Prompt |
|---|---|---|
| `swing` | 0,4 s | Fast energy blade swing, sharp electric whoosh with a rising hum, crisp air cut, sci-fi plasma weapon, punchy, no impact |
| `hitLight` | 0,3 s | Plasma blade slicing into armored body, short sizzling cut with a crunchy metallic impact, electric crackle tail, punchy video game hit |
| `hitHeavy` | 0,6 s | Heavy charged plasma blade strike, deep bass thump, metal armor crunch, electric burst, sub-bass punch, satisfying video game impact |
| `kill` | 0,8 s | Enemy body shattering into glowing shards, glass and ceramic burst, digital crackle, debris tinkling down, satisfying arcade kill sound |
| `parry` | 0,7 s | Perfect parry, bright metallic ring of an energy blade deflecting a projectile, high-pitched clang with shimmering resonance tail, rewarding and crisp |
| `block` | 0,3 s | Energy shield block, dull electric thud, buzzing plasma absorbing impact, short and muffled |
| `hitGun` | 0,2 s | Laser bolt hitting armored target, short sharp zap with a small metallic tick, punchy |
| `playerHurt` | 0,4 s | Player taking damage in a sci-fi shooter, muffled body impact with a short distorted electronic glitch, low thump |
| `wallSlam` | 0,5 s | Body slammed hard into a concrete wall, heavy thud, cracking concrete, metal armor rattling |
| `explosion` | 1,5 s | Compact sci-fi explosion, punchy bass boom, electric crackle, debris and glass falling, short tail, no long rumble |
| `execute` | 1,0 s | Brutal finishing strike with an energy blade, slowed-down heavy slash, deep bass hit, shatter burst, dramatic and cinematic |

## 2. Ruch i zasoby gracza

| Plik | Długość | Prompt |
|---|---|---|
| `dash` | 0,4 s | Quick cybernetic dash, short air burst with a servo whine and a whoosh, fast and light |
| `land` | 0,3 s | Boots landing on a wet metal floor after a jump, solid thud with a light splash |
| `footstep_metal` | 0,25 s | Single heavy boot footstep on a wet metal grate, rainy night, close mic (6 wariantów) |
| `footstep_concrete` | 0,25 s | Single boot footstep on wet concrete, slight splash, close mic (6 wariantów) |
| `overheat` | 1,2 s | Weapon overheating, hissing steam vent, rising electronic alarm beep, metal ticking as it cools |
| `heatWarning` | 0,4 s | Short warning beep from a weapon heat sensor, two quick rising tones, subtle |
| `lowHealth` | 2,0 s, pętla | Slow muffled heartbeat with a faint electronic pulse, tense, seamless loop |
| `denied` | 0,3 s | Short negative UI buzz, power unavailable, low two-tone error |
| `bladeHum` | 3,0 s, pętla | Idle energy blade hum, steady low electric drone with a soft crackle, seamless loop |

## 3. Bronie

| Plik | Długość | Prompt |
|---|---|---|
| `blasterShot` | 0,3 s | Sci-fi blaster pistol shot, punchy laser zap with a low thump, short tail |
| `shot_pistol` | 0,25 s | Compact energy pistol shot, tight snappy zap, light and fast |
| `shot_revolver` | 0,5 s | Heavy energy revolver shot, deep powerful blast with a metallic echo, slow and weighty |
| `shot_rifle` | 0,2 s | Energy assault rifle single shot, sharp punchy laser crack, designed for rapid fire |
| `shot_smg` | 0,12 s | Very short light energy SMG shot, high-pitched tick zap, designed for very fast fire |
| `shot_scatter` | 0,5 s | Energy shotgun blast, wide crackling spread of plasma pellets, heavy bass punch |
| `shot_sniper` | 1,0 s | Railgun sniper shot, charged whine then a massive sharp crack, long metallic echo |
| `shot_beam` | 2,0 s, pętla | Continuous laser beam, steady buzzing electric hum with crackle, seamless loop |
| `shot_arc` | 0,5 s | Lightning arc weapon, crackling electric discharge jumping between targets |
| `shot_crossbow` | 0,4 s | Magnetic crossbow firing, electromagnetic thunk with a whipping bolt release |
| `shot_grenade` | 0,5 s | Grenade launcher thump, hollow pneumatic launch with a metallic clack |
| `emp` | 1,2 s | EMP burst, deep electric pulse, electronics shutting down with a descending whine |
| `enemyShot` | 0,4 s | Slow enemy plasma projectile fired, low hum with a whooshing travel sound, clearly audible and readable |

## 4. Moce Rezonansu

| Plik | Długość | Prompt |
|---|---|---|
| `push` | 0,7 s | Telekinetic force push, deep resonant whoosh with a bass shockwave, air pressure wave |
| `power_grab` | 0,8 s | Telekinetic grab, rising warped hum, object lifted with a vibrating resonance |
| `power_chain` | 0,7 s | Lightning bolt power, crackling electric discharge chaining between multiple targets |
| `power_shockwave` | 1,2 s | Ground shockwave, massive bass slam with a radial rushing wave, debris rattling |
| `power_barrier` | 1,0 s | Energy barrier activating, shimmering resonant hum rising into a glassy shield tone |
| `power_focus` | 1,5 s | Time slowing down, pitch-dropping whoosh, muffled world, deep heartbeat-like pulse |

## 5. Wrogowie

| Plik | Długość | Prompt |
|---|---|---|
| `telegraph` | 0,5 s | Enemy attack warning, short rising electric charge-up whine, clear and readable |
| `telegraphHeavy` | 0,8 s | Heavy unblockable attack warning, deep rising growl of charging energy with an alarm-like tone |
| `telegraphAim` | 1,0 s | Sniper laser locking on, thin rising electronic tone that speeds up, tense |
| `enemy_alert` | 0,5 s | Robotic security guard spotting the player, short distorted radio chirp |
| `drone_loop` | 2,0 s, pętla | Small hovering security drone, buzzing rotor whine, seamless loop |
| `shield_hit` | 0,3 s | Projectile hitting a riot energy shield, dull ringing metallic thud with an electric buzz |
| `turret_loop` | 2,0 s, pętla | Automated turret idle, servo motor ticking and low electrical hum, seamless loop |

## 6. Interfejs, fale, kryjówka

| Plik | Długość | Prompt |
|---|---|---|
| `waveStart` | 1,0 s | Combat encounter starting, tense synth stab with a low alarm pulse, dark cyberpunk |
| `waveCleared` | 1,5 s | Area cleared, satisfying resolving synth chord with a soft whoosh, relief |
| `pickup` | 0,4 s | Collecting data currency, bright digital chime with a sparkle |
| `runReward` | 1,0 s | Choosing an upgrade reward, rich rising synth chime, rewarding |
| `implant` | 1,0 s | Cybernetic implant installed, mechanical click followed by a rising neural electric hum |
| `ui_click` | 0,1 s | Minimal futuristic UI click, soft and clean |
| `ui_hover` | 0,08 s | Very subtle UI hover tick, soft high tone |
| `radioOpen` | 0,4 s | Walkie-talkie radio click with short static burst |
| `radioClose` | 0,4 s | Walkie-talkie radio release click with a tiny static tail |
| `elevatorBell` | 1,0 s | Old industrial elevator arrival bell, single ding with metallic reverb |
| `elevatorMotor` | 3,0 s, pętla | Industrial elevator motor hum and cable rattle, seamless loop |
| `metroApproach` | 6,0 s | Subway train approaching through a tunnel, rising rumble, wind push and rail squeal |
| `metroArrive` | 2,0 s | Subway train final brake release, air hiss, doors sliding open with a soft two-tone chime |
| `metroDoors` | 2,5 s | Subway doors closing warning, repeated electronic beeps then rubber doors thud |
| `metroDepart` | 6,0 s | Electric subway train accelerating away, rising inverter whine fading into a tunnel |
| `hub_meow` | 0,8 s | A cat meowing softly in a quiet room |
| `hub_rat` | 0,8 s | Small rat squeaking and scurrying on concrete |

## 7. Ambient (stereo, pętle 30–60 s)

| Plik | Prompt |
|---|---|
| `amb_rain_street` | Night rain in a narrow cyberpunk alley, rain on metal and puddles, distant traffic hum, faint buzzing neon signs, seamless loop |
| `amb_interior` | Empty industrial interior at night, low ventilation hum, distant rain on the roof, occasional metal creak, seamless loop |
| `amb_hideout` | Underground resistance hideout, quiet electronics hum, dripping water, distant muffled city, seamless loop |
| `amb_server` | Server room, dense fan noise and electronic hum, soft blinking beeps, seamless loop |
