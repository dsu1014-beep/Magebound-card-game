"""Draw the chibi necromancer spell effects as single-play, transparent GIFs."""

from math import cos, pi, sin
from pathlib import Path
from random import Random

from PIL import Image, ImageDraw


SIZE = 314
SCALE = 3
FRAME_COUNT = 22
FRAME_MS = 40
CENTER = (157, 150)
INK = (57, 39, 34)
BONE = ((173, 127, 100), (241, 203, 166), (255, 232, 200))
GOLD = ((167, 79, 44), (232, 143, 69), (255, 213, 137))
MINT = ((52, 127, 93), (98, 211, 143), (202, 253, 184))
MOSS = ((74, 81, 49), (124, 142, 75), (195, 201, 119))
ASH = ((84, 78, 63), (133, 130, 101), (190, 181, 145))
PLUM = ((96, 65, 94), (158, 105, 147), (225, 170, 199))
WAX = ((123, 52, 52), (196, 82, 70), (245, 139, 99))
PARCHMENT = ((173, 116, 64), (229, 174, 104), (254, 222, 151))


def phase(t, start, end):
    return max(0, min(1, (t - start) / (end - start)))


def fade(t, start, peak, end):
    return phase(t, start, peak) * (1 - phase(t, peak, end))


def ease_out(value):
    return 1 - (1 - value) ** 2


def offset(origin, points, width, height, angle=0):
    x, y = origin
    c, s = cos(angle), sin(angle)
    return [(x + u * width * c - v * height * s, y + u * width * s + v * height * c)
            for u, v in points]


def round_corners(points, amount):
    if not amount:
        return points

    result = []
    for index, (x, y) in enumerate(points):
        previous = points[index - 1]
        following = points[(index + 1) % len(points)]
        entry = (x + (previous[0] - x) * amount, y + (previous[1] - y) * amount)
        exit_point = (x + (following[0] - x) * amount, y + (following[1] - y) * amount)
        for step in range(5):
            u = step / 4
            a, b, c = (1 - u) ** 2, 2 * u * (1 - u), u * u
            result.append((entry[0] * a + x * b + exit_point[0] * c,
                           entry[1] * a + y * b + exit_point[1] * c))
    return result


def rgba(color, alpha):
    return (*color, round(255 * max(0, min(1, alpha))))


class Cel:
    def __init__(self):
        self.image = Image.new('RGBA', (SIZE * SCALE, SIZE * SCALE))
        self.draw = ImageDraw.Draw(self.image)

    def shape(self, points, color, alpha=1, *, outline=None, width=4.6, corners=.3):
        if alpha <= 0:
            return
        path = [(round(x * SCALE), round(y * SCALE)) for x, y in round_corners(points, corners)]
        self.draw.polygon(path, fill=rgba(color, alpha))
        if outline:
            self.draw.line(path + path[:1], fill=rgba(outline, alpha),
                           width=max(1, round(width * SCALE)), joint='curve')

    def oval(self, x, y, rx, ry, color, alpha=1, *, outline=None, width=4):
        if alpha <= 0 or min(rx, ry) < .5:
            return
        box = tuple(round(v * SCALE) for v in (x - rx, y - ry, x + rx, y + ry))
        self.draw.ellipse(box, fill=rgba(color, alpha), outline=rgba(outline, alpha) if outline else None,
                          width=round(width * SCALE))

    def stroke(self, points, color, width, alpha=1):
        if alpha > 0:
            self.draw.line([(round(x * SCALE), round(y * SCALE)) for x, y in points],
                           fill=rgba(color, alpha), width=round(width * SCALE), joint='curve')

    def finish(self):
        return self.image.resize((SIZE, SIZE), Image.Resampling.LANCZOS)


