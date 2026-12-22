"""Zamieszkany skład i wyposażenie Kamiennej. Metry glTF, Y w górę, przód +Z.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/sets/kz_station.py -- [--only kz_wagon]
"""
import sys
from math import cos, sin, pi, tau
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import kz_hall as H
from metro_kamienna import form, chunk
from hideout_tech import (
    REPO, box, slab, panel, prism, rod, beam, drum, disc, wire, strip, bolts, gauge,
    pull, loft, blanket, spark, SIDES, STEEL, DARK, ALLOY, INK, WHITE, AMBER, BLUE,
    VIOLET, GREEN, RUBBER, RUST, CREAM, BRASS, NAVY, PAPER, WOOD, TILE, FABRIC,
)

H.MODELS.clear()
H.PREVIEWS = REPO/"artifacts/models/kz_station"
model = H.model


def pot(r,x,y,z):
    drum(r,"pot",x,z,y,y+.132,.069,WOOD,10,.097)
    drum(r,"rim",x,z,y+.122,y+.159,.101,BRASS,10)
    drum(r,"soil",x,z,y+.155,y+.165,.09,RUST,10)
    for i in range(5):
        a = i*tau/5
        h = .32+.064*sin(i*7)
        rod(r,"leaf",(x,y+.16,z),(x+.136*cos(a),y+h,z+.078*sin(a)),.026,TILE if i%2 else FABRIC,5,.005)


def curtain(r,x,y,z,w,h,s=1,span=.462):
    for k in SIDES:
        rings = []
        for i in range(10):
            t = i/9
            u = x+k*w*(.49-span*t)
            v = z+s*(.018 if i%2 else 0)
            edge = [(u,y+h/2,v),(u+k*w*t*span*.5,y-h*.16,v+s*.016),
                    (u+k*w*t*span*.14,y-h*.49+.024*sin(i*4),v+s*.04)]
            rings.append(edge+[(a,b,c-s*.024) for a,b,c in reversed(edge)])
        loft(r,"pleats",rings,CREAM if k<0 else PAPER)
        box(r,"tie",x+k*w*(.49-span*.25),y-h*.16,z+s*.023,w*(span*.5+.022),.046,.046,BRASS)


def broken(r,x,y,z,s=1):
    for path in (((-.45,.26),(-.21,.19),(-.16,.06),(.02,0),(.07,-.19),(.31,-.42)),
                 ((.02,0),(.17,.18),(.24,.17),(.35,.39)),((-.16,.06),(-.38,-.16))):
        wire(r,[(x+u,y+v,z) for u,v in path],.011,STEEL,5)
    for u,v in ((-.27,.11),(.14,-.17),(.23,.084)):
        strip(r,x+u,y+v,z+s*.009,-.092,.162,.061,CREAM,.017)


def window(r,x,s,kind):
    for w,h,z,m in ((1.69,1.116,1.226,STEEL),(1.605,1.045,1.248,INK),
                    (1.51,.954,1.271,AMBER if kind=="lamp" else NAVY)):
        if kind=="garden":
            if m==STEEL:
                for k in SIDES:
                    box(r,"jamb",x+.808*k,2.533,1.229*s,.074,1.116,.068,m)
                box(r,"lintel",x,3.045,1.224*s,1.576,.08,.063,m)
            elif m==NAVY:
                box(r,"glass",x,2.543,1.213*s,1.554,.97,.014,m)
        else:
            panel(r,"port",x,2.533,z*s,w,h,.032,.106,m)
    if kind=="lamp":
        box(r,"cord",x-.21,2.89,1.292*s,.023,.255,.023,INK)
        prism(r,"shade",[(x+u,2.77+v) for u,v in
              ((-.48,-.17),(-.31,0),(-.12,0),(.037,-.17))],"z",*sorted((s*1.28,s*1.31)),INK)
        box(r,"mullion",x+.396,2.53,s*1.304,.063,1.01,.05,DARK)
    elif kind=="curtain":
        curtain(r,x,2.53,1.303*s,1.49,.95,s)
    elif kind=="patch":
        panel(r,"sheet",x,2.51,s*1.302,1.632,1.008,.046,.044,ALLOY)
        for j in range(8):
            box(r,"crease",x-.69+j*.195,2.505,s*1.332,.051,.931,.035,STEEL)
        strip(r,x-.78,2.14,s*1.358,1.56,.702,.103,RUST,.034)
        for k in SIDES:
            disc(r,x+k*.675,2.49+k*.303,s*1.37,.036,s*.026,BRASS,6)
    elif kind=="garden":
        box(r,"sill",x,2.053,s*1.309,1.78,.082,.182,WOOD)
        for u in (-.51,-.175,.28):
            pot(r,x+u,2.094,1.312*s)
        box(r,"sash",x,2.739,s*1.228,1.55,.046,.04,STEEL)
    else:
        broken(r,x,2.53,1.291*s,s)


@model((.31,.2,1),9000)
def wagon(r):
    # Barki dachu opadają poza pasem do chodzenia. Komin przechodzi przez skrajną blachę.
    roof = [(-1.32,3.192),(1.32,3.192),(1.32,3.31),(1.156,3.414),(.925,3.6),
            (-.925,3.6),(-1.156,3.414),(-1.32,3.31)]
    prism(r,"roof",roof,"x",-6.73,6.73,NAVY)
    box(r,"body",0,2.19,0,12.888,2.051,2.43,TILE)
    box(r,"skirt",0,1.372,0,12.93,1.047,2.484,NAVY)
    box(r,"underframe",0,.742,0,12.769,.314,1.84,INK)
    for i,m in enumerate((ALLOY,DARK,NAVY)):
        box(r,"battery",(i-1)*1.83,.5,0,1.766,.39,1.71,m,.041)
    for k in SIDES:
        # Wózki i sprzęgi.
        box(r,"bogie",4.56*k,.47,0,2.46,.36,1.729,DARK)
        for x in (4.56*k-.767,4.56*k+.767):
            rod(r,"axle",(x,.34,-1.02),(x,.34,1.02),.113,ALLOY,8)
            for s in SIDES:
                disc(r,x,.34,.794*s,.34,.197*s,STEEL,16)
                disc(r,x,.34,.98*s,.271,.05*s,INK,12)
                disc(r,x,.34,1.019*s,.132,.093*s,BRASS,8)
        box(r,"shank",6.492*k,.708,0,.445,.182,.256,STEEL)
        box(r,"knuckle",6.665*k,.72,.041,.17,.26,.471,ALLOY,.03)
        for s in SIDES:
            panel(r,"link",4.56*k,.465,s*1.069,2.246,.191,.079,.065,ALLOY)
            for j in range(3):
                box(r,"spring",4.56*k,.548+.081*j,s*.975,.59,.056,.235,STEEL)
    box(r,"gangway",6.566,2.177,0,.273,2.27,1.79,INK)
    for j in range(4):
        box(r,"fold",6.488+.077*j,2.161,0,.048,2.395,1.949,RUBBER,.019)
    box(r,"passage",6.712,2.164,0,.044,2.233,1.695,ALLOY)
    box(r,"seal",6.738,2.172,0,.024,2.07,1.482,INK)
    box(r,"end",-6.444,2.17,0,.079,2.112,1.535,ALLOY)
    box(r,"end_glass",-6.489,2.516,0,.033,.848,1.251,INK)
    for s,kinds in ((1,("curtain","patch","garden","lamp","crack")),
                    (-1,("lamp","crack","patch","curtain","garden"))):
        for y,h,z,w,m in ((.965,.167,1.293,.163,RUBBER),(1.065,.053,1.298,.127,STEEL),
                          (1.923,.117,1.245,.108,BRASS),(3.17,.102,1.248,.101,ALLOY),
                          (3.263,.043,1.326,.054,CREAM)):
            box(r,"belt",0,y,z*s,12.9 if m==STEEL else 12.92,h,w,m)
        for i,x in enumerate((-5.38,-3.244,-1.129,3.184,5.313)):
            window(r,x,s,kinds[i])
            for j in range(3):
                box(r,"rib",x,1.285+j*.21,1.25*s,1.818,.083,.045,TILE)
            for j in range(4):
                disc(r,x-.96,1.253+j*.603,1.204*s if j>1 else 1.23*s,.024,.044*s,STEEL,6)
            for j in range(3):
                disc(r,x-.724+j*.727,3.167,s*1.293,.021,s*.023,STEEL,6)
        for x,y,m in ((-4.77,1.471,ALLOY),(.035,1.484,RUST),(4.238,1.312,TILE)):
            panel(r,"repair",x,y,1.28*s,.536,.331,.033,.042,m)
            for k in SIDES:
                disc(r,x+.202*k,y+.097*k,s*1.29,.024,s*.022,STEEL,6)
        for x in (-5.85,-1.728,2.77,5.145):
            for j in range(3):
                strip(r,x+j*.083,1.896,s*1.302,.131-j*.031,.055,.018,RUST)
        # Prawe skrzydło odsunięte w prowadnicy, za szczeliną ciemny przedsionek.
        panel(r,"reveal",1.002,2.139,s*1.294,1.994,2.141,.053,.08,INK)
        for x,m in ((.581,TILE),(1.731,NAVY)):
            panel(r,"door",x,2.14,s*1.327,.864,2.048,.036,.047,m)
            panel(r,"seal",x,2.525,s*1.35,.711,.919,.024,.085,STEEL)
            panel(r,"pane",x,2.525,s*1.365,.638,.847,.021,.071,INK)
            for j in range(4):
                box(r,"vent",x,1.256+j*.079,s*1.35,.559,.034,.023,DARK)
            box(r,"grip",x+(.32 if x<1 else -.32),1.807,s*1.369,.048,.31,.071,BRASS)
        box(r,"step",1.085,.821,1.249*s,2.144,.082,.297,STEEL)
        box(r,"socket",-5.99,3.021,1.303*s,.228,.296,.183,DARK)
        for x in (-2.798,-.22):
            box(r,"clip",x,3.183,s*1.308,.094,.11,.088,BRASS)
        wire(r,[(-5.99,3.08,1.353*s),(-5.31,2.84,1.371*s),(-4.51,2.784,1.364*s),
                (-3.82,2.88,1.361*s),(-2.798,3.209,1.306*s),(-1.994,3.04,1.363*s),
                (-1.107,3.007,1.37*s),(-.22,3.191,1.276*s)],.024,RUBBER,6)
    drum(r,"flue",-4.238,1.267,3.248,3.544,.086,STEEL)
    drum(r,"flashing",-4.238,1.267,3.285,3.399,.13,RUST)
    drum(r,"cowl",-4.238,1.267,3.529,3.599,.131,DARK,10,.058)


