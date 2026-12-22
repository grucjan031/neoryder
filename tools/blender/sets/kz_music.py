"""Gitara Jarka z wieczornego koncertu. Gryf w +X, struny w +Z, otwór w (0, 0.2, 0). Metry glTF, Y w górę.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_music.py
"""
import sys
from math import cos, sin, pi, tau
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import kz_hall as H
from hideout_tech import (
    REPO, box, rod, disc, wire, loft, strip,
    STEEL, DARK, INK, AMBER, RUST, CREAM, BRASS, PAPER, WOOD, TILE, FABRIC, VIOLET,
)

H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/kz_music"
CY = .2
fret = lambda i: .553-.703*(1-2**(-i/12))


# Pół szerokości pudła wzdłuż gryfu: szeroki dół z lewej, talia, węższa góra.
WIDTH = ((-.285,0),(-.277,.06),(-.255,.11),(-.215,.158),(-.16,.186),(-.105,.183),(-.05,.155),(0,.13),(.04,.125),(.085,.136),(.13,.133),(.162,.105),(.18,.062),(.186,0))


def outline():
    return list(WIDTH)+[(x,-w) for x,w in WIDTH[-2:0:-1]]


@H.model((-.2,.25,1),4500)
def acoustic(r):
    body = outline()
    ring = lambda k,z: [(-.05+(x+.05)*k,CY+y*k,z) for x,y in body]
    loft(r,"side",[ring(.97,-.055),ring(1,-.048),ring(1,.036)],RUST)
    loft(r,"binding",[ring(1.015,.034),ring(1.015,.044)],CREAM)
    loft(r,"top",[ring(.985,.04),ring(.98,.05)],WOOD)
    wire(r,[(*p[:2],-.048) for p in (*ring(1.008,0),ring(1.008,0)[0])],.005,CREAM,4)
    # Rozeta, otwór, mostek i osłona wycięta z biletu.
    for radius,m,z in ((.062,TILE,.052),(.054,CREAM,.0535),(.046,INK,.055)): disc(r,0,CY,z,radius,.004,m,20)
    box(r,"bridge",-.155,CY,.057,.032,.13,.014,DARK,.004)
    box(r,"saddle",-.15,CY,.066,.006,.085,.006,CREAM)
    box(r,"ticket",-.045,CY-.092,.053,.13,.062,.004,PAPER,.004)
    strip(r,-.085,CY-.092,.056,0,.05,.006,TILE,.002)
    for i in range(3): strip(r,-.03,CY-.108+i*.016,.056,.06,0,.005,INK,.002)
    # Gryf z progami, główka i klucze; jeden klucz to nakrętka.
    box(r,"neck",.34,CY,.034,.42,.054,.03,WOOD,.006)
    box(r,"board",.305,CY,.055,.49,.058,.012,INK,.002)
    for i in range(13): box(r,"fret",fret(i+1),CY,.063,.004,.056,.004,STEEL)
    for i in (3,5,7): disc(r,(fret(i)+fret(i+1))/2,CY,.0625,.006,.003,CREAM,8)
    box(r,"nut",.553,CY,.062,.008,.058,.01,CREAM)
    loft(r,"head",[[(.555,CY-.03,z),(.72,CY-.042,z-.02),(.735,CY,z-.022),(.72,CY+.042,z-.02),(.555,CY+.03,z)] for z in (.03,.048)],WOOD)
    for i in range(6):
        s, x = (-1,1)[i%2], .59+.045*(i//2)
        y = (i-2.5)*.0085
        rod(r,"post",(x,CY+s*.02,.04),(x,CY+s*.02,.064),.005,STEEL,6)
        rod(r,"peg",(x,CY+s*.03,.03),(x,CY+s*.058,.03),.005,STEEL,5)
        disc(r,x,CY+s*.066,.03,.011 if i!=3 else .015,.01,BRASS if i!=3 else RUST,8 if i!=3 else 6)
        wire(r,[(-.15,CY+y,.072),(.553,CY+y*.95,.07),(x,CY+s*.018,.062)],.0016,PAPER if i>2 else BRASS,4)
    # Pasek z taśmy hamulcowej i naklejka.
    wire(r,[(-.284,CY,.0),(-.31,CY-.09,-.02),(-.2,CY-.185,-.075),(-.02,CY-.17,-.09),(.1,CY-.1,-.07),(.12,CY-.045,-.04)],.009,FABRIC,5)
    disc(r,-.2,CY+.075,.0525,.022,.003,AMBER,5)


if __name__=="__main__":
    H.main()