def bone(art, x, y, length, width, angle, alpha=1, palette=BONE):
    if length < 2 or width < 2:
        return
    profile = [(-.42, -.58), (-.58, -.4), (-.57, -.15), (-.47, 0), (-.58, .22), (-.49, .53),
               (-.31, .56), (-.2, .25), (.22, .24), (.34, .55), (.54, .48), (.61, .19),
               (.47, 0), (.57, -.26), (.48, -.56), (.29, -.52), (.2, -.25), (-.24, -.25)]
    art.shape(offset((x, y), profile, length, width, angle), palette[0], alpha,
              outline=INK, width=min(4.6, width * .17))
    highlight = [(-.44, -.42), (-.31, -.4), (-.21, -.18), (.25, -.17), (.37, -.41),
                 (.49, -.27), (.37, -.08), (.29, .11), (-.28, .11), (-.45, .32), (-.49, .18),
                 (-.39, .02), (-.49, -.17)]
    art.shape(offset((x, y), highlight, length, width, angle), palette[1], alpha, corners=.4)
    art.shape(offset((x, y), [(-.2, -.13), (.21, -.14), (.31, -.04), (.19, .02), (-.23, .025)],
                     length, width, angle), palette[2], alpha, corners=.65)


def flame(art, x, floor, width, height, bend, alpha=1):
    if min(width, height) < 2 or alpha <= 0:
        return
    # Broad licks of flame, with a dark contour and three cel tones.
    dark = (36, 76, 55)
    body = [(-.38, .03), (-.58, -.18), (-.56, -.46), (-.42, -.65), (-.34, -.42), (-.21, -.33),
            (-.23 + bend * .2, -.66), (-.11 + bend * .64, -.93), (.03 + bend, -1.18),
            (.16 + bend * .76, -.88), (.33, -.7), (.32, -.46), (.42, -.54), (.51, -.73),
            (.56, -.48), (.62, -.27), (.53, -.05), (.31, .07), (-.12, .095)]
    art.shape(offset((x, floor), body, width, height), MINT[0], alpha, outline=dark, width=4.8, corners=.34)
    mid = [(-.36, .02), (-.45, -.19), (-.37, -.44), (-.22, -.24), (-.12, -.33), (-.1, -.58),
           (.035 + bend * .65, -.86), (.17, -.64), (.26, -.42), (.38, -.32), (.46, -.47),
           (.48, -.22), (.31, .035), (.04, .07)]
    art.shape(offset((x, floor), mid, width, height), MINT[1], alpha, corners=.37)
    center = [(-.22, .014), (-.23, -.18), (-.12, -.33), (-.05, -.24), (.02, -.47),
              (.15 + bend * .22, -.61), (.175, -.42), (.28, -.22), (.25, .03), (.05, .055)]
    art.shape(offset((x, floor), center, width, height), MINT[2], alpha, corners=.4)


def fire_wisp(art, x, y, width, height, bend, alpha):
    silhouette = [(-.54, .25), (-.48, -.1), (-.16, -.33), (.13 + bend, -.73),
                  (.33 + bend * .6, -.31), (.45, -.03), (.42, .27), (.15, .47), (-.19, .46)]
    art.shape(offset((x, y), silhouette, width, height), MINT[1], alpha,
              outline=(37, 104, 71), width=max(2, min(3.6, width * .12)), corners=.42)
    art.oval(x - width * .12, y + height * .17, width * .19, height * .19, MINT[2], alpha)


def summon_fire(art, t, plumes, seed):
    random = Random(seed)
    for index in range(6):
        start = .19 + index * .043
        age = phase(t, start, min(.98, start + .53))
        alpha = fade(t, start, start + .1, min(.98, start + .53))
        span = random.uniform(-79, 86)
        x = 157 + span * (.42 + age * .63) + sin(age * 5 + index) * 8
        y = 209 - (51 + index * 7) * age
        fire_wisp(art, x, y, (13 + index % 3 * 5) * (1 - age * .56),
                  (22 + index % 4 * 4) * (1 - age * .52), sin(age * 7 + index) * .12, alpha)
    for x, floor, width, height, onset in plumes:
        rising = phase(t, onset, onset + .31)
        falling = phase(t, onset + .46, .86)
        size = ease_out(rising) * (1 - falling * .74)
        alpha = phase(t, onset, onset + .14) * (1 - phase(t, .55, .855))
        flame(art, x, floor, width * size, height * size, sin(t * 22 + x) * .16, alpha)