@model((.68,.22,1),5000)
def wagon_cab(r):
    # Ten sam przekrój dachu, zwężony nad pochyloną szybą czołową.
    loft(r,"hood",[[(x*a,y,z) for x,y in
         ((-1.32,3.192),(1.32,3.192),(1.32,3.31),(1.156,3.414),(.925,3.6),
          (-.925,3.6),(-1.156,3.414),(-1.32,3.31))] for z,a in ((-.99,1),(.12,1),(.494,.91))],NAVY)
    slab(r,"chassis",0,.575,-.219,2.453,.411,1.5,.165,DARK)
    slab(r,"nose",0,.886,-.166,2.575,1.103,1.632,.234,NAVY)
    slab(r,"waist",0,1.847,-.14,2.647,.122,1.683,.268,BRASS)
    slab(r,"shell",0,1.953,-.287,2.46,1.272,1.4,.15,TILE)
    slab(r,"gutter",0,3.157,-.212,2.558,.101,1.547,.174,ALLOY)
    panel(r,"windscreen",0,2.501,.446,2.202,1.095,.132,.126,INK)
    for s in SIDES:
        panel(r,"glass",s*.527,2.513,.518,.97,.959,.039,.096,NAVY)
        for i in range(2):
            strip(r,.54*s-.3+i*.126,2.582,.541,.249,.311,.048 if i else .093,ALLOY)
        disc(r,.812*s,2.06,.508,.059,.093,STEEL)
        strip(r,.81*s,2.06,.598,-.498*s,.467,.037,RUBBER,.035)
        strip(r,.637*s,2.291,.62,-.525*s,.37,.056,INK,.044)
        disc(r,.407*s,2.437,.587,.041,.067,STEEL,8)
        # Zagłębione boczne okna i odboje.
        for x,w,h,d,m in ((1.235,.06,1.014,.953,INK),(1.268,.038,.904,.845,ALLOY)):
            box(r,"side_window",x*s,2.53,-.351,w,h,d,m,.016)
        box(r,"divider",1.294*s,2.53,-.593,.032,.923,.049,STEEL)
        box(r,"bumper",s*.82,.887,.625,.722,.262,.315,RUBBER,.043)
        for j in range(3):
            box(r,"tooth",s*.82,.803+j*.079,.79,.611,.035,.075,ALLOY)
        for y in (.296,.526):
            box(r,"step",s*1.257,y,-.312,.274,.063,.844,STEEL)
            for i in range(4):
                box(r,"grip",s*1.309,y+.033,-.61+i*.199,.128,.015,.045,DARK)
        for z in (-.679,.052):
            box(r,"hanger",1.168*s,.486,z,.07,.45,.062,ALLOY)
            wire(r,[(s*1.246,1.039,z),(s*1.358,1.121,z),(s*1.358,1.726,z),
                    (s*1.251,1.803,z)],.028,STEEL,7)
        for j in range(3):
            box(r,"rib",1.293*s,1.252+.191*j,-.32,.031,.067,.623,TILE)
        for z in (-.834,.133):
            for j in range(6):
                rod(r,"rivet",(1.207*s,2.079+j*.166,z),(1.264*s,2.079+j*.166,z),.017,STEEL)
        x = .781*s
        disc(r,x,1.456,.609,.254,.118,ALLOY,16)
        disc(r,x,1.456,.714,.202,.044,INK,16)
        if s<0:
            disc(r,x,1.456,.743,.144,.029,AMBER,16)
            for j in range(3):
                box(r,"guard",x,1.376+j*.08,.781,.375,.022,.054,STEEL)
        else:
            for a,b in ((.11,1.33),(1.97,2.51),(3.63,4.92)):
                prism(r,"shard",[(x+.177*cos(t),1.456+.177*sin(t)) for t in (a,(a+b)/2,b)]
                      +[(x+.068*cos(b),1.456+.046*sin(b))],"z",.748,.783,STEEL)
            wire(r,[(x,1.45,.753),(x+.052,1.381,.804),(x+.013,1.256,.837),
                    (x+.095,1.197,.8)],.012,BRASS)
    panel(r,"route",0,3.182,.537,1.53,.327,.16,.069,INK)
    for i,w in enumerate((.157,.075,.19,.139,.108,.188)):
        box(r,"segment",-.587+.228*i,3.18,.622,w,.092 if i%2 else .063,.022,AMBER)
    for s in SIDES:
        box(r,"skid",s*.824,.322,-.312,.221,.576,.824,INK,.044)
        box(r,"shoe",s*.824,.057,-.312,.302,.114,.909,ALLOY,.026)
        for j in range(3):
            box(r,"rib",s*.824,.207+j*.116,.113,.189,.044,.061,STEEL)
        for j in range(4):
            strip(r,s*(.528+j*.087),1.868,.704,.077*s,.037,.017,RUST,.013)
        for j in range(3):
            disc(r,s*1.001,1.139+j*.285,.642,.026,.046,STEEL,6)
    panel(r,"hatch",0,1.428,.661,.786,.605,.083,.047,TILE)
    for j in range(6):
        box(r,"slat",0,1.263+j*.064,.714,.58,.028,.042,ALLOY)
    bolts(r,0,1.427,.699,.326,.241,.022)
    box(r,"drawbar",0,.652,.631,.266,.211,.575,STEEL)
    box(r,"coupler",.042,.668,.876,.47,.304,.227,ALLOY,.035)
    box(r,"socket",.058,.675,.985,.217,.132,.01,INK)
    for s in SIDES:
        wire(r,[(s*.86,.704,.502),(s*.82,.291,.668),(s*.695,.115,.652),
                (s*.493,.047,.55),(s*.343,.147,.45),(s*.281,.61,.379)],.047,RUBBER,7)
    # Otwarta skrzynka pod lewym oknem, klucze w gniazdach.
    box(r,"toolbox",-1.302,1.431,-.322,.075,.476,.62,INK)
    for i,m in enumerate((STEEL,BRASS,ALLOY,STEEL)):
        z = -.51+i*.124
        box(r,"handle",-1.345,1.409,z,.042,.32,.052,m)
        rod(r,"head",(-1.33,1.55,z),(-1.38,1.55,z),.055,m,6)
    box(r,"rack",-1.369,1.351,-.325,.042,.072,.571,TILE)
    for z in (-.904,.178):
        rod(r,"peg",(1.199,3.046,z),(1.383,3.046,z),.03,BRASS)
    wire(r,[(1.36,3.046,-.904),(1.36,2.956,-.35),(1.36,3.046,.178)],.012,RUBBER)
    for i,(z,h,m) in enumerate(((-.729,.437,FABRIC),(-.39,.695,CREAM),(-.069,.341,BRASS))):
        y = 2.956+abs(z+.35)*.165
        w = .123 if i==1 else .093
        prism(r,"laundry",[(z-w,y),(z+w,y),(z+w*.77,y-h),(z-w*1.07,y-h+.029)],
              "x",1.343,1.372,m)
        for k in SIDES:
            box(r,"clip",1.372,y,z+k*w*.66,.049,.097,.026,WOOD)
        box(r,"hem",1.373,y-h+.068,z,.02,.025,w*1.73,NAVY)


