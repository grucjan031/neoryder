"""Składa run28-, run29- i run30-prompts.json z krótkich opisów (wspólny styl per kategoria).

python tools/textures/mapyDPrompts.py
"""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
BAN = "STRICTLY NO red, crimson, cyan, turquoise, teal, pink or magenta anywhere."
SURFACE = ("ONLY a plain square seamless material swatch, 1024x1024, filling the entire image: {}. "
           "Flat orthographic front-on view, uniform scale, even illumination, tileable on all four edges, stylized hand-painted "
           "game texture with crisp shapes. NO lettering, NO words, NO logo, NO centerpiece, NO perspective, NO vignette. ")
POSTER = ("Stylized painted Neon Noir game art, orthographic front-on, filling the whole {}x{} canvas edge to edge, no mockup, no wall behind, no watermark: {}. "
          "Any text must be crisp, large and exactly as quoted with all Polish diacritics; no other text. ")
SIGN = ("Glowing neon tube sign on a PURE BLACK background, front-on, centered, generous black margin, canvas {}x{}: {}. "
        "Crisp legible lettering exactly as quoted with Polish diacritics, no other text, no wall, no wires, no reflections. ")
SCREEN = ("Flat glowing screen graphic on a PURE BLACK background, front-on, canvas {}x{}: {}. "
          "Crisp vector shapes, text exactly as quoted with Polish diacritics, no other text, no monitor frame. ")
