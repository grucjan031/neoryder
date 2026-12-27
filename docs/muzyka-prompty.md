# Prompty muzyki NEORYDER (do zewnętrznego generatora AI)

Każdy prompt odpowiada jednej pętli z `src/data/audio/music.json` (synteza w grze zostaje jako zapas).
Prompty są po angielsku, bo tak najlepiej rozumieją je generatory (Suno, Udio, Stable Audio, ElevenLabs Music itp.).

## Zasady wspólne (dopisz do każdego promptu, jeśli generator ma pole „style”)

- **Instrumental, no vocals, no lyrics** — w grze mówią NPC, wokal by się z nimi gryzł.
- **Seamless loop**: bez wstępu i zakończenia, ten sam poziom energii od początku do końca, długość 1:30–3:00.
- Klimat: Neon Noir, nocne deszczowe uliczki bliskiej przyszłości, chłodne pogłosy, analogowe syntezatory, lekki szum taśmy.
- Unikaj: gitar rockowych, orkiestry hollywoodzkiej, dubstepowych dropów, chiptune'u.
- Eksport: WAV albo MP3 320 kbps, 44,1 kHz. Pliki nazywaj id pętli (np. `calm.mp3`).

## Kryjówka i spokój

| Pętla      | BPM | Prompt                                                                                                                                                                                                                                                  |
| ---------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `calm`     | 74  | Dark ambient synthwave, slow 74 BPM, warm detuned sawtooth pads in A minor, soft sub-bass pulse, gentle filtered arpeggio, distant tape hiss, melancholic but safe, underground hideout in a rainy cyberpunk city at night, seamless loop, instrumental |
| `calmRain` | 62  | Very slow 62 BPM rain-soaked ambient, deep evolving pads, round sub bass, sparse glassy bell notes with long reverb, steady soft rain texture, lonely neon street after midnight, cinematic noir, seamless loop, instrumental                           |
| `calmDawn` | 92  | Hopeful dawn synthwave at 92 BPM, airy pads, soft four-on-the-floor kick, plucky arpeggio rising slowly, light noise sweeps, first grey light over a wet megacity, calm optimism, seamless loop, instrumental                                           |
| `act1Calm` | 80  | Downtempo noir electronica 80 BPM, muted bassline, dusty closed hi-hats, warm minor pads, smoky late-night bar feel, cyberpunk detective mood, restrained and moody, seamless loop, instrumental                                                        |
| `act2Calm` | 68  | Cold underwater-like ambient 68 BPM, chiming bells, sonar pings panning left and right, deep sub drone, sparse minor pads, flooded subway tunnels, tense curiosity, seamless loop, instrumental                                                         |
| `act3Calm` | 60  | Solemn dark ambient 60 BPM, low drone, distant wordless choir pad (synth, not real voices), slow heavy bell strikes, vast empty corporate tower at night, ominous calm before the end, seamless loop, instrumental                                      |

## Skradanie

| Pętla     | BPM | Prompt                                                                                                                                                                                                               |
| --------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `stealth` | 90  | Minimal stealth electronica 90 BPM, pulsing sub bass, ticking hi-hats, slowly rising filtered tension drone, no melody, sneaking through a guarded neon facility, suspenseful and quiet, seamless loop, instrumental |

## Walka

| Pętla        | BPM | Prompt                                                                                                                                                                                                                                                        |
| ------------ | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `combat`     | 128 | Aggressive darksynth 128 BPM, punchy kick and snare, driving 16th-note analog bassline, saturated minor stabs, urgent pads, fast close-quarters fight with plasma blades and gunfire in a rainy alley, high energy without drops, seamless loop, instrumental |
| `act2Combat` | 118 | Industrial cyberpunk 118 BPM, heavy metallic kick, gritty snare, distorted rolling bass, cold pads, fight in flooded concrete tunnels, relentless and claustrophobic, seamless loop, instrumental                                                             |
| `act3Combat` | 136 | Intense darksynth 136 BPM, hard kick, fast hi-hats, screaming saw arpeggio, overdriven bass, alarm-like synth stabs, final assault on a corporate tower, desperate and epic, seamless loop, instrumental                                                      |

## Boss

| Pętla  | BPM | Prompt                                                                                                                                                                                                                    |
| ------ | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `boss` | 140 | Boss battle darksynth 140 BPM, pounding kick and snare, dissonant cluster chords, siren-like alarm synth, massive distorted bass, menacing stabs, towering cybernetic enemy, maximum tension, seamless loop, instrumental |

## Menu (nowa pętla, nie ma jej jeszcze w `music.json`)

Neon noir title theme 84 BPM, slow cinematic synthwave, lush detuned pads, lonely lead synth melody with long delay, soft rain, sense of a story about to begin in a drowned cyberpunk city, 2 minutes, loopable, instrumental

## Jak podpiąć w grze

Plik stereo MP3 (ok. 90 s, bez głosu) wrzuć do `public/assets/music/` i dopisz do pętli w `src/data/audio/music.json`:

```json
"recordings": [{ "file": "act1Calm.mp3", "gain": 1, "loopStartS": 24, "loopEndS": 84, "loopFadeS": 1.6 }]
```

`loopStartS` i `loopEndS` ustaw na początkach taktów, z zapasem `loopFadeS` po `loopEndS`. Kolejny wpis w tablicy to wariant.
Bez wpisu lub pliku gra synteza. Szczegóły: `docs/systems/audio.md`.

## Klub PULS (run15)

Muzyka z nagłośnienia klubu (diegetyczna, gra przed walką) i jej wariant na walkę w tym samym tempie, żeby przejście było płynne. Wersję stłumioną za ścianami (zaplecze, WC) gra sama gra filtrem dolnoprzepustowym, osobny plik nie jest potrzebny.

| Pętla        | BPM | Prompt                                                                                                                                                                                                                                                                                                                                                                            |
| ------------ | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `club`       | 126 | Futuristic underground club track 126 BPM, deep tech-house and darkwave fusion, solid four-on-the-floor kick, rolling offbeat sub bass, crisp open hi-hats, hypnotic detuned minor synth riff, glassy plucks, long filtered build-ups without drops, neon-lit nightclub in a rainy cyberpunk megacity at 2 AM, dancefloor groove, cool and seductive, seamless loop, instrumental |
| `clubCombat` | 126 | Same 126 BPM dark club groove turned into a fight: pounding distorted kick, driving 16th-note acid bassline, sharp clap on 2 and 4, aggressive saw stabs, sirens-like filtered sweeps, tension rising but steady, shootout and plasma-blade fight on a nightclub dancefloor under strobes, high energy without dubstep drops, seamless loop, instrumental                         |