def shoes(r,x,y,z,m):
    for k in SIDES:
        u = x+k*.078
        slab(r,"sole",u,y,z,.135,.029,.274,.035,INK)
        form(r,"boot",u,z,[(y+.023,.068,.134,0),(y+.076,.066,.136,.003),
             (y+.11,.059,.091,-.029),(y+.177,.058,.067,-.062)],m)
        drum(r,"opening",u,z-.062,y+.173,y+.182,.044,INK,8)
        for j in range(2):
            box(r,"lace",u,y+.098+.027*j,z+.052-.044*j,.08,.016,.044,CREAM)


def stall(r,cloth):
    trim = BRASS if cloth else TILE
    for s in SIDES:
        x = 1.662*s
        for z,h in ((-.86,2.591),(.916,2.254)):
            box(r,"post",x,h/2+.011,z,.068,h-.022,.071,ALLOY)
            box(r,"foot",x,.049,z,.155,.098,.157,RUBBER)
            box(r,"sleeve",x,h-.41,z,.082,.107,.089,trim)
        beam(r,"rafter",(x,2.587,-.978),(x,2.237,.95),.069,.063,WOOD)
        beam(r,"brace",(x,1.836,-.86),(x,2.439,-.201),.047,.062,STEEL)
        for u in (.079,.704):
            box(r,"leg",s*1.516,.455,u,.096,.91,.095,WOOD)
    for z,y in ((-.866,2.58),(.924,2.236)):
        rod(r,"rail",(-1.716,y,z),(1.716,y,z),.036,STEEL,8)
    # Płótno zwisa między łatami, lamówka kończy się osobnymi językami.
    for i in range(10):
        x = -1.62+.36*i
        m = (CREAM,TILE,CREAM,VIOLET,TILE)[i%5] if cloth else (FABRIC if i not in (2,7) else TILE)
        rows = []
        for j in range(4):
            t = j/3
            rows.append([(x+u,2.70-.355*t-.027*sin(pi*t)-v,-1+1.972*t)
                         for u,v in ((-.18,0),(0,.033),(.18,0))])
        blanket(r,"canvas",rows,m,.026)
        if i:
            wire(r,[(row[0][0],row[0][1]-.003,row[0][2]) for row in rows],.009,WOOD,5)
        h = .183+.046*sin(i*7) if cloth else .124
        prism(r,"valance",[(x+u,2.338+v) for u,v in ((-.176,0),(.176,0),(.176,-h+.055),
              (.103,-h),(-.109,-h),(-.176,-h+.055))],"z",.943,.99,m)
        box(r,"edging",x,2.361-h,.99,.233,.021,.015,BRASS if cloth else DARK)
        disc(r,x-.145,2.298,.916,.017,.086,STEEL,6)
    slab(r,"counter",0,.879,.401,3.55,.071,.914,.034,WOOD if cloth else ALLOY)
    box(r,"lip",0,.906,.862,3.362,.045,.024,trim)
    box(r,"shelf",0,.119,.376,3.101,.031,.684,WOOD)
    box(r,"screen",0,.509,.767,3.138,.777,.054,NAVY if cloth else DARK)
    for i in range(11):
        x = (i-5)*.281
        box(r,"slat",x,.519,.798,.268,.718,.034,
            (FABRIC if i%3 else WOOD) if cloth else (TILE if i%4 else ALLOY))
        for y in (.212,.818):
            disc(r,x,y,.81,.018,.023,BRASS if cloth else STEEL,6)
    for y in (.16,.858):
        box(r,"batten",0,y,.815,3.177,.06,.062,WOOD if cloth else ALLOY)


def jacket(r,x,h,m,lining):
    z = -.436
    wire(r,[(x-.203,1.904,z),(x,2.009,z),(x,2.064,z),(x-.041,2.098,z),
            (x-.012,2.162,z),(x+.035,2.132,z)],.013,BRASS)
    rod(r,"shoulder",(x,2.009,z),(x+.203,1.904,z),.013,BRASS)
    prism(r,"coat",[(x+u,v) for u,v in ((-.198,h),(.198,h),(.164,1.707),(.211,1.912),
          (.075,1.981),(-.077,1.981),(-.21,1.912),(-.177,1.665))],"z",z-.067,z+.072,m)
    for s in SIDES:
        beam(r,"sleeve",(x+s*.161,1.886,z),(x+s*.261,h+.139,z+.041),.13,.11,m,up=(0,0,1))
        box(r,"cuff",x+s*.257,h+.147,z+.049,.14,.069,.127,lining)
        strip(r,x+.089*s,1.97,z+.088,-.061*s,-.183,.052,lining,.043)
        strip(r,x+.149*s,h+.181,z+.072,-.072*s,-.041,.026,lining,.015)
    box(r,"zip",x,(h+1.84)/2,z+.076,.016,1.76-h,.016,STEEL)
    box(r,"welt",x,h+.03,z+.077,.385,.042,.016,lining)


@model((-.278,.085,1),7000)
def stall_cloth(r):
    stall(r,True)
    for s in SIDES:
        rod(r,"hook",(s*1.66,2.13,-.86),(s*1.66,2.13,-.436),.028,STEEL)
    rod(r,"rail",(-1.67,2.118,-.436),(1.67,2.118,-.436),.026,ALLOY)
    for x,h,m,l in ((-1.304,1.315,TILE,CREAM),(-.627,1.192,BRASS,NAVY),(.061,1.37,NAVY,FABRIC)):
        jacket(r,x,h,m,l)
    for x in (1.056,1.429):
        box(r,"strap",x,2.036,-.407,.049,.223,.126,BRASS)
    panel(r,"mirror_frame",1.244,1.54,-.342,.616,1.154,.096,.083,WOOD)
    panel(r,"mirror",1.244,1.54,-.291,.53,1.061,.026,.057,STEEL)
    for i in range(2):
        strip(r,1.031+i*.12,1.539,-.274,.261,.401,.053 if i else .021,PAPER)
    # Łaty oraz pas z kieszeniami na drobiazgi.
    for i,m in enumerate((TILE,NAVY,WOOD)):
        x = -.752+.322*i
        panel(r,"pocket",x,.552,.84,.309,.359,.079,.041,m)
        box(r,"tab",x,.623,.886,.076,.133,.029,BRASS)
        disc(r,x,.595,.896,.019,.016,STEEL,6)
    strip(r,.543,.675,.824,.442,-.293,.084,TILE,.038)
    strip(r,.749,.701,.848,-.237,-.407,.063,NAVY,.028)
    for j in range(4):
        slab(r,"fold",-.386+.02*sin(j*3),.95+j*.072,.413,.48,.072,.426,.041,
             (TILE,CREAM,FABRIC,NAVY)[j])
        box(r,"seam",-.399,.986+j*.072,.622,.258,.019,.016,WOOD)
    for i,m in enumerate((WOOD,NAVY,TILE)):
        shoes(r,.091+i*.34,.95,.618,m)
    # Maszyna z ramieniem nad igłą i zewnętrznym kołem pasowym.
    slab(r,"base",-1.174,.95,.394,.69,.067,.346,.052,DARK)
    panel(r,"column",-.991,1.208,.366,.16,.425,.224,.042,TILE)
    panel(r,"arm",-1.162,1.395,.372,.576,.147,.207,.047,TILE)
    panel(r,"head",-1.389,1.317,.389,.132,.239,.199,.037,ALLOY)
    drum(r,"needle",-1.383,.421,1.017,1.212,.009,STEEL,6)
    box(r,"foot",-1.378,1.031,.453,.053,.027,.093,STEEL)
    rod(r,"wheel",(-.935,1.362,.365),(-.826,1.362,.365),.122,INK,14)
    disc(r,-1.009,1.226,.466,.051,.041,CREAM)
    for x,y,z,m in ((-1.123,1.468,.383,BRASS),(-1.49,.95,.716,TILE),(-1.31,.95,.732,VIOLET)):
        drum(r,"spool",x,z,y,y+.131,.035,STEEL,8)
        drum(r,"thread",x,z,y+.022,y+.101,.049,m,10)
    wire(r,[(-1.123,1.553,.415),(-1.352,1.47,.473),(-1.387,1.218,.497),
            (-1.382,1.044,.435)],.005,CREAM,4)
    slab(r,"stand",1.268,.95,.433,.428,.059,.411,.08,NAVY)
    drum(r,"pole",1.268,.433,1,1.452,.035,BRASS,8)
    form(r,"dummy",1.268,.433,[(1.279,.178,.124,0),(1.392,.196,.146,0),
         (1.568,.126,.089,0),(1.748,.189,.149,.032),(1.856,.218,.104,0),
         (1.918,.078,.073,0),(2.004,.063,.058,0)],CREAM,12)
    drum(r,"finial",1.268,.433,1.991,2.043,.081,WOOD)
    form(r,"belt",1.268,.433,[(1.533,.15,.116,0),(1.59,.144,.109,.006)],BRASS,12)
    for j in range(5):
        disc(r,1.184+.04*j,1.562,.514,.009,.035,INK,5)


