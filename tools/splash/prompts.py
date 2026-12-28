"""Opisy 57 splashartów w stylu komiksowym gry (kreska i płaski cień jak w renderze gry).

  python tools/splash/prompts.py            # JSON: {plik: {prompt, refs}}

Obrazy generuje Codex (`tools/splash/generate.sh`), a `optimize.py` robi z nich wersje do gry.
Wzory (`refs`) to zrzuty z gry: `styl` miejsca, `obsada` postacie Iskry, `wrogowie` pancerze, `bossowie`, `kurier`.
"""
import json
import sys

STYLE = (
    "Comic book splash page for the game NEORYDER, landscape 16:9. The attached images are real screenshots and character "
    "sheets from the game: match THEIR look exactly. Thick clean black ink outlines with varying weight, flat cel-shaded "
    "colour, hard two-step shadows with solid black spotted areas, angular simplified shapes, a little ink hatching and "
    "halftone dots in the shadows, bold graphic light shapes. It must read as a printed cyberpunk noir comic panel or a "
    "cel-shaded game, NOT realistic, NOT a painting: no painterly brush texture, no photographic detail, no soft airbrush "
    "gradients, no 3D render look. Single full-bleed picture, no panel borders, no speech bubbles. "
)
PALETTE = (
    "Colours: dark cool navy, graphite and steel blue surroundings; environment neon ONLY amber #ffae1a, green #6dff4a, "
    "violet #8a5cff, royal blue #3d7bff and warm white #fff1d6. Red #e0262b is reserved for enemies and their technology. "
    "Bright cyan #00e5ff is reserved for the Courier (the player hero). Magenta #ff2bd6 is reserved for true Resonance "
    "energy. Do not use red, cyan or magenta anywhere else. "
)
LAYOUT = (
    "Composition: dynamic camera, strong depth, main subject in the centre or left of centre, large and readable; the "
    "scenery continues naturally and fully drawn into every corner, only with fewer details and no faces in the top right "
    "(never an empty flat dark shape there); the bottom fifth is darker. Ignore the minimap and interface in the "
    "screenshots. No readable text, letters, "
    "numbers, logos, watermark or signature: signs and screens carry abstract glyphs only. No gore, no franchise references."
)

KURIER = (
    "the Courier (hero: athletic figure in a dark graphite hooded courier jacket with thin cyan piping and glowing cyan "
    "cuffs, dark gloves, face always hidden by the hood or turned away)"
)
OSTRZE = "a straight flat sword-shaped cyan energy blade with a faceted pointed tip and a chunky dark mechanical hilt"
MIRA = "Mira (mechanic: short dark hair, green-lit goggles on her forehead, amber leather vest over a dark shirt, brown sleeve, tool pouches)"
SZRON = "Captain Szron (fifties, cropped grey hair, tired stubbled face, dark captain's jacket with a ragged fur collar)"
BAJT = "Bajt (young skinny hacker, messy dark hair, headphones round his neck, green and violet work vest)"
WOLAN = "Doctor Wolan (older woman, short white hair, long blue-grey lab coat, tablet in hand)"
TOMASZ = "Old Tomasz (white beard, flat cap, striped old sweater, leather apron)"
TYMON = "Tymon (young man, short dark hair, tan work jacket with light sleeve stripes)"
IDA = "Ida (pale thin young woman, very short hair, grey padded jacket with a cream collar)"
SEWERYN = "Seweryn (old tuner: white receding hair, long dark navy hooded robe with a tan stripe)"
KUROGANE = "Kurogane soldiers (angular blocky red and dark maroon armour, crested helmets, rifles)"
HELIXA = "Helixa guards (smooth white armour plates over dark maroon suits, blank masks, small green gas tanks)"
ORBIS = "Orbis troopers (slim red and white armour, tall antennas)"

