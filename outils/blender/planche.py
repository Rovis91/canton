# La planche gravée de l'accueil : le sonneur devant un gong de laiton, le quartier, les goules, et le noir où s'écrit le menu.
# Celle du village flottant (`village` en dernier) : le tireur au chapeau devant le soleil qui se couche dans l'eau, le bateau-restaurant, les noyées, le crabe.
#   python outils/blender/planche.py <dossier des rendus> <sortie>.avif [village]
# Se lance avec Python (numpy, scipy, Pillow), sans Blender. Le dossier contient les rendus de personnages.py et `grue.jpg`, la vue du jeu
# que prend aussi tirage.py ; pour le village, `village.png`, le bateau-restaurant vu au ras de l'eau. Tout le reste est calculé ici. La même entrée redonne la même image.
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as N

RENDUS, SORTIE = sys.argv[1:3]
VILLAGE = 'village' in sys.argv[3:]
L, H = 2560, 1440
g = lambda a, s: N.gaussian_filter(a, s)
Y, X = np.mgrid[0:H, 0:L].astype(np.float32)
def bruit(pas, graine, etire=1., oct=4):
    r = np.random.default_rng(graine); s = np.zeros((H, L), np.float32); t = 0
    for o in range(oct):
        p = max(pas / 2**o, 2); h, l = int(H/p)+3, int(L/p/etire)+3
        im = Image.fromarray(r.uniform(-1, 1, (h, l)).astype(np.float32)).resize((int(l*p*etire), int(h*p)), Image.BICUBIC)
        s += np.asarray(im)[:H, :L] / 2**(o*.8); t += .6/2**(o*.8)
    return np.clip(s/t, -1, 1)
lisse = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
def tailles(phase, sombre, aa=.16):  # phase en traits ; sombre 0..1 : largeur du trait
    onde = np.abs((phase % 1)*2-1)
    return np.clip((sombre - onde)/aa + .5, 0, 1) * lisse(.03, .09, sombre)
trem = bruit(70, 11); fin = bruit(9, 12, 1, 2); usure = bruit(26, 13, 1, 5)
CODES = dict(peau=(1,0,0), chemise=(0,1,0), pantalon=(0,0,1), toile=(1,1,0), oeil=(1,1,1), chiffon=(1,0,1), cheveux=(0,0,0), laiton=(1,.73,0), bois=(0,.73,1), trait=(.73,0,0))
VAL = dict(peau=1.0, chemise=.62, pantalon=.4, toile=.92, oeil=1.1, chiffon=1.1, cheveux=.05, laiton=.95, bois=.45, trait=.02)
ANG = dict(peau=(-.35,.94), chemise=(.45,.89), pantalon=(.8,.6), toile=(-.6,.8), laiton=(.3,.95))
noms = list(CODES)
def passe(nom, s, miroir):
    im = Image.open(f'{RENDUS}/{nom}-{s}.png').convert('RGBA')
    return im.transpose(Image.FLIP_LEFT_RIGHT) if miroir else im