def lens(r,x,y,z,radius,mat):
    wire(r,[(x+radius*cos(i*pi/8),y+radius*sin(i*pi/8),z) for i in range(17)],.015,mat,8)


@model((.25,.126,1),7000)
def stall_parts(r):
    stall(r,False)
    box(r,"rail",0,1.879,-.851,3.308,.086,.084,ALLOY)
    for i,m in enumerate((BRASS,RUBBER,STEEL)):
        x = .362+.425*i
        wire(r,[(x,1.872,-.827),(x,1.812,-.648),(x,1.882,-.617)],.022,STEEL)
        for j in range(2):
            wire(r,[(x+(.131+j*.027)*sin(a*.42),1.538+.265*cos(a*.42),-.746+j*.045)
                    for a in range(16)],.021,m,6)
        box(r,"tie",x,1.281,-.72,.071,.059,.122,CREAM)
    # Przewody z urwanej wiązki na froncie.
    for i,m in enumerate((RUBBER,BRASS,ALLOY)):
        wire(r,[(-1.102,.835,.834),(-.932,.504+i*.049,.884),(-.546,.317+i*.069,.893),
                (-.206,.321+i*.071,.904),(.121,.511+i*.057,.89),(.278,.845,.82)],.017,m)
    for x in (-1.099,.28):
        box(r,"clamp",x,.809,.853,.093,.132,.093,DARK)
    panel(r,"fuse_box",.925,.507,.863,.554,.408,.124,.038,NAVY)
    spark(r,.927,.378,.925,.266)
    # Rozebrane radio za kuwetami podzespołów.
    panel(r,"radio",-1.002,1.227,.123,1.064,.554,.298,.05,WOOD)
    panel(r,"cavity",-1.002,1.237,.275,.982,.46,.033,.031,INK)
    disc(r,-1.251,1.239,.284,.193,.036,STEEL,14)
    disc(r,-1.251,1.239,.313,.163,.024,DARK,14)
    disc(r,-1.251,1.239,.332,.066,.047,BRASS,10)
    gauge(r,-.773,1.333,.293,-.51,.324)
    for i in range(3):
        disc(r,-.919+i*.14,1.13,.277,.047,.061,ALLOY)
    rod(r,"aerial",(-1.382,1.479,.084),(-1.578,1.987,.084),.011,STEEL)
    for k in range(2):
        x = -1.307+k*.553
        box(r,"bin",x,.988,.628,.512,.076,.337,NAVY)
        for s in SIDES:
            box(r,"rail",x,1.042,.628+s*.16,.51,.133,.029,STEEL)
            box(r,"end",x+s*.248,1.041,.628,.024,.139,.299,ALLOY)
        for j in range(4):
            u = x-.149+j*.101
            box(r,"pcb",u,1.145-.011*(j%3),.553,.087,.239-.022*(j%3),.036,TILE)
            box(r,"chip",u,1.177,.576,.047,.069,.023,INK)
            drum(r,"cap",u,.695,1.026,1.165+.019*(j%2),.037,BRASS if k else ALLOY,8)
            drum(r,"cap_top",u,.695,1.158+.019*(j%2),1.174+.019*(j%2),.028,CREAM,8)
    # Ramię drona chwyta korpus od góry.
    wire(r,[(-1.649,1.913,-.855),(-1.455,2.19,-.571),(-.875,2.19,.233),
            (-.813,2.103,.335),(-.813,1.862,.335)],.037,BRASS,7)
    slab(r,"drone",-.813,1.768,.335,.329,.152,.338,.081,NAVY)
    disc(r,-.811,1.83,.483,.068,.079,ALLOY)
    disc(r,-.811,1.83,.559,.034,.017,BLUE)
    for i in SIDES:
        for j in SIDES:
            x,z = -.813+i*.311,.335+j*.236
            beam(r,"arm",(-.813+.065*i,1.852,.335+.049*j),(x,1.826,z),.067,.048,ALLOY)
            drum(r,"motor",x,z,1.788,1.957,.056,TILE,8)
            chunk(r,"prop",(x,1.935,z),(.354,.024,.042),(0,32*i*j,0),RUBBER)
    panel(r,"scope",-.052,1.181,.194,.621,.462,.396,.043,ALLOY)
    panel(r,"crt",-.114,1.205,.395,.435,.307,.037,.036,INK)
    for i in range(3):
        disc(r,.182,1.072+i*.122,.386,.034,.047,BRASS if i==1 else RUBBER)
    wire(r,[(-.303+i*.022,1.205+.113*sin(i*1.11)*sin(i*.18),.415)
            for i in range(18)],.009,GREEN,5)
    box(r,"iron_stand",-.122,.973,.681,.362,.046,.202,DARK)
    wire(r,[(-.208,.994,.684),(-.208,1.089,.684),(-.175,1.116,.684),
            (-.144,1.085,.684),(-.144,.993,.684)],.014,STEEL)
    rod(r,"iron",(-.29,1.017,.687),(.041,1.225,.687),.018,STEEL)
    rod(r,"grip",(-.026,1.182,.687),(.146,1.291,.687),.042,BRASS,8)
    drum(r,"base",.437,.211,.95,1.017,.111,ALLOY)
    wire(r,[(.437,1.009,.211),(.558,1.467,.139),(.397,1.673,.251),
            (.326,1.673,.398)],.024,STEEL,7)
    lens(r,.15,1.673,.398,.176,BRASS)
    disc(r,.15,1.845,.381,.054,.084,BRASS)
    disc(r,.15,1.845,.459,.037,.016,WHITE)
    # Waga z trójpunktowym zawieszeniem każdej szalki.
    slab(r,"balance",1.052,.95,.44,.468,.096,.327,.055,TILE)
    drum(r,"pivot",1.052,.44,1.036,1.831,.031,BRASS)
    strip(r,.642,1.718,.447,.821,.128,.045,STEEL,.057)
    disc(r,1.052,1.782,.403,.068,.105,BRASS)
    for k in SIDES:
        x,y = 1.052+k*.401,1.782+k*.062
        for i in range(3):
            a = i*tau/3
            rod(r,"thread",(x,y,.447),(x+.181*cos(a),y-.414,.447+.181*sin(a)),.009,STEEL,5)
        drum(r,"pan",x,.447,y-.479,y-.41,.118,BRASS,14,.201)
        drum(r,"bowl",x,.447,y-.421,y-.403,.173,WOOD,14)
    for j in range(3):
        drum(r,"weight",.825+j*.141,.731,.95,1.041+.034*j,.05,ALLOY,8)


def boat(r,x,y,z,k):
    prism(r,"hull",[(x+k*u,y+k*v) for u,v in
          ((-.089,0),(.089,0),(.176,.096),(0,.047),(-.176,.096))],"z",z-.043*k,z+.043*k,PAPER)
    prism(r,"fold",[(x+k*u,y+k*v) for u,v in ((-.111,.023),(.012,.153),(.099,.025))],
          "z",z-.012*k,z+.012*k,CREAM)