def raise_skeleton(art, t):
    summon_fire(art, t, [(157, 223, 93, 112, .055)], 14)


def bone_cohort(art, t):
    summon_fire(art, t, [(115, 229, 65, 89, .03), (191, 219, 74, 109, .10)], 33)


def grave_call(art, t):
    summon_fire(art, t, [(101, 224, 55, 62, .025), (211, 221, 59, 77, .07),
                         (156, 228, 122, 136, .114)], 73)


def puff(art, x, y, size, palette, alpha, squash=.7):
    shape = [(-.65, .11), (-.54, -.18), (-.32, -.27), (-.28, -.5), (.04, -.6),
             (.29, -.5), (.31, -.3), (.54, -.31), (.68, -.11), (.69, .13), (.53, .34),
             (.28, .36), (.06, .49), (-.19, .44), (-.38, .34), (-.58, .32)]
    art.shape(offset((x, y), shape, size, size * squash), palette[0], alpha,
              outline=INK, width=min(4.4, size * .07), corners=.55)
    art.shape(offset((x, y), [(-.47, .05), (-.31, -.16), (-.15, -.18), (-.12, -.42),
                             (.1, -.45), (.27, -.23), (.48, -.2), (.55, .03),
                             (.27, .16), (.08, .26), (-.23, .27), (-.43, .19)],
                     size, size * squash), palette[1], alpha, corners=.57)
    art.oval(x - size * .03, y - size * squash * .25, size * .16, size * squash * .098, palette[2], alpha)


def chip_scatter(art, t, onset, x, y, seed, *, count=6, reach=105):
    age = phase(t, onset, min(onset + .67, .99))
    if not 0 < age < 1:
        return
    random = Random(seed)
    span = ease_out(age)
    for index in range(count):
        side = -1 if index % 2 == 0 else 1
        px = x + side * span * reach * random.uniform(.36, 1.04)
        py = y - random.uniform(32, 73) * 4 * age * (1 - age) + age ** 2 * 35
        turn = random.uniform(-pi, pi) + age * 2.2 * side
        length = random.uniform(21, 37) * (1 - age * .27)
        bone(art, px, py, length, length * .38, turn, 1 - phase(age, .64, 1))


def impact(art, t, onset, x, y, palette, seed, *, size=89, chips=5):
    amount = fade(t, onset - .025, onset + .035, onset + .28)
    if amount > 0:
        # Uneven tips read as a single snap at the point of contact.
        jagged = [(-.95, .22), (-.51, -.06), (-.86, -.51), (-.39, -.35), (-.33, -.82),
                  (-.04, -.48), (.27, -.91), (.32, -.36), (.89, -.59), (.58, -.12),
                  (1.02, .12), (.53, .36), (.48, .71), (.04, .54), (-.44, .78), (-.41, .43)]
        expanded = size * (.58 + .44 * amount)
        art.shape(offset((x, y), jagged, expanded, expanded * .77), palette[0], amount,
                  outline=INK, width=3.9, corners=.16)
        art.shape(offset((x, y), jagged, expanded * .71, expanded * .5, -.07), palette[1], amount, corners=.18)
        art.shape(offset((x, y), jagged, expanded * .36, expanded * .26, -.06), palette[2], amount, corners=.25)

    dust = phase(t, onset + .055, onset + .6)
    if 0 < dust < 1:
        for side in (-1, 1):
            puff(art, x + side * (15 + dust * 80), y + size * .32 - dust * 19,
                 size * (.31 + dust * .14), ASH, (1 - dust) ** .86)
    chip_scatter(art, t, onset, x, y + 7, seed, count=chips, reach=size * 1.28)