def corps(encre, couvre, nom, x, y, h, miroir=False, pas=6.4, noir=0., pale=0., contour=1., eau=None):
    """Pose un personnage : (x, y) coin haut gauche, h hauteur de l'image. noir : à contre-jour ; pale : dans la brume ; eau : la ligne où l'eau le coupe."""
    lum, plat, rel = (passe(nom, s, miroir) for s in ('lumiere','plat','relief'))
    w = round(lum.width*h/lum.height)
    A = [np.asarray(i.resize((w, h), Image.LANCZOS if k != 1 else Image.NEAREST), np.float32)/255 for k, i in enumerate((lum, plat, rel))]
    x0, y0, x1, y1 = max(x,0), max(y,0), min(x+w,L), min(y+h,H)
    c = np.s_[y0:y1, x0:x1]; q = np.s_[y0-y:y1-y, x0-x:x1-x]
    lum, plat, rel = (a[q] for a in A)
    alpha = np.clip(lum[...,3]*1.0, 0, 1)
    if eau: alpha = alpha*np.clip(eau + 3*trem[c] + 5*np.sin(X[c]/17) - Y[c], 0, 1)
    piece = np.stack([((plat[...,:3]-np.array(CODES[n], np.float32))**2).sum(-1) for n in noms]).argmin(0)
    val = np.array([VAL[n] for n in noms], np.float32)[piece]
    t = np.clip((g(lum[...,0], .8)-.34)/.6, 0, 1)
    v = t**1.25*g(val, .8)
    v = v*(1-noir)
    nx, ny = g(rel[...,0]-.5, 2.2), g(rel[...,1]-.5, 2.2)
    if miroir: nx = -nx
    a = np.array([ANG.get(n, (.45,.89)) for n in noms], np.float32)[piece]
    base = (X[c]*a[...,0] + Y[c]*a[...,1])
    phase = (base + 46*(ny*.9 - nx*.7) + 2.2*trem[c])/pas
    d = np.clip(1-v, 0, 1)
    d1 = lisse(.12, 1.0, d)*1.06
    e = tailles(phase, d1)
    ph2 = (X[c]*a[...,1] - Y[c]*a[...,0] + 30*nx + 2*trem[c])/(pas*1.15)
    e = np.maximum(e, tailles(ph2, lisse(.62, 1.0, d)*.8))
    # Le trait : bord du corps, d'une étoffe à l'autre, et les plis francs du relief.
    k = 3 if h > 900 else 2
    bord = N.binary_dilation(alpha > .5, iterations=1) & ~N.binary_erosion(alpha > .5, iterations=k)
    joint = (N.maximum_filter(piece, 3) != N.minimum_filter(piece, 3)) & (alpha > .5)
    gx = sum(np.hypot(N.sobel(g(rel[...,i], 1.0), 0), N.sobel(g(rel[...,i], 1.0), 1)) for i in (0,1))
    pli = lisse(.42, .8, gx)
    trait = np.maximum(g((bord | joint).astype(np.float32), .7)*1.25, pli*.9)*contour
    e = np.clip(np.maximum(e, trait), 0, 1)
    e = np.where((piece == noms.index('trait')) & (alpha > .5), 1., e)
    # Les cheveux : noirs, quelques meches prises par la lumière.
    mx = nx*40 + X[c]*.55 - Y[c]*.12 + 2*trem[c]
    meche = tailles(mx/5.2, 1.02 - .62*lisse(.62, .95, g(lum[...,0], 1.)), .3)
    e = np.where((piece == noms.index('cheveux')) & (alpha > .5), meche, e)
    if pale: e = e*(1-pale)
    # un liseré de papier autour : la figure se détache du fond, comme taillée à part
    halo = np.clip(g(N.binary_dilation(alpha > .5, iterations=5 if h > 900 else 2).astype(np.float32), 1.2), 0, 1)
    encre[c] = encre[c]*(1-halo) + e*np.clip(np.maximum(alpha, bord), 0, 1)
    couvre[c] = np.maximum(couvre[c], halo)
    lait[c] = lait[c]*(1-halo) + (piece == noms.index('laiton'))*(alpha > .5)*1.
    chif[c] = chif[c]*(1-halo) + (piece == noms.index('chiffon'))*(alpha > .5)*(1-pale)

encre = np.zeros((H, L), np.float32); rouge = np.zeros((H, L), np.float32)
CX, CY, R = 850, 560, 500
r = np.hypot(X-CX, Y-CY); ang = np.arctan2(Y-CY, X-CX)
# --- le ciel : le son du gong, en ronds qui s'écartent
nuage = bruit(420, 3, 2.4, 5)
ciel = np.clip(.30 + .38*nuage + .25*lisse(R, R+900, r) - .5*np.exp(-((r-R)/70)**2), 0, 1)
encre = tailles((r + 5*trem + 16*bruit(300, 5))/11., ciel*.8)
# --- le grand gong, à l'encre rouge
if VILLAGE:  # un soleil plein, que la brume barre de plus en plus en descendant
    plein = np.clip((R-r)+.5, 0, 1)
    bas_ = lisse(CY-60, CY+R*.75, Y)
    rg = 1 - tailles((Y+4*trem)/46., bas_*.62, .06)
    rg = np.maximum(rg*(1-.5*tailles((r+3*trem)/9., .34+.2*fin, .2)*(1-bas_)), 0)