@model((.36,.281,1),6000)
def kids_fort(r):
    slab(r,"rug",0,0,0,2.482,.043,1.8,.062,TILE)
    box(r,"back",0,.501,-.79,2.319,.931,.134,WOOD)
    for k in SIDES:
        for i in range(2):
            z = -.353+.718*i
            for j in range(2):
                x = k*(.913+.028*sin(3*i+j+k))
                y = .043+.479*j
                w = .712-.074*j
                box(r,"carton",x,y+.2395,z,w,.479,.712,
                    CREAM if (i+j+k)%3==0 else WOOD,.013)
                box(r,"tape",x+(.051-.167*i)*k,y+.241,z,.096,.486,.716+.008*j,FABRIC if i else BRASS)
                box(r,"flap",x+k*w/2,y+.372,z,.017,.032,.682,RUST)
                box(r,"label",x+k*w/2,y+.187,z+.074,.013,.149,.257,PAPER)
                if i:
                    panel(r,"slot",x,y+.341,.728,.173,.059,.022,.028,RUST)
                    for b in range(2):
                        strip(r,x-.252+b*.06,y+.112,.724,.045,.081,.017,DARK)
        for j in range(3):
            box(r,"battlement",k*(.685+.222*j),1.082,.503,.143,.177,.21,WOOD if j else CREAM)
        box(r,"post",k*.517,.526,.606,.073,.95,.081,WOOD)
        rod(r,"hinge",(k*.306,.105,.262),(k*.444,.105,.262),.052,STEEL,8)
        wire(r,[(k*.515,.881,.602),(k*.469,.41,.731),(k*.379,.119,.853)],.014,BRASS)
    # Most oparty na macie, ze starym uchwytem i gniazdami zawiasów.
    slab(r,"door",0,.043,.564,.846,.059,.659,.024,WOOD)
    slab(r,"inset",0,.099,.568,.704,.019,.548,.02,CREAM)
    pull(r,0,.117,.764,.185,.054,BRASS)
    for k in SIDES:
        box(r,"strap",.374*k,.109,.388,.058,.031,.283,ALLOY)
        drum(r,"eye",.379*k,.853,.093,.149,.033,STEEL,7)
    for z in (-.739,.593):
        box(r,"crossbar",0,.962,z,1.235,.081,.073,WOOD)
        box(r,"mast",0,1.19,z,.056,.489,.048,ALLOY)
    wire(r,[(0,1.43,-.755),(0,1.375,-.062),(0,1.43,.636)],.022,BRASS)
    for s in SIDES:
        rows = []
        for i in range(9):
            t = i/8
            rows.append([(s*u,h-.024*sin(t*pi)+.011*sin(i*3+u*5),-.809+t*1.428)
                         for u,h in ((0,1.47),(.188,1.306),(.511,1.119),(.759,1.082),
                                     (1.019,1.078),(1.28,1.054),(1.287,.819+.061*sin(5*i)))])
        # Przy wieżyczkach koc nie przykrywa blanków.
        for row in rows[-3:]:
            del row[3:]
            row.extend([(s*x,h,row[0][2]) for x,h in
                        ((.543,1.112),(.566,1.096),(.584,1.032),(.598,.981))])
        blanket(r,"cape",rows,FABRIC if s>0 else NAVY,.024)
        wire(r,[(x,y,z+.004) for x,y,z in (row[-1] for row in rows)],.014,CREAM)
        for i in (1,4):
            wire(r,rows[i],.012,BRASS if s<0 else CREAM,5)
        for z in (-.624,-.108):
            box(r,"peg",1.276*s,.939,z,.049,.15,.057,WOOD)
        beam(r,"gable",(0,1.425,.637),(s*.626,1.024,.637),.061+s*.005,.066,BRASS)
    # Oświetlenie kryjówki, skarby i łódki.
    panel(r,"lantern",0,.514,-.724,.813,.749,.08,.096,AMBER)
    box(r,"light",0,.899,.591,.862,.063,.071,AMBER)
    for j in range(3):
        slab(r,"book",-.236,.043+.063*j,-.352,.365,.063,.318,.018,(ALLOY,BRASS,CREAM)[j])
    boat(r,-.236,.232,-.326,.81)
    boat(r,.799,.043,.819,.81)
    boat(r,-.847,.043,.805,1.153)
    for i in range(5):
        x = -.399+.201*i
        h = 1.353-.636*abs(x)
        prism(r,"pennant",[(x-.082,h-.032),(x+.081,h-.032),(x,h-.168)],"z",.662,.681,
              (TILE,CREAM,BRASS,NAVY,FABRIC)[i])
        box(r,"pin",x,h,.661,.037,.103,.071,WOOD)
    # Pokrywka z kabłąkiem, odznaką i nitami.
    disc(r,-.903,.612,.708,.319,.053,ALLOY,20)
    disc(r,-.903,.612,.752,.281,.041,STEEL,20)
    disc(r,-.903,.612,.79,.229,.026,NAVY,16)
    spark(r,-.903,.462,.817,.294)
    for i in range(8):
        disc(r,-.903+.257*cos(i*pi/4),.612+.257*sin(i*pi/4),.789,.019,.024,BRASS,6)
    pull(r,-.901,.428,.808,.171,.067,STEEL)
    # Flaga z klinów na drewnianym kiju.
    drum(r,"pole",-.914,.511,1.041,1.7,.023,WOOD)
    for i,m in enumerate((BRASS,CREAM,TILE)):
        x = -.914+i*.138
        y = 1.658-.042*sin(i*1.91)
        h = 1.658-.042*sin((i+1)*1.91)
        prism(r,"patch",[(x,y),(x+.138,h),(x+.138,h-.169+.024*i),(x,y-.195+.024*i)],
              "z",.498,.519,m)
    for j in range(3):
        strip(r,-.797,1.478+j*.044,.522,.042,.022,.011,DARK)
    # Peryskop, obejmy i latarka osadzona w tekturowym gnieździe.
    drum(r,"pipe",1.096,.687,.886,1.522,.074,ALLOY,10)
    for y in (1.009,1.373):
        drum(r,"sleeve",1.096,.687,y,y+.056,.086,BRASS,10)
    disc(r,1.096,1.498,.62,.101,.216,STEEL,12)
    disc(r,1.096,1.498,.83,.079,.03,INK)
    disc(r,1.096,1.498,.853,.048,.015,BLUE)
    box(r,"cradle",.794,.689,.741,.319,.141,.129,RUST)
    disc(r,.794,.812,.687,.087,.148,TILE,12)
    disc(r,.794,.812,.817,.125,.061,INK,12)
    disc(r,.794,.812,.868,.092,.032,WHITE,12)


