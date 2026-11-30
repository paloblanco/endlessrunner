import os
import pathlib
G = str(pathlib.Path(__file__).resolve().parent.parent)
os.makedirs(G+"/tiles", exist_ok=True); os.makedirs(G+"/vox", exist_ok=True); os.makedirs(G+"/sfx", exist_ok=True); os.makedirs(G+"/maps", exist_ok=True)
C = "0123456789abcdefghijklmnopqrstuv"
def ch(n): return C[n]
BAYER = [[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]]
WALL = 17; LIT = 10; WARM = 23; OFF = 1

def face(rows): return "\n".join("".join(ch(v) for v in r) for r in rows)

def windows(pattern):
    # pattern: 2x2 list of window colors (top-left, top-right, bottom-left, bottom-right)
    f = [[WALL]*8 for _ in range(8)]
    spots = [(1,1),(1,5),(5,1),(5,5)]
    for (r,c),col in zip(spots, pattern):
        for dr in (0,1):
            for dc in (0,1):
                f[r+dr][c+dc] = col
        if col != OFF: f[r][c] = WARM if col == LIT else col   # a little glint
    return f

def tile(n, name, top, side, bottom=None):
    s = f"name {name}\ntop\n{face(top)}\nside\n{face(side)}\n"
    if bottom: s += f"bottom\n{face(bottom)}\n"
    open(f"{G}/tiles/{n:02d}-{name}.txt","w").write(s)

roof_top = [[1 if (x*5+y*3)%7==0 else (21 if (x+y*2)%11==0 else 17) for x in range(8)] for y in range(8)]
dark = [[WALL]*8 for _ in range(8)]

# 1 roof: neon rim on top, neon stripe on the side above windows
side_roof = windows([LIT,OFF,OFF,LIT]); side_roof[0] = [14]*8
tile(1, "roof", roof_top, side_roof, dark)
tile(2, "wall-lit", dark, windows([LIT,LIT,OFF,LIT]), dark)
tile(3, "wall-dim", dark, windows([OFF,OFF,LIT,OFF]), dark)
# 4 base: the wall fading down into the orange sky
ramp = [17, 2, 24, 25, 9]
fade = []
for y in range(8):
    t = y/7*(len(ramp)-1)
    lo = int(t); fr = t-lo
    row=[]
    for x in range(8):
        hi = min(lo+1, len(ramp)-1)
        row.append(ramp[hi] if BAYER[y%4][x%4]/16 < fr else ramp[lo])
    fade.append(row)
fade[0] = windows([OFF,LIT,OFF,OFF])[2]  # bottom window row bleeds into the top of the fade
tile(4, "base-fade", dark, fade, [[9]*8 for _ in range(8)])
# 5 rooftop box (ac unit / vent)
ac_top = [[5]*8 for _ in range(8)]
for y in range(8):
    for x in range(8):
        if (x-3.5)**2+(y-3.5)**2 < 7: ac_top[y][x] = 0 if (x+y)%2 else 1
ac_side = [[5 if y%2 else 6 for x in range(8)] for y in range(8)]
ac_side[0] = [12]*8   # a thin cyan light on its top edge
tile(5, "ac-unit", ac_top, ac_side, ac_side)

# ---------- vox: the runner ----------
# colors: hair e(14), skin f(15), jacket c(12), pants 1, shoes 7, belt 0
def vox(n, name, parts):
    g = [[["."]*8 for _ in range(8)] for _ in range(8)]  # g[y][z][x]
    for (x0,x1,y0,y1,z0,z1,c) in parts:
        for y in range(y0,y1+1):
            for z in range(z0,z1+1):
                for x in range(x0,x1+1): g[y][z][x] = ch(c)
    s = f"name {name}\npivot 4 0 4\n"
    for y in range(8):
        s += f"y{y}\n" + "\n".join("".join(r) for r in g[y]) + "\n"
    open(f"{G}/vox/{n:02d}-{name}.txt","w").write(s)