def swoosh(art, t, start, end, direction, palette, *, x=157, y=155, radius=102, thickness=38):
    age = phase(t, start, end)
    if not 0 < age < 1:
        return
    theta = direction + age * 2.95
    angle_length = .67 + sin(pi * age) * 1.99
    outer, inner = [], []
    for index in range(21):
        u = index / 20
        angle = theta + (u - 1) * angle_length
        depth = radius - sin(pi * u) ** .65 * thickness
        outer.append((x + cos(angle) * radius, y + sin(angle) * radius * .72))
        inner.append((x + cos(angle) * depth, y + sin(angle) * depth * .72))
    alpha = sin(pi * age) ** .4
    art.shape(outer + inner[::-1], palette[0], alpha, outline=INK, width=4.4, corners=.13)
    middle = [(a * .38 + c * .62, b * .38 + d * .62) for (a, b), (c, d) in zip(outer, inner)]
    art.shape(outer[1:-1] + middle[1:-1][::-1], palette[1], alpha, corners=.2)
    art.stroke(outer[6:17], palette[2], 7, alpha)


def undying_strike(art, t):
    swoosh(art, t, .015, .39, -2.52, BONE, thickness=45)
    impact(art, t, .205, *CENTER, GOLD, 6, size=63, chips=4)


def withering_touch(art, t):
    for index, shift in enumerate((-23, 18, 55)):
        swoosh(art, t, .04 + index * .034, .48 + index * .027, -1.89,
               MOSS, x=133 + shift, y=150 + 6 * index, radius=83, thickness=21)
    age = phase(t, .36, .91)
    if 0 < age < 1:
        for index in range(3):
            puff(art, 115 + index * 31 + age * 26, 165 + index * 10 - age * 63,
                 32 + 22 * age, MOSS, fade(t, .36, .57, .91), .8)


def bone_shield(art, t):
    growth = ease_out(phase(t, .06, .39))
    alpha = fade(t, .04, .36, .94)
    if growth <= 0:
        return
    x, y = 157, 156
    shield = [(-.58, -.48), (-.25, -.5), (.03, -.63), (.34, -.5), (.58, -.43),
              (.55, .12), (.37, .42), (0, .67), (-.38, .41), (-.57, .09)]
    art.shape(offset((x, y), shield, 111 * growth, 121 * growth), BONE[0], alpha, outline=INK, width=6)
    art.shape(offset((x - 2, y - 9), shield, 89 * growth, 99 * growth), BONE[1], alpha, corners=.38)
    bone(art, x, y - 4, 71 * growth, 25 * growth, .68, alpha)
    bone(art, x, y - 4, 71 * growth, 25 * growth, -.68, alpha)


def fading_breath(art, t):
    for index in range(6):
        start = .025 + index * .059
        end = start + .51
        drift = phase(t, start, end)
        if 0 < drift < 1:
            puff(art, 70 + index * 19 + 70 * drift, 146 + sin(index * 1.53) * 24 - drift * 29,
                 47 + drift * (35 + index * 2), MOSS if index % 2 == 0 else ASH,
                 fade(t, start, start + .12, end), .72)


def skull(art, x, y, scale, alpha):
    shell = [(-.55, -.13), (-.54, -.37), (-.32, -.52), (.02, -.56), (.36, -.48),
             (.55, -.27), (.56, -.03), (.39, .12), (.29, .17), (.28, .43),
             (.11, .46), (.08, .36), (-.06, .36), (-.09, .47), (-.27, .42), (-.29, .18), (-.46, .09)]
    art.shape(offset((x, y), shell, scale, scale), BONE[0], alpha, outline=INK, width=4.7)
    art.shape(offset((x - 2, y - 6), shell, scale * .91, scale * .83), BONE[1], alpha)
    for side in (-1, 1):
        eye = [(-.15, -.08), (.14, -.02), (.06, .1), (-.06, .135), (-.15, .055)]
        art.shape(offset((x + side * scale * .24, y - scale * .075), eye, scale, scale, -.38 * side), INK, alpha)
    art.oval(x - scale * .11, y - scale * .34, scale * .105, scale * .04, BONE[2], alpha)