@model((.467,.323,1),7500)
def shack(r):
    slab(r,"base",0,0,-.038,2.97,.085,2.285,.028,RUST)
    box(r,"back",0,1.042,-1.088,2.857,2.001,.12,ALLOY)
    for s in SIDES:
        for i,m in enumerate((TILE,WOOD,ALLOY,NAVY,FABRIC)):
            z = -.892+.449*i
            a,b = z-.2245,z+.2245
            prism(r,"siding",[(a,.057),(b,.057),(b,2.185+.119*b),(a,2.185+.119*a)],
                  "x",*sorted((s*1.349,s*(1.456+.008*i))),m)
            box(r,"batten",s*1.479,1.059,a,.063,2.008,.051,RUST)
            for y in (.22,1.77):
                rod(r,"bolt",(s*1.445,y,z),(s*1.504,y,z),.023,STEEL)
        for z in (-1.081,1.054):
            h = 2.184+.119*z
            box(r,"post",s*1.386,h/2+.023,z,.177,h-.046,.144,WOOD)
        beam(r,"brace",(s*1.504,.295,-1.011),(s*1.504,1.796,.976),.064,.099,WOOD)
        beam(r,"purlin",(s*1.464,2.016,-1.267),(s*1.464,2.319,1.272),.109,.072,ALLOY)
    for i in range(6):
        x = -1.164+.466*i
        box(r,"planking",x,1.17,1.036,.466,2.283,.122,(WOOD,NAVY,TILE,ALLOY)[i%4])
        box(r,"seam",x,1.152,-1.153,.076,1.777,.04,STEEL)
    box(r,"lintel",0,2.23,1.132,2.951,.129,.125,WOOD)
    for j in range(4):
        box(r,"joint",.321+.275*j,.584,1.106,.054,1.069,.044,STEEL)
    # Stare drzwi chłodziarki z oddzielną zamrażarką i obłym uchwytem.
    panel(r,"gasket",-.721,1.119,1.139,1.054,2.106,.136,.07,INK)
    for y,h in ((.854,1.472),(1.88,.521)):
        panel(r,"fridge",-.721,y,1.223,.971,h,.092,.079,CREAM)
        drum(r,"hinge",-1.197,1.209,y-h*.336,y-h*.15,.059,STEEL,8)
    wire(r,[(-.394,1.432,1.249),(-.394,1.397,1.301),(-.394,.967,1.301),
            (-.394,.934,1.236)],.024,ALLOY,8)
    panel(r,"badge",-.968,1.958,1.271,.296,.091,.022,.041,TILE)
    for x,y,m in ((-.698,1.241,TILE),(-.86,1.042,BRASS),(-.559,1.874,STEEL)):
        chunk(r,"note",(x,y,1.272),(.148,.182,.012),(0,0,13*sin(x*11)),PAPER)
        disc(r,x,y+.066,1.274,.027,.02,m,8)
    for i in range(5):
        strip(r,-1.078+.098*i,.221+.022*sin(i),1.272,.047+.029*i,.051,.019,WOOD)
    panel(r,"frame",.711,1.538,1.108,1.149,.95,.12,.038,WOOD)
    panel(r,"seal",.711,1.538,1.173,1.063,.868,.033,.026,NAVY)
    panel(r,"light",.711,1.538,1.19,.982,.787,.018,.018,AMBER)
    curtain(r,.711,1.613,1.211,.99,.65,span=.296)
    box(r,"bar",.719,1.544,1.205,.044,.813,.034,ALLOY)
    box(r,"sill",.71,1.064,1.202,1.277,.081,.222,TILE)
    pot(r,.793,1.097,1.212)
    # Poczta, licznik i dzwonek z trzech łyżeczek.
    panel(r,"mail",.303,.802,1.159,.544,.36,.175,.038,TILE)
    box(r,"lid",.303,.981,1.183,.591,.049,.223,ALLOY)
    box(r,"slot",.301,.893,1.248,.416,.043,.02,INK)
    chunk(r,"envelope",(.237,.888,1.267),(.222,.074,.012),(22,0,-5),PAPER)
    disc(r,.474,.713,1.233,.034,.031,BRASS)
    box(r,"meter",1.162,.778,1.154,.311,.471,.173,NAVY,.024)
    gauge(r,1.162,.845,1.244,.284,.257)
    for j in range(3):
        box(r,"fuse",1.083+j*.079,.647,1.247,.054,.107,.041,CREAM)
    wire(r,[(1.263,.937,1.153),(1.365,1.057,1.158),(1.41,1.953,1.159),
            (1.324,2.228,1.156)],.024,RUBBER)
    box(r,"bracket",-.046,2.139,1.192,.329,.037,.197,BRASS)
    for i in range(3):
        x,y = -.154+i*.113,1.608+.094*sin(i*3.86)
        drum(r,"string",x,1.252,y+.233,2.134,.006,INK,5)
        drum(r,"handle",x,1.252,y+.027,y+.266,.012,STEEL,6)
        form(r,"spoon",x,1.252,[(y-.082,.022,.013,0),(y-.018,.046,.023,0),
             (y+.039,.038,.019,0),(y+.069,.014,.008,0)],STEEL,8)
    for x in (.189,1.046):
        box(r,"foot",x,.174,1.157,.062,.308,.232,DARK)
    box(r,"rack",.609,.329,1.144,1.181,.052,.329,WOOD)
    for j,m in enumerate((RUST,NAVY,WOOD)):
        shoes(r,.224+.359*j,.355,1.168,m)
    # Blacha wznosi się ku wejściu od 2,05 do 2,36 m. Opona leży na żebrach.
    def roof(z):
        return 2.205+.119*z
    for i in range(10):
        x = -1.395+.31*i
        prism(r,"roof",[(-1.31,2.012),(1.31,2.322),(1.31,2.361),(-1.31,2.049)],
              "x",x-.155,x+.155,ALLOY if i not in (2,6) else RUST)
        for dx in (-.118,.046):
            beam(r,"rib",(x+dx,2.051,-1.307),(x+dx,2.364,1.304),.038,.052,STEEL)
    chunk(r,"brick",(.025,2.257,-.208),(.394,.107,.188),(-6.8,0,0),WOOD)
    loops = []
    for i in range(25):
        a = i*tau/24
        loops.append([(-.825+rad*cos(a),roof(-.528+rad*sin(a))+h-.006,-.528+rad*sin(a))
                      for rad,h in ((.206,.031),(.317,.031),(.362,.065),(.362,.142),(.313,.176),(.206,.176))])
    loft(r,"tyre",loops,RUBBER,close=False)
    for j in range(12):
        a = j*tau/12
        z = -.528+.356*sin(a)
        chunk(r,"tread",(-.825+.356*cos(a),roof(z)+.096,z),(.028,.071,.085),(0,-j*30,16),DARK)
    drum(r,"flue",1.041,-.784,1.99,2.31,.102,STEEL)
    drum(r,"collar",1.041,-.784,2.086,2.18,.157,ALLOY,10)
    drum(r,"vent",1.041,-.784,2.263,2.346,.107,INK)
    drum(r,"cap",1.041,-.784,2.329,2.4,.179,RUST,12,.052)


@model((.36,.196,1),4500)
def bunk(r):
    for s in SIDES:
        x = s*.992
        for z in (-.406,.374):
            drum(r,"post",x,z,.019,1.94,.04,ALLOY,10)
            drum(r,"shoe",x,z,0,.082,.048,RUBBER,10)
            drum(r,"plug",x,z,1.896,1.937,.046,BRASS,8)
            for y in (.341,1.371):
                drum(r,"weld",x,z,y-.062,y+.061,.048,STEEL,8)
        for y in (.761,1.786):
            rod(r,"rail",(x,y,-.411),(x,y,.389),.029,STEEL,8)
    for i,m in enumerate((FABRIC,NAVY)):
        y = .545+i*1.03
        slab(r,"springs",0,y-.244,-.015,2,.0915,.805,.057,INK)
        slab(r,"mattress",0,y-.1525,-.009,1.835,.1525,.713,.062,CREAM if i else TILE)
        for z in (-.401,.371):
            rod(r,"rail",(-.986,y-.203,z),(.987,y-.203,z),.044,ALLOY,8)
        for j in range(7):
            box(r,"stitch",-.817+j*.248,y-.112,.35,.091,.017,.016,WOOD)
        form(r,"pillow",-.704,-.012,[(y,.136,.196,0),(y+.035,.191,.296,0),
             (y+.084,.18,.251,.022),(y+.105,.121,.148,.014)],PAPER if i else CREAM,12)
        # Zmienna szerokość i wysokość fałd, luźny brzeg na froncie pryczy.
        rows = []
        for j in range(11):
            a = sin(j*4.25+i)
            x = -.431+j*.131
            b = .0265+.025*max(a,0)
            rows.append([(x+.036*a,y+.024,-.345),(x-.028*a,y+b,-.184),
                         (x+.021*a,y+.0265,.058),(x,y+b,.293),
                         (x,y+.016,.369),(x-.031*a,y-.05-.066*(1+a)/2,.396)])
        blanket(r,"quilt",rows,m,.027)
        for j in (1,2,8):
            wire(r,rows[j],.009,BRASS if i else CREAM,5)
    rod(r,"guard",(-.99,1.817,.374),(.596,1.817,.374),.023,STEEL,8)
    for x in (-.813,.524):
        drum(r,"guard",x,.375,1.399,1.826,.02,ALLOY,8)
    for x in (.568,.949):
        drum(r,"ladder",x,.438,.013,1.898,.023,STEEL,8)
        for y in (.342,1.373,1.816):
            disc(r,x,y,.363,.029,.087,ALLOY,8)
    for j in range(6):
        rod(r,"rung",(.566,.19+j*.293,.434),(.948,.19+j*.293,.434),.022,ALLOY,8)
    # Odbitki przyklejone do spodu ramy, dwie zwisają na paskach taśmy.
    for i,m in enumerate((NAVY,TILE,WOOD,ALLOY)):
        x = -.732+.219*i
        z = .212 if i%2 else .117
        box(r,"print",x,1.328,z,.167,.009,.194,PAPER)
        box(r,"image",x,1.322,z-.013,.132,.007,.13,m)
        box(r,"tape",x,1.321,z-.103,.044,.015,.078,WOOD)
        if i%2:
            box(r,"photo",x,1.248,z+.082,.146,.17,.011,CREAM)
            box(r,"portrait",x,1.26,z+.089,.118,.117,.009,m)
            disc(r,x,1.275,z+.092,.026,.008,BRASS,8)
    wire(r,[(-.992,1.147,-.401),(-.806,1.206,-.316),(-.706,1.168,-.139),
            (-.694,1.09,-.093)],.019,STEEL,6)
    drum(r,"lamp",-.694,-.093,1.006,1.119,.126,BRASS,12,.052)
    drum(r,"bulb",-.694,-.093,.987,1.012,.094,WHITE)
    wire(r,[(-.992,1.164,-.413),(-.947,.872,-.412),(-.968,.644,-.418),
            (-.99,.366,-.401)],.012,INK)
    # Plecak na szelce przy słupku od strony poduszki.
    wire(r,[(-.984,1.052,.379),(-.905,1.119,.421),(-.824,1.032,.376),
            (-.735,1.032,.322)],.019,RUST,6)
    panel(r,"pack",-.804,.856,.292,.302,.372,.172,.051,TILE)
    panel(r,"pouch",-.798,.798,.38,.236,.195,.082,.034,WOOD)
    panel(r,"flap",-.804,1.007,.395,.317,.123,.064,.03,FABRIC)
    for x in (-.886,-.731):
        box(r,"strap",x,.91,.419,.038,.262,.031,RUST)
        box(r,"clasp",x,.926,.439,.052,.054,.021,BRASS)
    for x in (-.403,-.213):
        slab(r,"slipper",x,0,.274,.156,.036,.331,.054,NAVY)
        form(r,"toe",x,.326,[(.033,.074,.107,0),(.08,.071,.104,0),
             (.096,.045,.068,-.021)],FABRIC)
        box(r,"trim",x,.077,.245,.136,.027,.039,BRASS)