body = [
    (2,5,3,5,3,4,12),   # jacket
    (2,5,3,3,3,4,0),    # belt line
    (3,4,6,7,3,4,15),   # head
    (3,4,7,7,2,4,14),   # hair on top/back
    (3,4,6,6,2,2,14),
    (2,5,5,5,3,4,12),
]
# run frame a: left leg forward, right back; arms opposite
run_a = body + [
    (2,3,1,2,4,5,1),(2,3,0,0,5,6,7),      # left leg forward
    (4,5,1,2,2,3,1),(4,5,0,0,1,2,7),      # right leg back
    (1,1,3,5,2,3,12),(6,6,3,5,4,5,12),    # arms
]
run_b = body + [
    (4,5,1,2,4,5,1),(4,5,0,0,5,6,7),
    (2,3,1,2,2,3,1),(2,3,0,0,1,2,7),
    (6,6,3,5,2,3,12),(1,1,3,5,4,5,12),
]
jump = body + [
    (2,3,1,2,4,5,1),(2,3,1,1,6,6,7),      # knee tucked forward
    (4,5,0,2,3,3,1),(4,5,0,0,2,2,7),      # trailing leg
    (1,1,4,6,3,4,12),(6,6,4,6,3,4,12),    # arms up
]
vox(0,"run-a",run_a); vox(1,"run-b",run_b); vox(2,"jump",jump)

# ---------- sfx ----------
def sfx(n,name,speed,notes):
    s=f"name {name}\nspeed {speed} loop 0 0\n# pitch wave volume effect\n"+"\n".join(" ".join(map(str,nt)) for nt in notes)+"\n"
    open(f"{G}/sfx/{n:02d}-{name}.txt","w").write(s)
sfx(0,"jump",2,[(24,3,5,1),(31,3,5,1),(36,3,4,1),(40,3,2,5)])
sfx(1,"land",2,[(14,6,4,0),(10,6,2,5)])
sfx(2,"fall",6,[(36,2,6,1),(30,2,6,1),(24,2,5,1),(18,2,5,1),(12,2,4,1),(6,2,3,5)])
sfx(3,"step",1,[(8,6,1,5)])
sfx(4,"start",3,[(29,4,5,0),(33,4,5,0),(36,4,5,0),(41,4,5,5)])

# ---------- drone + shadow ----------
drone = [
    (2,5,2,3,2,5,5),      # body
    (3,4,1,1,3,4,0),      # camera pod underneath
    (3,4,1,1,5,5,8),      # red eye at the front of the pod
    (2,2,4,4,3,3,8),      # siren lights on top: red left...
    (5,5,4,4,3,3,12),     # ...blue right (swapped with pal to flash)
    (0,1,3,3,0,1,1),(6,7,3,3,0,1,1),(0,1,3,3,6,7,1),(6,7,3,3,6,7,1),   # arms
    (0,1,4,4,0,1,6),(6,7,4,4,0,1,6),(0,1,4,4,6,7,6),(6,7,4,4,6,7,6),   # rotors
]
vox(3,"drone",drone)
# shadow: a flat round disc, one voxel thick, squashed further when drawn
disc = []
for z in range(8):
    for x in range(8):
        if (x-3.5)**2+(z-3.5)**2 <= 13: disc.append((x,x,0,0,z,z,10))   # yellow, drawn see-through
vox(4,"shadow",disc)
sfx(5,"siren",4,[(40,1,2,1),(46,1,2,1),(40,1,2,1),(46,1,1,5)])
sfx(6,"busted",5,[(30,4,6,0),(30,4,0,0),(30,4,6,0),(24,4,6,5)])