S, C, W, B, K = "styl", "obsada", "wrogowie", "bossowie", "kurier"
SCENES = {
    "01-neo-ryd": ([S], "Panorama of Neo-Ryd, a vertical city built on its own rooftops above a dark river delta: stacked layers of shacks, factories, elevated roads, terraces and corporate towers, and through all of them one gigantic tapering communication mast that vanishes in the clouds. Rain, tiny lit windows, elevated trains. A small courier motorbike with a cyan light rides an elevated ramp in the foreground, left."),
    "02-niecka": ([S], "Niecka, the drowned bottom of the city: narrow flooded street under enormous elevated roads, market stalls on pontoons with amber lanterns, tangled cables, pumps and pipes pouring water, people in raincoats crossing planks. Only a thin slit of sky far above."),
    "03-kamienna": ([S, C], f"The hideout of the resistance in the closed metro station Kamienna: barrel-vaulted hall with green tents, strings of amber, green and violet paper lanterns, long tables, banners with a simple lightning bolt emblem, dozens of residents. In front {TOMASZ} feeds the fire in a steel barrel on the platform."),
    "04-rampa": ([S, K], f"The night it all began: a freight ramp in heavy rain, a huge steel shipping container has just torn off its crane and hangs frozen in the air one metre above the ground, wrapped in jagged magenta lightning. Under it {KURIER} throws up one hand in reflex, courier parcel dropped at the feet. Dockers run away in silhouette. Low dramatic angle."),
    "05-maszty": ([S, W], f"A listening mast of Kurogane planted in a cramped wet alley: angular steel tripod tower with red sensors, thick cables, cones of red light sweeping the walls, two {KUROGANE} on patrol; a plastic explosive charge with a tiny amber light is already stuck to the mast leg in the foreground."),
    "06-odlewnia": ([S, B], "The Kurogane foundry: a colossal ladle pours a river of glowing amber molten steel; on a gantry in front of it stands Oskar Brandt, a massive boss in blocky red power armour with a boxy helmet, yellow visor slits and yellow-tipped shoulder launchers, seen from below, sparks flying around him."),
    "07-ladunek": ([S, C], f"A class K refrigerated container on a railway siding at night, its door just ripped open by a magenta flash; inside, among life-support tubes and frost, {IDA} opens her eyes in a glass capsule. {MIRA} stands on the locomotive step holding a lantern, stunned."),
    "08-bulwar": ([S], "The Bulwar, a trading level on stacked elevated streets: crowded night market, food stalls with steam, huge abstract holograms of fish and flowers in violet, green and blue floating between housing blocks, umbrellas, a cat on an awning."),
    "09-kwarantanna": ([S, W], f"Quarantine zone: a tall housing block wrapped in plastic sheeting and warning tape under violet floodlights; {HELIXA} with tanks spray green mist at the entrance, frightened families look out from dark windows, one child presses a hand to the glass."),
    "10-zaklad-kalibracji": ([S, W], "Helixa Calibration Plant: a cold sterile hall with two long rows of upright glass capsules, each holding a sleeping person with a faint magenta glow at the temples, cables running from every capsule into one towering machine whose core glows red. One tiny white-armoured guard walks between the rows."),
    "11-nadajnik": ([S, C, W], f"Rooftop with an old television mast in the storm: {BAJT} kneels by an improvised transmitter with a laptop, cables and green lights, shielding it from rain with his jacket, while a swarm of angular red four-rotor drones closes in from the dark sky above the city."),
    "12-sala-monitorow": ([S], "Orbis Monitor Room: a huge dark amphitheatre with a curved wall of hundreds of small screens showing blue and violet silhouettes of city people, rows of empty desks, one single lit desk with a lone operator seen from behind, headphones on, a cup of tea."),
    "13-zaciemnienie": ([S, K], f"Blackout: the whole lower city has gone dark, every window black, only a few battery-powered amber and green signs left. {KURIER} walks down the middle of a flooded street, {OSTRZE} is the only strong light and reflects in the water; silhouettes of people watch from doorways with candles."),
    "14-chor": ([S, W], f"The Choir test at the night market: a frozen crowd of civilians with umbrellas stands perfectly still in the rain, all heads tilted the same way, a thin red light at every temple; behind them a tall relay spire pulses with red rings, and {KUROGANE} march in perfect unison."),
    "15-pion": ([S, C, K], f"The climb: an open service lift platform crawls up the outside of the gigantic mast high above the clouds, lightning around. {KURIER} stands at the railing ready to fight, red drones circle; {IDA} holds the brake lever with both hands, magenta sparks between her fingers."),
    "16-szczyt-masztu": ([S, K, W], f"The summit of the mast: the core of the Choir, a gigantic red eye-like machine hung on thick cables between antenna rings above a sea of storm clouds, throwing red light; tiny {KURIER} with {OSTRZE} runs along a narrow bridge towards it."),
    "17-epilog": ([S, C], f"Epilogue in the hideout: {IDA} reaches out one hand and lights the cold steel fire barrel on the platform with a single small magenta spark, warm amber flames just rising; {MIRA}, {TYMON}, {SZRON}, {BAJT} and {WOLAN} stand around in silence, an old flat cap hangs on a nail nearby."),
    "18-neoryder": ([S, K], f"Title image: {KURIER} on a heavy angular electric courier motorbike with cyan light strips leans hard into the curve of a spiral freight ramp, spraying water, comic speed lines, the layered neon city and the giant mast behind."),
    "19-winda-towarowa": ([S], "A giant open freight lift between city levels: a steel platform as big as a street, loaded with crates, a noodle cart, workers, couriers with bikes, a dog, all lit by amber lamps, sliding down past the cross-section of the city's stacked floors."),
    "20-przepompownia": ([S, C], f"The old pumping station of Niecka: cathedral-like brick hall with gigantic green iron pumps and flywheels, water roaring below, workers on catwalks; on the wall a row of old memorial candles and lamps for those shot here nine years ago, younger {SZRON} stands in front of them with his cap in hand."),
    "21-port-hut": ([S, W], f"The cargo port of the Huty district: towering gantry cranes, canyon of stacked containers in navy, green and amber, a black freighter at the quay, {KUROGANE} with a scanner check a queue of dockers under white floodlights."),
    "22-ogrody-tarasu": ([S, W], f"The Terrace: spotless white promenade and glass domes full of giant glowing green plants, elegant residents with parasols; behind the hedge a hidden service hatch is open and two {HELIXA} push a covered stretcher inside. Beautiful and unsettling."),
    "23-ladowiska-korony": ([S, W], f"Landing pads of the Crown above the clouds: angular corporate VTOL craft landing on a cantilevered pad in wind and lightning, line of {ORBIS} standing to attention, the lit top of the mast behind, the city far below like embers."),
    "24-bloki-bulwaru": ([S], "Cross-section view of a gigantic housing block of the Bulwar: hundreds of balconies with laundry, plants, satellite dishes and lit rooms, each window a tiny story - a card game, a man fixing an arm implant, kids on a mattress, an old lady with a rifle; footbridges and cables across the abyss."),
    "25-budka-z-makaronem": ([S, K], f"A tiny noodle stall under an elevated road in the rain: big cook in a cloud of steam tosses noodles over a flame, amber lamps; on stools sit a tired factory worker, an old woman and {KURIER} from behind with a bowl, the helmet lying on the counter."),
    "26-warsztat-miry": ([S, C, K], f"Mira's workshop in a wrecked metro car: {MIRA} bends over the bench and adjusts {OSTRZE} clamped in a vice, sparks and cyan light on her goggles, walls covered with tools, blasters, drone parts, a wall photo of her younger brother."),
    "27-kacik-bajta": ([S, C], f"Bajt's corner: {BAJT} sits cross-legged in a huge armchair among a dozen mismatched old monitors with green glyphs, cables hanging like vines, soldering iron, empty cups, a ginger cat asleep on a warm server."),
    "28-poligon": ([S, K, C], f"Training range in a metro tunnel: {KURIER} in a dynamic lunge slices a wooden training dummy in armour in half with {OSTRZE}, {SZRON} watches from the side with folded arms and a stopwatch."),
    "29-patrol-dronow": ([S, W], "Patrol of angular red four-rotor drones above wet rooftops at night, hard white-red searchlight cones cut the rain; in the foreground, behind a chimney, two couriers hide pressed flat against the bricks, holding their breath."),
    "30-sciana-tarcz": ([S, W], "Kurogane shield wall advancing through a tunnel straight at the viewer: a row of heavy soldiers behind tall angular red shields with a chevron, helmets above the edges, rifles between the shields, breath steaming, amber tunnel lamps above. Low angle, oppressive."),
    "31-pojedynek": ([S, B, K], f"Duel on a wild misty mountain top with the city lights on the horizon: {KURIER} with {OSTRZE} clashes with Kane, the rebel Resonant, in a black hooded robe with red trim and a white mask with one red slit, wielding a red energy blade; burst of white sparks where the blades cross, grass bent by the shock wave."),
    "32-rezonans": ([S, K, W], f"Resonance unleashed: {KURIER} stands in an alley with an outstretched hand, a magenta shock wave with jagged ink-like lightning hurls crates, bins and three {KUROGANE} through the air; cracked asphalt, rain drops frozen in the air."),
    "33-fabryka-akordu": ([S], "Akord factory of Helixa: an endless spotless production line where white robotic arms insert small red glowing implants into trays shaped like human spines and skulls, warm white light, a wall-sized window behind which a queue of volunteers waits."),
    "34-zalany-tunel": ([S], "Flooded metro tunnel: refugees guided by a resistance scout with an amber lantern wade waist-deep past a half-sunken abandoned train with plants growing in its windows, a child carried on shoulders, violet and green reflections on black water."),
    "35-gabinet-w-koronie": ([S], "Office of director Sarnecki at the very top: vast quiet minimalist room, an ordinary middle-aged man in a grey suit stands with his back to us by a wall of glass, a cup in hand, watching the whole city below as if it were a circuit board; on the desk one single potted plant and a row of dark screens."),
    "36-zlomowisko": ([S, B], "The scrapyard of Niecka: mountains of wrecked drones, cars and armour under an elevated road; a hulking home-made mech built of dark steel scrap with amber hazard details rises from the heap, its cockpit lamps switching on, scavengers run with their carts."),
    "37-sciana-zaginionych": ([S, C], f"Wall of the missing in the hideout: a tall tiled wall covered with hundreds of small photographs, notes and paper cranes, candles on the floor; {MIRA} pins up a photo of her brother, a few silent people behind her."),
    "38-skok-po-dachach": ([S, K], f"Rooftop leap: {KURIER} caught mid-jump over a deep neon street canyon, seen from below, jacket flapping, courier bag flying, comic speed lines, puddle splash left on the edge, laundry lines and antennas, city layers rising behind."),
    "39-pralnia": ([S], "All-night laundrette on a rainy corner: a row of round washing machines glowing warm behind a big window, tired neighbours waiting on benches - a nurse, an old boxer, a kid doing homework on a dryer; one machine is quietly washing a red soldier's uniform and everybody pretends not to notice."),
    "40-nielegalna-klinika": ([S], "Back-alley implant clinic in a cellar: an old dentist chair under a surgical lamp, a woman doctor with magnifying glasses repairs the mechanical motor implant at the neck of a sitting courier, trays with tiny parts, jars, plastic curtains, a cash box and a queue on the stairs."),
    "41-kolejka-do-przychodni": ([S, W], f"Free Helixa clinic: a long queue of poor workers under umbrellas in grey rain leads to a blinding clean white glass clinic; one of {HELIXA} hands out forms at the door, a man leaving the clinic looks at his hand with a tiny red light at his temple."),
    "42-dzieci-w-zaulku": ([S], "Children play football in a flooded alley under strings of amber bulbs; the goal is painted on the shutter of a closed shop, the goalkeeper wears a dented red soldier's helmet that is far too big, water splashes, grandmother shouts from a balcony."),
    "43-tama": ([S], "The dam above Niecka: a monumental concrete wall with roaring spillways towering over tiny houses, amber work lights, a power substation on top, laundry and boats at its foot, moonlit spray; scale and threat."),
    "44-podstacja": ([S, C, W], f"Sabotage at a power substation: {MIRA} hangs on a ladder cutting a thick cable between giant ceramic insulators, amber arcs jump around, below in the wet yard the silhouettes of {ORBIS} with torches turn towards her."),
    "45-dworzec": ([S], "The old railway terminal turned into a night shelter: tents, beds and stoves under a broken glass roof, light beams through the rain, a stopped station clock, a violinist plays on a suitcase, kids sleep in a luggage trolley."),
    "46-akordowiec": ([S, W], "An Akord soldier: powerful Kurogane trooper in angular red armour floats a hand's breadth above cracked asphalt, arms spread, torn concrete blocks orbit him in rings of jagged RED lightning, visor blazing; low angle, menacing."),
    "47-rozstrojony": ([S, W], "One of the Untuned in a flickering corridor of a housing block: a hunched twitching figure in broken red armour with cables sticking out of a cracked helmet, red sparks, multiplied trembling outlines like a misprinted comic, scratched walls, doors barricaded with furniture."),
    "48-pokoj-przesluchan": ([S, C], f"Interrogation room: a steel table, one hard lamp, {TYMON} sits cuffed and stares at us defiantly, a contract with a red stamp lies before him; behind a mirror wall the silhouettes of two officers in crested helmets."),
    "49-magazyn-chlodniczy": ([S, K], f"Port cold store: endless aisle of frosted containers with royal blue light and hanging ice, breath in the air; {KURIER} wipes the frost off a small window of one container and a sleeping human face appears behind it."),
    "50-radio-iskry": ([S, C], f"Radio of the resistance: {SZRON} leans over a wall-sized hand-drawn map of the vertical city with pins and string, {BAJT} at an old amber-lit radio set lifts one hand - he has a signal; tea, cigarette smoke, night."),
    "51-pionowy-cmentarz": ([S], "The vertical cemetery: the endless wall of a tower full of small lit niches with urns, candles and photographs, a mourner in a hanging maintenance basket lights a lamp high above the misty street, violet dusk."),
    "52-burza-nad-masztem": ([S], "Storm over the mast: seen from the marshes outside the city, the whole of Neo-Ryd rises like a black crown on the horizon, a huge branching lightning bolt strikes the mast, reflected in dark water; a lone boat with an amber lantern leaves the city, left foreground."),
    "53-snajper": ([S, W], "An Orbis sniper on a gargoyle-like ledge: hooded slim figure in red armour with a spiked helmet lies behind a long rifle, thin red laser line cuts diagonally through the rain down to a crowded street far below; crows beside."),
    "54-kolej-nadziemna": ([S, K], f"Elevated railway between towers: {KURIER} runs along the roof of a speeding train in the rain, sparks from the rails, lit passengers in the windows below, a low bridge approaches, comic speed lines."),
    "55-rezonantka": ([S, C], f"{IDA} sits on the edge of a deserted metro platform hugging her knees; around her cups, coins, pebbles and drops of water float in the air wrapped in soft magenta arcs, she watches them with quiet wonder; an empty amber-lit tunnel behind."),
    "56-bar-hutnikow": ([S], "The steelworkers' bar after the night shift: smoky low room with amber lamps over a long steel counter, tired men and women in heavy aprons with helmets on the bar, an arm-wrestling match with a mechanical arm, a barmaid pouring tea from a samovar, foundry glow in the window."),
    "57-przed-switem": ([S, K], f"Just before dawn on a rooftop garden of the lower city: {KURIER} sits on the ledge from behind, blade switched off beside, a thermos, pigeons; the sky turns from violet to warm amber between the towers, neon signs going out one by one. Calm, hopeful."),
}


def prompts() -> dict:
    return {
        f"splash-{name}": {"prompt": f"{STYLE}{PALETTE}\nScene: {scene}\n{LAYOUT}", "refs": refs}
        for name, (refs, scene) in SCENES.items()
    }


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    json.dump(prompts(), sys.stdout, ensure_ascii=False, indent=1)