@model((.51,.413,1),700)
def bar_stool(r):
    # Statyw z rozsuniętymi stopkami i giętą obręczą.
    for i in range(3):
        a = i*tau/3+pi/12
        x,z = .222*cos(a),.222*sin(a)
        beam(r,"leg",(x,.019,z),(0,.277,0),.036,.039,ALLOY)
        drum(r,"pad",x,z,0,.043,.036,RUBBER,6)
        rod(r,"stay",(.52*x,.145,.52*z),(.857*x,.145,.857*z),.012,STEEL,5)
    drum(r,"post",0,0,.207,.406,.043,INK,8)
    wire(r,[(.19*cos(i*pi/8),.145,.19*sin(i*pi/8)) for i in range(17)],.014,STEEL,5)
    wire(r,[(.079*cos(i*pi/4),.256+.007*i,.079*sin(i*pi/4)) for i in range(21)],.014,BRASS,4)
    drum(r,"collar",0,0,.223,.261,.096,ALLOY,8)
    drum(r,"plate",0,0,.391,.417,.212,ALLOY,12)
    form(r,"leather",0,0,[(.413,.226,.226,0),(.449,.25,.25,0),(.48,.214,.214,0)],RUST,16)
    for i in range(2):
        chunk(r,"tape",(.058+.056*i,.48,.069),(.034,.009,.173-.046*i),(0,32+7*i,0),CREAM)


def lamp(r,x,z,top,peak,reach,shade):
    drum(r,"socket",x,z,top,top+.076,.081,ALLOY)
    points = [(x,top+.059,z),(x-.079,peak-.174,z+.069),
              (x+reach*.456,peak-.033,z+.119),(x+reach,peak-.102,z+.277)]
    for a,b in zip(points,points[1:]):
        beam(r,"arm",a,b,.046,.039,shade,up=(0,0,1))
        disc(r,*a[:2],a[2]-.039,.032,.078,ALLOY,10)
        disc(r,*a[:2],a[2]+.033,.017,.021,BRASS,8)
    wire(r,[(x,top+.011,z+.049),(x-.018,top+.203,z+.091),
            (x-.067,peak-.212,z+.092),(x+reach*.456,peak-.074,z+.151),
            (x+reach,peak-.157,z+.281)],.009,INK)
    u,v = x+reach,z+.277
    drum(r,"shade",u,v,peak-.213,peak-.086,.155,shade,16,.061)
    drum(r,"rim",u,v,peak-.227,peak-.202,.163,ALLOY,16)
    drum(r,"diffuser",u,v,peak-.248,peak-.224,.137,WHITE,16)


def bench(r,y,d,mat):
    for s in SIDES:
        x = s*1.013
        for z in (d-.084,.084-d):
            box(r,"leg",x,(y-.051)/2,z,.088,y-.067,.087,ALLOY)
            box(r,"boot",x,.049,z,.128,.098,.127,RUBBER)
            disc(r,x,y-.111,z+.034,.024,.027,BRASS,6)
        box(r,"rail",x,.187,0,.074,.071,d*2-.117,STEEL)
        box(r,"skirt",0,y-.123,s*(d-.087),2.006,.112,.058,NAVY)
    slab(r,"rim",0,y-.077,0,2.2,.048,d*2,.031,ALLOY)
    slab(r,"worktop",0,y-.033,0,2.174,.033,d*2-.026,.019,mat)


@model((-.27,.63,1),5500)
def medic_desk(r):
    bench(r,.76,.4,CREAM)
    box(r,"brace",0,.191,-.287,2.011,.066,.071,STEEL)
    # Kartoteka z wysuniętymi szufladami, przekładki widoczne w szczelinie.
    box(r,"case",-.671,.388,-.096,.561,.616,.459,TILE,.019)
    box(r,"plinth",-.667,.044,-.087,.506,.088,.413,INK)
    for i,depth in enumerate((.072,.207,.113)):
        y = .191+.191*i
        z = .114+depth
        box(r,"drawer",-.669,y,.109+depth/2,.461,.146,depth+.029,INK)
        panel(r,"front",-.669,y,z,.518,.176,.042,.017,ALLOY if i==1 else NAVY)
        box(r,"tab",-.669,y+.038,z+.022,.196,.049,.015,CREAM)
        pull(r,-.669,y-.026,z+.019,.162,.035)
        if i==1:
            for j in range(3):
                box(r,"file",-.674,y+.068,.158+j*.051,.401,.044,.026,WOOD if j else PAPER)
    box(r,"shelf",.323,.201,-.017,1.321,.05,.534,ALLOY)
    for z in (-.194,.164):
        box(r,"bracket",-.377,.168,z,.149,.046,.069,STEEL)
        strip(r,-.434,.085,z,.096,.073,.028,STEEL,.045)
    for i in range(3):
        box(r,"case",.551,.2565+.061*i,.044,.346,.061,.308,(TILE,ALLOY,CREAM)[i])
        box(r,"snap",.554,.255+.061*i,.204,.126,.024,.021,BRASS)
    for i,m in enumerate((FABRIC,PAPER,CREAM)):
        slab(r,"linen",.038+.013*i,.226+i*.081,-.05,.465,.081,.377,.041,m)
    # Zlew nablatowy z emaliowanym rantem, odpływem i zagiętą wylewką.
    slab(r,"basin",.772,.76,.025,.541,.056,.493,.063,PAPER)
    slab(r,"bowl",.772,.812,.025,.458,.013,.413,.053,ALLOY)
    drum(r,"drain",.805,-.062,.822,.831,.046,INK)
    for j in (-1,0,1):
        box(r,"grate",.805+.021*j,.833,-.062,.009,.009,.067,STEEL)
    for s in SIDES:
        box(r,"lip",.772+s*.247,.844,.025,.052,.109,.452,CREAM,.017)
        box(r,"lip",.772,.846,.025+s*.221,.47,.105,.052,PAPER,.014)
        drum(r,"tap",.77+.124*s,-.292,.76,.943,.036,STEEL,8)
        box(r,"lever",.77+.124*s,.942,-.289,.102,.029,.031,TILE)
    wire(r,[(.77,.76,-.295),(.77,1.043,-.295),(.77,1.089,-.252),
            (.77,1.089,-.064),(.77,1.055,-.021),(.77,.994,-.021)],.022,STEEL,8)
    wire(r,[(.793,.694,-.066),(.793,.422,-.066),(.793,.38,-.112),
            (.793,.38,-.291),(.793,.197,-.292)],.047,ALLOY,8)
    lamp(r,-.884,-.296,.76,1.55,.418,TILE)
    # Mikroskop z łukowym statywem, stolikiem, preparatem i obrotowym rewolwerem.
    slab(r,"base",-.749,.76,.117,.354,.047,.392,.054,NAVY)
    wire(r,[(-.86,.795,.039),(-.86,1.047,.039),(-.798,1.154,.039),
            (-.68,1.157,.112)],.036,ALLOY,8)
    box(r,"stage",-.718,.949,.136,.274,.023,.227,INK)
    box(r,"slide",-.713,.963,.132,.115,.008,.055,STEEL)
    drum(r,"light",-.681,.136,.797,.846,.066,CREAM,10)
    disc(r,-.861,1.014,.028,.052,.108,BRASS)
    rod(r,"tube",(-.682,1.103,.122),(-.766,1.284,.122),.05,CREAM,10)
    rod(r,"eyepiece",(-.751,1.255,.122),(-.791,1.345,.122),.034,RUBBER,10)
    drum(r,"turret",-.682,.122,1.067,1.12,.071,ALLOY,10)
    for i in (-1,0,1):
        rod(r,"objective",(-.682+.042*i,1.082,.122),(-.682+.079*i,.99+.023*abs(i),.122),
            .021,STEEL,8)
    # Stojak i mechaniczna waga.
    for y in (.76,.891):
        slab(r,"rack",-.213,y,-.211,.491,.024,.134,.023,WOOD)
    for s in SIDES:
        drum(r,"end",-.213+.22*s,-.211,.772,.903,.012,ALLOY,6)
    for j in range(5):
        x = -.378+j*.083
        drum(r,"vial",x,-.21,.779,1.026,.028,STEEL,8)
        drum(r,"sample",x,-.21,.786,.841+.011*j,.03,(NAVY,TILE,BRASS)[j%3],8)
        drum(r,"cap",x,-.21,1.018,1.046,.034,CREAM,8)
    slab(r,"scale",.266,.76,-.159,.318,.138,.259,.031,TILE)
    gauge(r,.266,.834,-.03,-.824,.178)
    drum(r,"hub",.266,-.174,.888,.954,.061,ALLOY)
    drum(r,"pan",.266,-.174,.936,.976,.114,STEEL,16,.151)
    # Narzędzia na tacce, kubek z pisakami i otwarty zeszyt.
    slab(r,"tray",-.298,.76,.192,.386,.023,.258,.026,STEEL)
    for s in SIDES:
        box(r,"lip",-.298,.791,.192+.123*s,.348,.03,.013,ALLOY)
        box(r,"lip",-.298+.181*s,.791,.192,.014,.028,.204,ALLOY)
    for i in range(3):
        z = .116+i*.073
        rod(r,"tool",(-.451,.793,z),(-.161,.793,z),.011,ALLOY,6)
        if i:
            rod(r,"grip",(-.436,.795,z),(-.324,.795,z),.017,INK,6)
        else:
            drum(r,"mirror",-.18,z,.781,.806,.035,NAVY,10)
    drum(r,"cup",-.35,-.015,.76,.899,.063,TILE)
    drum(r,"inside",-.35,-.015,.895,.904,.052,INK)
    for i in (-1,0,1):
        rod(r,"pen",(-.35,.881,-.011),(-.35+.068*i,1.048+.025*i,-.016+.023*i),
            .011,(BRASS,STEEL,NAVY)[i+1],6)
    slab(r,"cover",.199,.76,.196,.416,.019,.287,.012,WOOD)
    for x in (.101,.295):
        box(r,"pages",x,.787,.196,.187,.021,.263,PAPER)
        for j in range(5):
            box(r,"rule",x-.014,.799,.121+j*.031,.098+.034*sin(j+x),.006,.008,ALLOY)