def undead_resonance(art, t):
    age = phase(t, .06, .91)
    size = (55 + ease_out(age) * 42)
    skull(art, 157, 166 - 50 * age, size, fade(t, .07, .33, .89))
    for index in range(5):
        u = phase(t, .19 + index * .057, .88 + index * .023)
        if 0 < u < 1:
            x = 84 + 36 * index + sin(u * 7 + index) * 10
            y = 214 - u * (73 + index * 7)
            art.oval(x, y, 9 * (1 - u * .63), 12 * (1 - u * .63), GOLD[1], (1 - u), outline=GOLD[0], width=2.7)


def bone_spear(art, t):
    age = phase(t, .025, .32) ** 1.4
    if t < .33:
        x, y = 47 + age * 107, 217 - age * 65
        visibility = phase(t, .015, .07)
        bone(art, x - 11, y + 7, 107, 28, -.55, visibility)
        tip = [(-.47, -.28), (.18, -.39), (.62, 0), (.13, .37), (-.44, .28)]
        art.shape(offset((x + 34, y - 22), tip, 58, 46, -.55), BONE[1], visibility, outline=INK, width=4.4)
        art.stroke([(x + 26, y - 20), (x + 64, y - 36)], BONE[2], 4.2, visibility)
    impact(art, t, .31, *CENTER, GOLD, 17, size=68, chips=5)


def bone_rain(art, t):
    for index, (x, y) in enumerate(((90, 164), (121, 199), (154, 159), (193, 181), (221, 157))):
        land = .27 + index * .07
        age = phase(t, land - .24, land) ** 1.68
        if 0 < age < 1:
            bone(art, x - (1 - age) * 47, y - (1 - age) * 175, 48, 17, 1.31, 1)
        impact(art, t, land, x, y, GOLD, 23 + index, size=27, chips=1)


def soul_harvest(art, t):
    swoosh(art, t, .015, .49, -2.36, MINT, thickness=42)
    for index in range(4):
        start = .29 + index * .054
        age = phase(t, start, .95)
        x = 157 + (index - 1.5) * 26 + sin(age * 6 + index) * 17
        fire_wisp(art, x, 174 - age * 118, 22 - age * 10, 34 - age * 15, .15,
                  fade(t, start, start + .12, .95))


def corpse_burst(art, t):
    pressure = fade(t, .018, .118, .205)
    for angle in (-2.4, -.1, 1.63):
        bone(art, 157 + cos(angle) * (24 + 22 * pressure), 152 + sin(angle) * (25 + 12 * pressure),
             33 + pressure * 17, 19, angle, pressure)
    impact(art, t, .178, 157, 153, GOLD, 41, size=88, chips=7)


def bone_mending(art, t):
    age = phase(t, .045, .41)
    alpha = fade(t, .04, .39, .9)
    for side in (-1, 1):
        gap = 64 * (1 - ease_out(age)) + 29
        bone(art, 157 + side * gap, 148 - side * gap * .22, 57, 24, -.22, alpha)
    stitch = fade(t, .3, .45, .7)
    art.oval(158, 148, 17, 13, MINT[1], stitch, outline=MINT[0], width=3.1)
    for index, (dx, delay) in enumerate(((-53, .28), (21, .41), (54, .5))):
        lift = phase(t, delay, .97)
        fire_wisp(art, 157 + dx, 182 - lift * 92, 15 + index * 4, 19 + index * 6, .09,
                  fade(t, delay, delay + .11, .97))