SETS = {
    "run28": [
        ("run28_carpet", "surfaces", 1024, 1024, "Dywan kasyna: łuski i żetony", "luxurious casino carpet, deep blue-violet ground, repeating art-deco fish-scale fans outlined in muted gold with small emerald diamonds and gold casino chips at the crossings, woven wool texture, slightly worn"),
        ("run28_wall", "surfaces", 1024, 1024, "Okładzina: szmaragdowa laka z falami", "dark emerald-green lacquer wall panelling with thin gold-leaf line drawings of stylized river waves and rising bubbles, art-deco rhythm, sparse and elegant, subtle lacquer gloss"),
        ("run28_ceiling", "surfaces", 1024, 1024, "Kasetony z kolorami kart", "pressed-tin casino ceiling tiles, 4x4 grid of square tiles, dark aubergine-navy paint with worn gold relief of spade, club, heart and diamond shapes, one suit per tile, thin beaded borders"),
        ("run28_deck", "surfaces", 1024, 1024, "Mokry pokład tekowy", "wet dark teak ship deck, long parallel narrow planks running vertically with black rubber caulking lines, brass plugs, darker damp stains, desaturated warm brown and grey"),
        ("run28_hull", "surfaces", 1024, 1024, "Malowane, nitowane blachy kadłuba", "old river-ship steel hull plating, large riveted plates painted cream-white, thin navy seams, grey-ochre rust weeping under rivets, chipped paint"),
        ("run28_carp_mural", "posters", 1536, 1024, "Kurtyna sceny: złoty karp", "theatre backdrop painting: a gigantic golden carp leaping over the black river in front of a night city skyline with amber and violet windows, gold-leaf scales, swirling stylized navy waves, spotlight rays, art-deco lacquer look, no text"),
        ("run28_card_cloth", "posters", 1536, 1024, "Sukno stołu karcianego", "top-down card table cloth filling the canvas, deep violet-navy felt with cream printed arcs, seven card boxes along a wide arc, a golden carp emblem in the centre, text in an arc exactly 'KARP BIERZE WSZYSTKO', felt texture"),
        ("run28_deed", "posters", 768, 1024, "Akt własności statku", "framed-looking antique ship ownership certificate on cream paper with gold guilloche border, engraving of a carp wearing a captain's hat, title exactly 'AKT WŁASNOŚCI', below it exactly 'Statek: ZŁOTY KARP' and exactly 'Właściciel: karp (lat 41)', amber wax seal with a fin print"),
        ("run28_rules", "posters", 768, 1024, "Regulamin kasyna", "enamel notice board, dark green with gold border, title exactly 'ZASADY DOMU', then four numbered lines exactly '1. Dom wygrywa.' '2. Dom widzi.' '3. Dom pamięta.' '4. Karpia nie karmić.', small carp ornament"),
        ("run28_show", "posters", 768, 1024, "Afisz występu", "art-deco cabaret poster: a singer in a long gold sequin gown seen from behind facing a river of city lights, giant carp silhouette moon, title exactly 'LOLA SUM', subtitle exactly 'CO NOC, DOPÓKI PŁYNIEMY', violet, amber, warm white"),
        ("run28_debtors", "posters", 1024, 768, "Tablica dłużników", "cork board in a counting room with rows of small mugshot polaroids, amber strings, paper tags with sums; a strip of paper on top with exactly 'DŁUŻNICY — KURS O ŚWICIE'; one photo replaced by a drawing of a rubber duck"),
        ("run28_reels", "screens", 1024, 512, "Bębny automatów", "slot machine reels display, three reel windows showing golden carp, golden carp, and a green clover, amber frame lights, text above exactly 'PRAWIE!'"),
        ("run28_sign_karp", "signs", 1536, 768, "Szyld statku", "large art-deco casino sign, script lettering exactly 'ZŁOTY KARP' in amber neon under a leaping carp outlined in amber with violet fins and blue wave lines"),
        ("run28_sign_kasa", "signs", 1024, 512, "Szyld kasy żetonów", "lettering exactly 'KASA' in warm white neon between two stacks of amber casino chips, thin green frame"),
    ],
    "run29": [
        ("run29_ground", "surfaces", 1024, 1024, "Asfalt lunaparku", "cracked wet amusement-park asphalt, dark blue-grey, faded painted ochre and dusty-violet stars and swirls worn by feet, tiny confetti scraps, damp darker patches, weeds in cracks"),
        ("run29_stripes", "surfaces", 1024, 1024, "Płótno w pasy", "weathered circus tent canvas with wide vertical stripes alternating dirty cream and deep violet, stitched seams, water stains, mildew at places, fabric weave"),
        ("run29_boards", "surfaces", 1024, 1024, "Malowane deski budek", "old fairground booth boards, vertical wooden planks with thick chipped bottle-green paint, traces of older ochre paint, a thin faded cream line pattern, nail heads"),
        ("run29_rounding", "surfaces", 1024, 1024, "Panele karuzeli", "ornate vintage carousel rounding panels in a 2x2 repeat, deep navy lacquer with carved gold scrolls, small round mirrors and painted golden comets, aged and slightly chipped"),
        ("run29_spook", "surfaces", 1024, 1024, "Sklejka tunelu strachu", "black-violet painted plywood wall of a ghost train, glowing-green and ochre hand-painted stars, bats and bare crooked trees in a loose repeat, brush strokes, scuffs, plywood joints"),
        ("run29_track", "surfaces", 1024, 1024, "Blacha toru samochodzików", "dodgem floor of large square steel plates, dark graphite, bolted joints, black rubber skid arcs, faded ochre checker paint remains, polished worn trails"),
        ("run29_poster_park", "posters", 768, 1024, "Afisz lunaparku", "vintage faded amusement park poster peeling at corners: a comet racing around a ferris wheel over a night city, title exactly 'LUNAPARK KOMETA', subtitle exactly 'OSTATNI SEZON', violet, amber, cream, green"),
        ("run29_mural", "posters", 1536, 1024, "Mural: kometa nad młynem", "large weathered painted fairground mural: a smiling golden comet with a long flowing violet and amber tail flying over a ferris wheel, carousel horses with green manes galloping on clouds, cracked paint, navy night sky, no text"),
        ("run29_fortune", "posters", 768, 1024, "Szyld wróżki", "fairground fortune-teller booth sign: painted open palm with an amber eye, moon phases, violet drapery, title exactly 'WRÓŻKA ZENOBIA', bottom line exactly 'WIEM, ŻE TU JESTEŚ'"),
        ("run29_targets", "posters", 1536, 1024, "Tło strzelnicy", "shooting gallery painted backdrop: navy sky, rolling green hills, rows of numbered cream and ochre round bullseye targets, tin ducks on a wave line, bullet dents, no text except numbers"),
        ("run29_map", "posters", 1024, 768, "Plan lunaparku", "illustrated isometric cartoon amusement park map on aged cream paper: ferris wheel, carousel, dodgems hall, ghost tunnel with giant mask, coaster loop, food stalls; title exactly 'PLAN LUNAPARKU KOMETA'; a green handwritten scribble exactly 'nie wsiadaj do nr 13'"),
        ("run29_notice", "posters", 768, 1024, "Nakaz zamknięcia", "official closure notice on wrinkled cream paper stapled, stamp in violet ink, title exactly 'OBIEKT ZAMKNIĘTY', below exactly 'Teren przejmuje Kurogane Arms', handwritten green note exactly 'karuzela nie wie o tym'"),
        ("run29_sign_kometa", "signs", 1536, 768, "Szyld bramy", "huge fairground gate sign, chunky marquee letters exactly 'KOMETA' in amber bulbs, a violet comet with a long blue tail sweeping behind the letters"),
        ("run29_sign_strzelnica", "signs", 1024, 512, "Szyld strzelnicy", "lettering exactly 'STRZELNICA' in green neon with an amber bullseye target and a duck outline"),
        ("run29_sign_autodrom", "signs", 1024, 512, "Szyld autodromu", "lettering exactly 'AUTODROM' in blue neon with an amber bumper car outline and lightning bolts"),
        ("run29_sign_strach", "signs", 1024, 512, "Szyld tunelu strachu", "dripping spooky lettering exactly 'TUNEL STRACHU' in violet neon with a small green ghost"),
        ("run29_sign_wata", "signs", 1024, 512, "Szyld waty cukrowej", "lettering exactly 'WATA CUKROWA' in warm white neon with a violet candy floss cloud on an amber stick"),
    ],
    "run30": [
        ("run30_tile", "surfaces", 1024, 1024, "Kafle szmaragdowe", "glazed handmade bathhouse wall tiles, small rectangular bricks in running bond, deep bottle-green with varied glaze tones, cream grout, a few hairline cracks and chipped corners, soft gloss"),
        ("run30_tile_warm", "surfaces", 1024, 1024, "Kafle miodowe", "glazed handmade hammam wall tiles, eight-point star and cross pattern in honey ochre, cream and a little dark brown, uneven glaze, fine dark grout"),
        ("run30_mosaic", "surfaces", 1024, 1024, "Mozaika posadzki", "roman bathhouse floor mosaic of tiny square tesserae, cream ground with a repeating dark-green wave scroll and small ochre fish-scale rosettes, some tesserae missing, damp"),
        ("run30_pool", "surfaces", 1024, 1024, "Mozaika niecki", "swimming pool basin mosaic of tiny square glass tiles, mixed royal blue and navy tones with scattered gold tiles, white grout, faint limescale"),
        ("run30_vault", "surfaces", 1024, 1024, "Sklepienie", "painted plaster bathhouse vault, dark indigo with gold stars in a regular grid, thin cream ribs dividing it into square coffers, damp stains and flaking plaster at the edges"),
        ("run30_hero", "posters", 1536, 1024, "Mozaika główna: Para", "monumental socialist-modernist wall mosaic of small tesserae: a giant calm woman's face in profile exhaling steam that turns into swirling white herons, sun of gold tiles on the left, blue moon on the right, waves at the bottom, bottle green, ochre, cream, royal blue, no text"),
        ("run30_hot", "posters", 1024, 1024, "Mozaika Ciepło", "round wall mosaic medallion filling a square canvas, golden sun face with closed eyes, ochre and cream tesserae, corners filled with dark green tesserae, word at the bottom exactly 'CIEPŁO'"),
        ("run30_cold", "posters", 1024, 1024, "Mozaika Zimno", "round wall mosaic medallion filling a square canvas, royal blue crescent moon face with closed eyes and snow crystals, navy and cream tesserae, corners filled with dark green tesserae, word at the bottom exactly 'ZIMNO'"),
        ("run30_rules", "posters", 768, 1024, "Regulamin łaźni", "white enamel bathhouse notice with bottle-green lettering and chipped edges, title exactly 'ŁAŹNIA PARA — REGULAMIN', lines exactly '1. Broń do skrytki.' '2. Urazy do skrytki.' '3. Klapki obowiązkowe.' '4. Nie skakać na bombę.'"),
        ("run30_truce", "posters", 1024, 768, "Rozejm", "old parchment treaty in the owner's office, many different gang seals in amber, green and violet wax, title exactly 'ROZEJM PARY', line exactly 'W wodzie wszyscy jesteśmy goli', one corner torn off"),
        ("run30_price", "posters", 768, 1024, "Cennik", "wooden price board with cream painted lettering, title exactly 'CENNIK', lines exactly 'KĄPIEL 12' 'SAUNA 15' 'MASAŻ 30' 'MILCZENIE 100', small towel ornament"),
        ("run30_laundry", "posters", 768, 1024, "Kartka z pralni", "yellowed handwritten note taped to a wall, exactly 'Kto oddał togę z dziurą po kuli — odbiór w piątek. Dziury nie zaszywamy.', small drawing of a towel on a line"),
        ("run30_sign_para", "signs", 1536, 768, "Szyld łaźni", "elegant 1960s lettering exactly 'PARA' in warm white neon with three rising steam wave lines in amber above and a blue water line below"),
        ("run30_sign_sauna", "signs", 1024, 512, "Szyld saun", "lettering exactly 'SAUNY' in amber neon with a small flame-shaped steam swirl"),
        ("run30_sign_szatnia", "signs", 1024, 512, "Szyld szatni", "lettering exactly 'SZATNIA' in green neon with a coat hanger outline in warm white"),
        ("run30_sign_kotlownia", "signs", 1024, 512, "Szyld kotłowni", "lettering exactly 'KOTŁOWNIA' in amber neon with a valve wheel outline"),
    ],
}


def prompt(category, w, h, text):
    if category == "surfaces":
        return SURFACE.format(text) + BAN
    base = {"posters": POSTER, "signs": SIGN, "screens": SCREEN}[category]
    return base.format(w, h, text) + "Palette: deep navy, blue-leaning violet, bottle green, amber, gold, cream. " + BAN


for name, rows in SETS.items():
    textures = [{"id": i, "category": c, "width": w, "height": h, "description": d, "subject": s[:160], "prompt": prompt(c, w, h, s)}
                for i, c, w, h, d, s in rows]
    out = {"set": name, "tool": "built-in imagegen (Codex), sequential single-image calls", "textures": textures}
    (HERE / f"{name}-prompts.json").write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(name, len(textures))