# ---------- neon police trooper ----------
# navy armor with cyan neon stripes, black helmet with a cyan visor, red/blue shoulder lights
cop = [
    (2,5,3,5,3,4,28),     # torso: bright police blue
    (2,5,4,4,3,4,12),     # neon chest stripe
    (3,4,6,7,3,4,0),      # helmet
    (3,4,6,6,5,5,7),      # visor (front)
    (3,4,7,7,3,4,1),
    (2,2,5,5,3,3,8),(5,5,5,5,3,3,12),   # shoulder lights
]
cop_a = cop + [(2,3,0,2,4,5,1),(4,5,0,2,2,3,1),(2,3,0,0,5,5,12),(4,5,0,0,2,2,12),(1,1,3,5,2,3,28),(6,6,3,5,4,5,28)]
cop_b = cop + [(4,5,0,2,4,5,1),(2,3,0,2,2,3,1),(4,5,0,0,5,5,12),(2,3,0,0,2,2,12),(6,6,3,5,2,3,28),(1,1,3,5,4,5,28)]
cop_grab = cop + [(2,3,0,2,3,4,1),(4,5,0,2,3,4,1),(2,5,0,0,3,4,12),
                  (1,1,4,4,4,7,28),(6,6,4,4,4,7,28),(1,1,4,4,7,7,12),(6,6,4,4,7,7,12)]   # arms out front
vox(5,"cop-a",cop_a); vox(6,"cop-b",cop_b); vox(7,"cop-grab",cop_grab)
sfx(7,"grab",2,[(20,7,6,2),(32,7,5,2),(20,7,5,2),(32,7,4,2),(20,7,3,5)])
sfx(8,"knock",3,[(28,6,7,3),(20,2,6,1),(12,2,5,1),(6,2,3,5)])

# ---------- 6: metal deck for the swinging platform ----------
deck_top = [[6 if (x % 4 == 0 or y % 4 == 0) else 5 for x in range(8)] for y in range(8)]
for (x, y) in [(1,1),(2,1),(1,2),(5,5),(6,5),(5,6)]: deck_top[y][x] = 21      # worn patches
for (x, y) in [(0,0),(4,0),(0,4),(4,4)]: deck_top[y][x] = 7                   # rivets
deck_side = [[10 if (x + y) % 4 < 2 else 0 for x in range(8)] for y in range(8)]   # hazard stripes
deck_side[0] = [5]*8; deck_side[7] = [5]*8
tile(6, "metal-deck", deck_top, deck_side, [[5]*8 for _ in range(8)])

# ---------- glass tower interior: 7 carpet, 8 office wall, 9 ceiling ----------
lit_side = windows([LIT, LIT, OFF, LIT])        # outside faces look like any building
carpet = [[18 if (x + y) % 2 else 2 for x in range(8)] for y in range(8)]
for i in range(8): carpet[i][i] = 24; carpet[i][7 - i] = 24      # a diamond weave
tile(7, "carpet", carpet, lit_side, dark)
office = [[22 if y < 6 else 21 for x in range(8)] for y in range(8)]   # pale wall, dark baseboard
office[2][2:6] = [12, 28, 28, 12]; office[3][2:6] = [28, 12, 12, 28]   # a framed neon print
tile(8, "office-wall", office, office, office)
ceil = [[6 if (x % 4 and y % 4) else 5 for x in range(8)] for y in range(8)]
for x in range(1, 7): ceil[2][x] = 7; ceil[5][x] = 7                 # strip lights
tile(9, "ceiling", dark, lit_side, ceil)

# ---------- 8: a pane of glass (one voxel thick, scaled to the window) ----------
pane = []
for y in range(8):
    for x in range(8):
        c = 7 if (x + y) in (5, 6, 11) else 12               # two diagonal glints
        pane.append((x, x, y, y, 4, 4, c))
vox(8, "glass", pane)
# the shatter: a loud crack then a long tinkle, played on two channels at once (with "glass-crack") to be louder
sfx(22, "glass", 5, [(63, 6, 7, 0), (60, 6, 7, 0), (57, 6, 7, 5), (61, 6, 7, 5), (55, 6, 6, 5), (59, 6, 6, 5),
                     (52, 6, 5, 5), (57, 6, 5, 5), (50, 6, 4, 5), (54, 6, 3, 5), (48, 6, 2, 5), (52, 6, 1, 5)])
sfx(23, "glass-crack", 3, [(40, 6, 7, 3), (44, 6, 7, 3), (36, 6, 6, 5), (62, 4, 4, 5), (58, 4, 3, 5), (63, 4, 2, 5)])