def bone_bulwark(art, t):
    for index, (x, length, rotation) in enumerate(((97, 83, -1.22), (125, 107, -1.4),
                                                    (155, 130, -1.55), (186, 112, -1.74), (216, 91, -1.96))):
        start = .05 + index * .028
        arrive = ease_out(phase(t, start, start + .33))
        bone(art, x + (1 - arrive) * (x - 157) * 1.3, 150 + (1 - arrive) * 50,
             length, 26, rotation, fade(t, start, start + .22, .96))
    for y in (140, 173):
        strap = [(-.53, -.13), (-.24, -.37), (.2, -.38), (.51, -.04), (.5, .22),
                 (.16, .17), (-.2, .18), (-.51, .26)]
        art.shape(offset((157, y), strap, 133, 28), PARCHMENT[0], fade(t, .27, .48, .96),
                  outline=INK, width=3.5)


def boneguard(art, t):
    up = ease_out(phase(t, .05, .43))
    alpha = fade(t, .05, .42, .96)
    y = 230 - 129 * up
    bone(art, 112, y + 44, 128, 13, -pi / 2 + .039, alpha)
    wave = sin(t * 19) * 8
    unfold = ease_out(phase(t, .17, .49))
    pennant = [(0, 0), (.29, -.06), (.68, .05 + wave / 75), (1.04, .2),
               (.87, .38), (1.02, .59), (.62, .53 + wave / 155), (.33, .64), (0, .57)]
    art.shape(offset((118, y), pennant, 110 * unfold, 66), WAX[1], alpha, outline=INK, width=5.1)
    fold = [(.06, .4), (.39, .42), (.65, .3 + wave * .005), (.84, .37), (.95, .49), (.55, .46), (.12, .53)]
    art.shape(offset((118, y), fold, 110 * unfold, 66), WAX[0], alpha, corners=.4)


def soul_trade(art, t):
    for index, (dx, dy) in enumerate(((-91, 35), (82, 17), (48, -56), (-53, -68))):
        start = .06 + index * .049
        draw_in = phase(t, start, .61) ** 1.54
        px = 157 + dx * (1 - draw_in) + sin(draw_in * 4 + index) * 13
        py = 157 + dy * (1 - draw_in) - 26 * draw_in
        trail = [(-.57, .43), (-.49, .17), (-.22, -.13), (.15, -.13), (.54, -.56),
                 (.48, -.13), (.33, .14), (.16, .31), (-.14, .52)]
        art.shape(offset((px, py), trail, 45 - draw_in * 11, 46 - draw_in * 12, index * 1.1),
                  PLUM[1], fade(t, start, start + .19, .66), outline=INK, width=3.5)
    pulse = fade(t, .48, .6, .95)
    height = phase(t, .58, .94) * 68
    puff(art, 157, 141 - height, 69 - height * .59, PLUM, pulse, .81)


def crypt_seal(art, t):
    fold = ease_out(phase(t, .025, .45))
    alpha = fade(t, .025, .45, .97)
    x, y = CENTER
    for sign in (-1, 1):
        cord = [(x + sign * (87 + (1 - fold) * 45), y - 56),
                (x + sign * 46, y - 15), (x - sign * 28, y + 22), (x - sign * 67, y + 59)]
        art.stroke(cord, INK, 10, alpha)
        art.stroke(cord, PARCHMENT[0], 4.3, alpha)
    mark = ease_out(phase(t, .32, .51))
    scallops = [(-.63, -.15), (-.59, -.4), (-.29, -.52), (-.02, -.58), (.21, -.49), (.46, -.52),
                (.61, -.32), (.57, -.09), (.68, .11), (.48, .31), (.32, .51), (.07, .56),
                (-.16, .49), (-.4, .52), (-.56, .3), (-.63, .12)]
    wax_alpha = fade(t, .32, .49, .95)
    art.shape(offset((x, y), scallops, 95 * mark, 89 * mark), WAX[0], wax_alpha, outline=INK, width=5.5)
    art.shape(offset((x - 3, y - 5), scallops, 76 * mark, 63 * mark), WAX[1], wax_alpha)
    art.stroke([(141, 151), (150, 163), (157, 144), (166, 163), (176, 150)], WAX[0], 4.1,
               phase(t, .47, .58) * wax_alpha)