else:
    d = r/R
    ombre = .5+.5*np.cos(ang-2.4)
    plein = np.clip((R-r)+.5, 0, 1)
    rel_ = np.select([d<.2, d<.24, d<.80, d<.84, d<.94], [.55-.45*ombre, .95, .30+.42*(1-ombre)*lisse(.2,.8,d)+.18*fin*.5, .98, .45-.2*ombre], 1.)
    rg = tailles((r+2*trem)/9., np.clip(rel_ + .28, 0, 1.1), .2)
    clous = 40
    u = ((ang/(2*np.pi)*clous) % 1 - .5)*2*np.pi*R*.89/clous
    clou = np.hypot(u, r-R*.89)
    rg = np.where((d>.845)&(d<.935), np.where(clou<17, np.where(clou<12, .0, 1.), rg), rg)
rouge = np.maximum(rouge, rg*plein)
encre *= (1-np.clip((R+7-r)/3, 0, 1))
encre = np.maximum(encre, np.clip(1.6-np.abs(r-R-2)/2.2, 0, 1))
# --- le quartier : une vue du jeu, retournée pour que la grue tombe à droite du gong
im = Image.open(f'{RENDUS}/village.png').convert('RGB').resize((L, H), Image.LANCZOS) if VILLAGE else Image.open(f'{RENDUS}/grue.jpg').convert('RGB').transpose(Image.FLIP_LEFT_RIGHT).resize((L, H), Image.LANCZOS)
vj = np.asarray(im, np.float32)/255
DX = 70
vj = np.concatenate([vj[:, 1:DX+1][:, ::-1], vj[:, :L-DX]], 1)
vue = vj @ np.array([.3,.6,.1], np.float32)
grad = np.hypot(N.sobel(g(vue,1.2),0), N.sobel(g(vue,1.2),1))
clair = (g(vue, 1.2) > .40) & (grad < .16) & (Y < 700)
lab, _ = N.label(clair); garde = np.unique(lab[:560][clair[:560]]); taille = np.bincount(lab.ravel())
cielm = np.isin(lab, [k for k in garde if k and taille[k] > 60])
cielm = N.binary_dilation(cielm, iterations=1)
if VILLAGE:  # le ciel du soir n'a pas de bord franc : il est lisse et bleu ou rose, au-dessus de l'eau
    plat_ = N.uniform_filter((g(vue,1.) - g(vue,9))**2, 25).clip(0)**.5 < .012
    lab, _ = N.label(plat_ & (Y < 830)); haut_ = np.unique(lab[0]); cielm = N.binary_dilation(np.isin(lab, haut_[haut_ > 0]), iterations=13) & (grad < .10)
    cielm = N.binary_closing(cielm, iterations=6) | (Y < 20); cielm[:, :12] = cielm[:, 12:13]; cielm[:, -12:] = cielm[:, -13:-12]
ville = g((~cielm).astype(np.float32), .7)
bas = Y > 660
lo, hi = np.percentile(vue[(~cielm) & bas], [3, 97]); n = np.clip((vue-lo)/(hi-lo), 0, 1)
n = np.clip(n + 1.0*(g(n,1.)-g(n,14)), 0, 1)
prof = lisse(700, H, Y)
dv = np.clip(1-n, 0, 1)**1.1*(.60+.42*prof)
dv = np.where(bas, dv, .22+.78*dv if VILLAGE else .55+.45*dv)      # la grue, à contre-ciel
hor = 868
sol = Y > (930 if VILLAGE else 985)
ps = np.where(sol, 60*np.log(np.maximum(Y-hor,1)) + (.55*trem + .3*np.sin(X/74+Y/31) if VILLAGE else 1.2*trem), (Y + .10*X + 3*trem)/5.6)
ev = tailles(ps, dv*1.0)
ev = np.maximum(ev, tailles((X*.94+Y*.34+3*trem)/6.6, lisse(.55, 1, dv)*.75))
ev = np.maximum(ev, lisse(.25, .6, grad)*.85*(~sol))
# les joints des dalles, tels que la vue les donne
ev = np.maximum(ev, sol*lisse(.05, .16, g(vue, 7)-g(vue, 1.2))*.95)
encre = encre*(1-ville)+ev*ville; rouge = rouge*(1-ville)
# --- ceux qui viennent
couvre = np.zeros((H, L), np.float32); lait = np.zeros((H, L), np.float32); chif = np.zeros((H, L), np.float32)
base = lambda y, h: int(y-h*.955)
# Des ronds dans l'eau, autour de ce qui en sort.
def ronds(x, y, l):
    d = np.hypot((X-x)/l, (Y-y)/(l*.2)); k = np.clip((2.1-d)/.5, 0, 1)*np.clip((d-.12)/.1, 0, 1)*(Y > y-l*.16)
    e = tailles(d*4.6+.25*trem, .30+.12*fin, .2)
    encre[:] = encre*(1-.92*k)+e*.92*k
