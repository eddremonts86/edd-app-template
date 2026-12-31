import type { Oklch } from './theme'

type Rgb = [number, number, number]

const clamp = (x: number) => Math.min(1, Math.max(0, x))
const toGamma = (x: number) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)
const toLinear = (x: number) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
const round = (x: number, digits: number) => Number(x.toFixed(digits))

/** Björn Ottosson's OKLab matrices. Channels outside 0..1 are outside sRGB. */
function oklchToSrgb({ l, c, h }: Oklch): Rgb {
  const a = c * Math.cos((h * Math.PI) / 180)
  const b = c * Math.sin((h * Math.PI) / 180)
  const long = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const medium = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const short = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    toGamma(4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short),
    toGamma(-1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short),
    toGamma(-0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short),
  ]
}

export const inSrgb = (color: Oklch) => oklchToSrgb(color).every((x) => x >= -0.002 && x <= 1.002)

/** The most vivid a colour gets at this lightness and hue while a screen can still show it. */
export function maxChroma(l: number, h: number): number {
  let [low, high] = [0, 0.4]
  for (let step = 0; step < 12; step++) {
    const c = (low + high) / 2
    if (inSrgb({ l, c, h })) low = c
    else high = c
  }
  // White and black let a trace through that nobody can see.
  return low < 0.005 ? 0 : Math.floor(low * 1000) / 1000
}

export function oklchToHex(color: Oklch): string {
  const channels = oklchToSrgb(color).map((x) =>
    Math.round(clamp(x) * 255)
      .toString(16)
      .padStart(2, '0'),
  )
  return `#${channels.join('')}`
}

export function hexToOklch(hex: string): Oklch | null {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!match) return null
  const [r, g, b] = [0, 2, 4].map((i) => toLinear(parseInt(match[1]!.slice(i, i + 2), 16) / 255))
  const long = Math.cbrt(0.4122214708 * r! + 0.5363325363 * g! + 0.0514459929 * b!)
  const medium = Math.cbrt(0.2119034982 * r! + 0.6806995451 * g! + 0.1073969566 * b!)
  const short = Math.cbrt(0.0883024619 * r! + 0.2817188376 * g! + 0.6299787005 * b!)
  const a = 1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short
  const bee = 0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short
  const c = round(Math.hypot(a, bee), 3)
  const hue = c === 0 ? 0 : ((Math.atan2(bee, a) * 180) / Math.PI + 360) % 360
  return {
    l: round(clamp(0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short), 3),
    c,
    h: round(hue, 1),
  }
}

/** What is actually seen: a see-through colour mixed into what is behind it. */
function over(color: Oklch, behind: Rgb): Rgb {
  const alpha = color.alpha ?? 1
  return oklchToSrgb(color).map((x, i) => clamp(x) * alpha + behind[i]! * (1 - alpha)) as Rgb
}

function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((x) => toLinear(clamp(x)))
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

/** WCAG contrast of `front` on `back`; `page` is what shows through `back`. */
export function contrastRatio(front: Oklch, back: Oklch, page?: Oklch): number {
  const background = over(back, page ? over(page, [1, 1, 1]) : [1, 1, 1])
  const [hi, lo] = [luminance(over(front, background)), luminance(background)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

/**
 * The nearest lightness that reaches `min` against `back`, keeping chroma and
 * hue. Null when no lightness does.
 */
export function fixLightness(front: Oklch, back: Oklch, min: number, page?: Oklch): Oklch | null {
  for (let step = 0; step <= 200; step++) {
    for (const l of [front.l - step * 0.005, front.l + step * 0.005]) {
      if (l < 0 || l > 1) continue
      const candidate = { ...front, l: round(l, 3) }
      if (contrastRatio(candidate, back, page) >= min) return candidate
    }
  }
  return null
}