def grave_pact(art, t):
    open_amount = ease_out(phase(t, .055, .41))
    alpha = fade(t, .055, .42, .97)
    for side in (-1, 1):
        width = 10 + 67 * open_amount
        page = [(157, 144), (157 + side * width * .5, 123), (157 + side * width, 120),
                (157 + side * width * 1.02, 179), (157 + side * width * .41, 187), (157, 203)]
        art.shape([(x + side * 4, y + 6) for x, y in page], WAX[0], alpha, outline=INK, width=4.8)
        art.shape(page, PARCHMENT[1], alpha, outline=INK, width=3.7)
        art.shape([(157, 155), (157 + side * width * .45, 137), (157 + side * width * .84, 132),
                   (157 + side * width * .89, 153), (157 + side * width * .48, 162), (157, 179)],
                  PARCHMENT[2], alpha)
        art.stroke([(157 + side * width * .25, 169), (157 + side * width * .65, 154),
                    (157 + side * width * .8, 154)], PARCHMENT[0], 3.5, alpha)
    for index, x in enumerate((127, 154, 187)):
        age = phase(t, .3 + index * .084, .94)
        art.oval(x, 131 - age * 64, 10 * (1 - age * .54), 12 * (1 - age * .41), GOLD[2],
                 fade(t, .3 + index * .084, .5 + index * .051, .94), outline=GOLD[0], width=2.8)


def bone_march(art, t):
    swoosh(art, t + .075, .01, .36, -2.77, BONE, x=154, y=160, thickness=49)
    impact(art, t, .052, *CENTER, GOLD, 78, size=77, chips=6)


EFFECTS = {
    'raise-skeleton': raise_skeleton,
    'bone-cohort': bone_cohort,
    'undying-strike': undying_strike,
    'withering-touch': withering_touch,
    'bone-shield': bone_shield,
    'fading-breath': fading_breath,
    'undead-resonance': undead_resonance,
    'bone-spear': bone_spear,
    'bone-rain': bone_rain,
    'soul-harvest': soul_harvest,
    'corpse-burst': corpse_burst,
    'bone-mending': bone_mending,
    'bone-bulwark': bone_bulwark,
    'boneguard': boneguard,
    'grave-call': grave_call,
    'soul-trade': soul_trade,
    'crypt-seal': crypt_seal,
    'grave-pact': grave_pact,
    'bone-march': bone_march,
}


def gif_frame(image):
    # Leave palette index 255 exclusively for transparency.
    indexed = image.convert('RGB').quantize(colors=127, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    clear = image.getchannel('A').point(lambda alpha: 255 if alpha < 45 else 0)
    indexed.paste(255, (0, 0, SIZE, SIZE), clear)
    indexed.info['transparency'] = 255
    return indexed


def main():
    destination = Path(__file__).resolve().parents[1] / 'public' / 'spell-gif' / 'necromancer'
    destination.mkdir(parents=True, exist_ok=True)
    for name, draw in EFFECTS.items():
        frames = []
        for index in range(FRAME_COUNT):
            art = Cel()
            if index < FRAME_COUNT - 1:
                draw(art, index / (FRAME_COUNT - 1))
            frames.append(gif_frame(art.finish()))
        output = destination / f'{name}-v3.gif'
        frames[0].save(output, save_all=True, append_images=frames[1:], duration=FRAME_MS,
                       transparency=255, background=255, disposal=2, optimize=False)
        print(f'{output.name}: {output.stat().st_size:,} bytes')


if __name__ == '__main__':
    main()