if VILLAGE:
    corps(encre, couvre, 'crabe', 850, 585, 600, pas=5.8, noir=.05, eau=985); ronds(1400, 975, 330)
    for nom, x, yb, hh, m, p, taille_eau in [('noyee-tend', 250, 1010, 330, 0, .35, .52), ('noyee-griffe', 960, 1040, 330, 0, .3, .5), ('noyee-griffe', 40, 985, 290, 0, .4, .5), ('noyee-tend', -60, 1230, 760, 0, 0, .56), ('noyee-tend', 960, 1340, 860, 1, 0, .55)]:
        y0 = int(yb-hh*taille_eau); ronds(x+hh*.5, yb, hh*.24); corps(encre, couvre, nom, x, y0, hh, bool(m), pas=5.0 if hh < 500 else 5.8, pale=p, noir=.12, eau=yb)
else:
    foule = [('goule-traine', 60, 990, 330, 0, .35), ('goule-griffe', 1210, 985, 320, 1, .35), ('brute', 330, 1000, 380, 0, .3), ('goule-bras', 1380, 1000, 350, 0, .3), ('goule-traine', 1130, 1010, 360, 1, .25), ('goule-griffe', 170, 1040, 440, 0, .15),
             ('goule-traine', 1300, 1080, 520, 1, .08), ('goule-bras', -120, 1110, 560, 1, .05), ('brute', 1080, 1130, 640, 1, 0), ('goule-griffe', 150, 1190, 720, 0, 0)]
    for nom, x, yb, hh, m, p in foule:
        corps(encre, couvre, nom, x, base(yb, hh), hh, bool(m), pas=5.0 if hh < 500 else 5.8, pale=p, noir=.12)
rouge *= (1-couvre)
# --- le sonneur
cs = np.zeros((H, L), np.float32)
if VILLAGE: corps(encre, cs, 'tireur', -90, -40, 1900, pas=6.6)
else: corps(encre, cs, 'sonneur', 60, -95, 1720, pas=6.6)
rouge *= (1-cs)
GX, GY, GR = 1173, 433, 146
gd = np.hypot(X-GX, (Y-GY))/GR
rond = np.where(gd < .24, .25, np.where(gd < .30, .95, np.where(gd < .74, .34+.3*np.clip((X-GX+Y-GY)/GR, -.6, 1), np.where(gd < .80, .95, .2))))
if not VILLAGE: encre = np.maximum(encre, tailles((gd*GR+1.2*trem)/6.2, rond)*lait*(gd < .93))
rouge = np.maximum(rouge, lait)
# --- la planche s'assombrit vers le menu : les tailles grossissent jusqu'au noir
f = lisse(1420, 1800, X + 60*bruit(160, 21) )
entaille = tailles((Y + .16*X + 6*trem)/8.6, f*1.5, .22)
encre = np.maximum(encre, entaille); encre = np.where(X > 1830, 1., encre)
rouge *= (1-entaille); rouge = np.where(X > 1830, 0, rouge)
# --- l'encre manque par endroits, jamais sur le visage
loin = 1-np.exp(-((X-(720 if VILLAGE else 800))**2+(Y-(690 if VILLAGE else 400))**2)/210**2)
manque = np.clip((usure-.74)*22, 0, 1)*(1-lisse(1450, 1700, X))*(loin > .5)
encre = encre*(1-manque); rouge = rouge*(1-.85*np.clip((bruit(14, 31, 1, 4)-.62)*12, 0, 1))
papier = np.array([0xd8,0xcf,0xb6], np.float32)/255*(1+.035*bruit(500, 41)+.02*bruit(5, 42, 3, 2))[...,None]
rgb = papier*(1-rouge[...,None]) + np.array([0xb8,0x4a,0x24] if VILLAGE else [0xb8,0x80,0x2a], np.float32)/255*rouge[...,None]
rgb = rgb*(1-chif[...,None]) + np.array([0xc4,0x4a,0x18], np.float32)/255*chif[...,None]
rgb = rgb*(1-encre[...,None]) + np.array([0x16,0x19,0x1a], np.float32)/255*encre[...,None]
Image.fromarray((np.clip(rgb, 0, 1)*255).astype(np.uint8)).save(SORTIE, 'AVIF', quality=50, speed=4)