@model((.36,.74,1),5000)
def drafting_table(r):
    bench(r,.9402,.63,WOOD)
    slab(r,"shelf",0,.221,0,2.014,.044,1.026,.038,ALLOY)
    for s in SIDES:
        beam(r,"strut",(s*.976,.243,-.467),(s*.514,.827,-.478),.057,.069,STEEL)
    for i,m in enumerate((NAVY,TILE,FABRIC)):
        x = -.652+i*.591
        slab(r,"case",x,.265,-.056,.539,.241,.624,.042,m)
        slab(r,"lid",x,.502,-.056,.546,.039,.635,.048,ALLOY)
        pull(r,x,.404,.26,.165,.045)
        for s in SIDES:
            box(r,"latch",x+s*.169,.482,.264,.05,.105,.024,BRASS)
    lamp(r,-.983,-.477,.9402,1.48,.569,BRASS)
    # Papierowa makieta dzielnicy z krętą linią torów i kładkami.
    slab(r,"plan",-.08,.9402,.019,1.62,.004,.98,.014,PAPER)
    def street(points,w,m):
        for i,((x,z),(u,v)) in enumerate(zip(points,points[1:])):
            height = .015 if i%2 or m==ALLOY else .009
            y = .9485
            beam(r,"road",(x,y,z),(u,y,v),w,height,m)
    street([(-.871,.311),(-.596,.311),(-.328,.096),(.199,.096),(.485,-.171),(.712,-.171)],.047,NAVY)
    for x in (-.697,-.33,.193,.496):
        for a,b in ((-.454,-.225),(-.19,.052),(.134,.474)):
            if (x==-.697 and b>.15) or (x==.496 and a<0):
                continue
            street([(x,a),(x,b)],.013,WOOD)
    for z in (-.209,.402):
        street([(-.867,z),(.68,z)],.016,ALLOY)
    for i,(x,z,w,d,h) in enumerate(((-.536,-.09,.211,.116,.048),(-.503,-.328,.217,.151,.078),
            (-.183,-.313,.195,.133,.043),(.043,-.34,.126,.184,.076),(.335,-.32,.161,.117,.118),
            (-.161,-.046,.143,.206,.124),(.044,-.073,.129,.125,.056),(.349,.17,.138,.093,.069),
            (.589,.25,.111,.252,.089),(-.132,.247,.25,.124,.054),(.617,-.309,.119,.155,.037))):
        slab(r,"block",x,.9442,z,w,h,d,.017,(TILE,STEEL,WOOD)[i%3])
        if i%2==0:
            box(r,"roof",x+.016,.953+h,z,w*.51,.024,d*.68,NAVY)
    for x,z,m in ((-.804,.216,AMBER),(-.395,.018,BLUE),(.078,.246,AMBER),(.273,-.103,BLUE),
                  (.595,-.029,BLUE)):
        drum(r,"foot",x,z,.9442,.968,.041,INK,8)
        form(r,"pin",x,z,[(.961,.033,.033,0),(1.021,.013,.013,0),(1.043,.031,.031,0),
             (1.072,.021,.021,0)],m,8)
    for i in range(8):
        box(r,"scale",-.846+i*.034,.946,.456,.021,.007,.023 if i%2 else .046,BRASS)
    # Cyrkiel, szkło powiększające i podziałka.
    for s in SIDES:
        beam(r,"leg",(.895+s*.014,.956,.458),(.895+s*.123,.956,.074),.021,.027,STEEL)
        rod(r,"point",(.895+s*.121,.956,.084),(.895+s*.137,.954,.025),.011,INK,6,.003)
    drum(r,"joint",.895,.49,.94,.982,.042,BRASS)
    rod(r,"spindle",(.799,.964,.257),(.993,.964,.257),.01,ALLOY)
    wire(r,[(-.553+.096*cos(a*pi/10),.962,.121+.096*sin(a*pi/10))
            for a in range(21)],.018,BRASS,6)
    rod(r,"handle",(-.633,.963,.076),(-.939,.963,-.083),.021,INK,8)
    rod(r,"sleeve",(-.651,.963,.068),(-.714,.963,.033),.027,BRASS,8)
    box(r,"ruler",.067,.954,.46,.812,.022,.051,STEEL)
    for j in range(23):
        box(r,"tick",-.298+.033*j,.967,.469,.006,.008,.024 if j%5==0 else .04,INK)
    # Otwarta tuba z trzema skręconymi planami na różnych wysokościach.
    drum(r,"holder",.91,-.399,.94,1.246,.155,NAVY,16)
    for y in (.992,1.212):
        drum(r,"band",.91,-.399,y,y+.031,.163,BRASS,16)
    for i in range(3):
        x,z = .91+.078*cos(i*tau/3),-.399+.078*sin(i*tau/3)
        y = 1.314+i*.062
        drum(r,"roll",x,z,1.225,y,.059,CREAM if i else PAPER,12)
        drum(r,"core",x,z,y-.004,y+.006,.037,WOOD,12)
        drum(r,"hole",x,z,y+.003,y+.011,.028,INK,10)
    drum(r,"ashtray",-.977,.361,.939,1.007,.106,ALLOY,16)
    drum(r,"well",-.977,.361,1.002,1.013,.081,INK,14)
    rod(r,"pencil",(-1.04,1.023,.39),(-.94,1.023,.331),.014,BRASS,6)
    rod(r,"tip",(-.945,1.023,.334),(-.91,1.023,.311),.014,CREAM,6,.003)


if __name__=="__main__":
    H.main()
