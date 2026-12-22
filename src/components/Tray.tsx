import { useId, type ReactNode } from 'react'
import type { MealId } from '../../shared/config.ts'
import type { Dish, Menu } from '../../shared/types.ts'

// Le plateau vu de dessus, dessiné à partir du nom des plats.
// Le hasard est tiré du nom : un même plat a toujours la même allure.

type Rand = () => number
function rand(seed: string): Rand {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return () => {
    h = (h + 0x6d2b79f5) | 0
    let t = Math.imul(h ^ (h >>> 15), 1 | h)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const f = (n: number) => Math.round(n * 10) / 10
const pick = <T,>(r: Rand, a: T[]) => a[Math.floor(r() * a.length)]

/** n points répartis régulièrement dans une ellipse. */
function scatter(r: Rand, n: number, rx: number, ry: number) {
  return Array.from({ length: n }, (_, i) => {
    const d = Math.sqrt((i + 0.5) / n), a = i * 2.39996 + r() * 0.7
    return { x: f(Math.cos(a) * d * rx), y: f(Math.sin(a) * d * ry), a: f(r() * 360) }
  })
}
const Pile = ({ rx, ry, fill }: { rx: number; ry: number; fill: string }) => <><ellipse cx="1" cy="4" rx={rx + 3} ry={ry + 2} fill="#1c2747" opacity=".1" /><ellipse rx={rx + 3} ry={ry + 2} fill={fill} /></>

const sticks = (r: Rand, n: number, rx: number, ry: number, colors: string[], len: number, w: number) =>
  scatter(r, n, rx, ry).map((p, i) => <rect key={i} x={-len / 2} y={-w / 2} width={len} height={w} rx={w / 2} fill={pick(r, colors)} transform={`translate(${p.x} ${p.y}) rotate(${p.a})`} />)
const dots = (r: Rand, n: number, rx: number, ry: number, colors: string[], size: number) =>
  scatter(r, n, rx, ry).map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={f(size * (0.8 + r() * 0.4))} fill={pick(r, colors)} />)
const dices = (r: Rand, n: number, rx: number, ry: number, colors: string[], s: number) =>
  scatter(r, n, rx, ry).map((p, i) => <rect key={i} x={-s / 2} y={-s / 2} width={s} height={s} rx={s * 0.25} fill={pick(r, colors)} transform={`translate(${p.x} ${p.y}) rotate(${p.a})`} />)
const leaves = (r: Rand, rx: number, ry: number, colors = ['#5fae4b', '#7cc45e', '#3f8f3d', '#97d274']) =>
  scatter(r, 17, rx * 0.8, ry * 0.8).reverse().map((p, i) => (
    <g key={i} transform={`translate(${p.x} ${p.y}) rotate(${p.a})`}>
      <path d="M-17 0C-9-13 9-13 17 0 9 13-9 13-17 0Z" fill={pick(r, colors)} /><path d="M-12 0H12" stroke="#fff" strokeOpacity=".4" strokeWidth="1.6" strokeLinecap="round" />
    </g>
  ))
const rounds = (r: Rand, n: number, rx: number, ry: number, size: number, fill: string, rim: string, core?: string) =>
  scatter(r, n, rx, ry).reverse().map((p, i) => (
    <g key={i} transform={`translate(${p.x} ${p.y})`}><circle cy="1.5" r={size} fill="#1c2747" opacity=".12" /><circle r={size} fill={fill} stroke={rim} strokeWidth="2.6" />{core && <circle r={size * 0.45} fill={core} />}</g>
  ))
const liquid = (R: number, color: string, swirl: string) => (
  <><circle r={R} fill={color} /><path d={`M${-R * 0.5} ${R * 0.1}C${-R * 0.4} ${-R * 0.6} ${R * 0.5} ${-R * 0.6} ${R * 0.45} 0S${-R * 0.2} ${R * 0.5} ${-R * 0.15} ${R * 0.05} ${R * 0.15} ${-R * 0.15} ${R * 0.12} ${R * 0.08}`} fill="none" stroke={swirl} strokeWidth={R * 0.11} strokeLinecap="round" /></>
)
const stew = (r: Rand, rx: number, ry: number, sauce: string, bits: string[], size = 9) => <><Pile rx={rx} ry={ry} fill={sauce} />{scatter(r, 13, rx * 0.78, ry * 0.78).map((p, i) => <rect key={i} x={-size} y={-size * 0.75} width={size * 2} height={size * 1.5} rx={size * 0.6} fill={pick(r, bits)} transform={`translate(${p.x} ${p.y}) rotate(${p.a})`} />)}</>
const slab = (r: Rand, top: string, spots: string[], edge: string) => (
  <g transform="rotate(-7)"><rect x="-36" y="-37" width="74" height="84" rx="9" fill="#1c2747" opacity=".12" /><rect x="-37" y="-34" width="74" height="78" rx="8" fill={edge} /><rect x="-37" y="-42" width="74" height="78" rx="8" fill={top} />
    {scatter(r, 16, 29, 31).map((p, i) => <ellipse key={i} cx={p.x} cy={p.y - 3} rx={f(3 + r() * 5)} ry={f(2 + r() * 3)} fill={pick(r, spots)} transform={`rotate(${p.a} ${p.x} ${p.y - 3})`} />)}</g>
)

type Rule = [RegExp, (r: Rand) => ReactNode]
const find = (rules: Rule[], name: string) => (rules.find(([re]) => re.test(name)) ?? rules.at(-1)!)[1](rand(name))

/** Entrées, dans un bol de rayon 40. */
const STARTERS: Rule[] = [
  [/potiron/i, () => liquid(41, '#f0963a', '#fde3bd')],
  [/tomate/i, () => liquid(41, '#dd4b36', '#f9c6b4')],
  [/soupe|velouté/i, (r) => <>{liquid(41, '#9dbb5a', '#e0ebc0')}{dices(r, 7, 26, 26, ['#ef8f3c', '#5c9440'], 7)}</>],
  [/carotte/i, (r) => sticks(r, 95, 34, 34, ['#f28a2e', '#f7a24a', '#e67620'], 17, 3.2)],
  [/chou rouge/i, (r) => <>{sticks(r, 85, 34, 34, ['#8d3a86', '#a9559f', '#722c70'], 17, 3.4)}{dices(r, 6, 24, 24, ['#f3e7a8'], 8)}</>],
  [/céleri/i, (r) => <>{sticks(r, 95, 34, 34, ['#f5ecc9', '#ece0b0', '#fbf6df'], 17, 3.2)}{dots(r, 9, 26, 26, ['#6fa84a'], 2)}</>],
  [/betterave/i, (r) => dices(r, 46, 34, 34, ['#9c1f4d', '#b52d5e', '#821640'], 12)],
  [/macédoine/i, (r) => <><circle r="38" fill="#f7efcf" />{dices(r, 26, 33, 33, ['#f28a2e', '#f7f0d4', '#e9dfae'], 9)}{dots(r, 18, 33, 33, ['#6db044'], 4.4)}</>],
  [/concombre/i, (r) => <><circle r="38" fill="#f4f7e6" />{rounds(r, 11, 26, 26, 11, '#dff0b8', '#4b9440', '#c9e59a')}</>],
  [/radis/i, (r) => <>{rounds(r, 12, 27, 27, 10, '#fdf6f8', '#dc3566')}</>],
  [/taboulé/i, (r) => <><circle r="38" fill="#ecd592" />{dots(r, 90, 36, 36, ['#f3e0a6', '#dfc375'], 2.6)}{dices(r, 9, 29, 29, ['#dd4b36', '#6cab49'], 7)}</>],
  [/lentilles/i, (r) => <><circle r="38" fill="#7f6640" />{dots(r, 80, 35, 35, ['#8f7449', '#6d5634', '#a38757'], 4)}{dices(r, 6, 26, 26, ['#f28a2e'], 7)}</>],
  [/haricots blancs/i, (r) => <><circle r="38" fill="#eadfc0" />{sticks(r, 34, 32, 32, ['#fbf5e4', '#f3e8cb'], 14, 8)}{dices(r, 7, 26, 26, ['#dd4b36', '#6cab49'], 6)}</>],
  [/pâtes/i, (r) => <><circle r="38" fill="#f1d483" />{sticks(r, 36, 32, 32, ['#f8e09a', '#eecb70'], 15, 7)}{dices(r, 9, 28, 28, ['#dd4b36', '#6cab49'], 8)}</>],
  [/pâté/i, (r) => <><g transform="rotate(-12)"><rect x="-27" y="-20" width="54" height="42" rx="7" fill="#a8654e" /><rect x="-27" y="-24" width="54" height="42" rx="7" fill="#c98770" />{dots(r, 14, 22, 16, ['#e6b9a3', '#a8654e'], 2.6)}</g>{[0, 1].map((i) => <ellipse key={i} cx={-6 + i * 13} cy="28" rx="7" ry="4" fill="#7fae3f" />)}</>],
  [/endive/i, (r) => <>{leaves(r, 34, 34, ['#eef0bf', '#dfe89c', '#f7f6db'])}{dots(r, 7, 24, 24, ['#a5703c'], 4.4)}</>],
  [/./, (r) => leaves(r, 34, 34)],
]
/** Plats, dans une ellipse d'environ 40 × 48. */
const MAINS: Rule[] = [
  [/lasagne/i, (r) => slab(r, '#ecb04c', ['#d97c2e', '#f8d88c', '#c65330'], '#c4512e')],
  [/parmentier|brandade/i, (r) => slab(r, '#f3d37c', ['#e2ab4a', '#fae7ab', '#d6963a'], '#c98d4b')],
  [/pizza/i, (r) => <>{[-1, 1].map((s) => <g key={s} transform={`translate(${s * 19} ${s * 5}) rotate(${s * 12})`}><path d="M-21-34Q0-44 21-34L2 40Q0 43-2 40Z" fill="#d9964a" /><path d="M-17-29Q0-37 17-29L1 34H-1Z" fill="#f3c65a" />{[[-6, -18], [7, -14], [0, -2], [1, 13]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 2 ? 4 : 5} fill={pick(r, ['#d8432f', '#5b9a42', '#7d3f79'])} />)}</g>)}</>],
  [/colin/i, () => <Fish pink={false} />],
  [/saumon/i, () => <Fish pink />],
  [/saucisse/i, () => <>{[-1, 1].map((s) => <g key={s} transform={`translate(${s * 15} ${s * 4}) rotate(${78 + s * 6})`}><rect x="-41" y="-10" width="84" height="25" rx="12.5" fill="#1c2747" opacity=".12" /><rect x="-42" y="-13" width="84" height="25" rx="12.5" fill="#b35a35" /><path d="M-31-6H26" stroke="#dd9468" strokeWidth="4" strokeLinecap="round" />{[-20, 0, 20].map((x) => <path key={x} d={`M${x} 9l7-13`} stroke="#7d3719" strokeWidth="2.6" strokeLinecap="round" />)}</g>)}</>],
  [/omelette/i, (r) => <g transform="rotate(-62)"><path d="M-46 14C-46-36 46-36 46 14 30 26-30 26-46 14Z" fill="#dfa52f" /><path d="M-46 9C-46-38 46-38 46 9 30 20-30 20-46 9Z" fill="#fbd158" />{scatter(r, 13, 32, 13).map((p, i) => <circle key={i} cx={p.x} cy={p.y - 6} r="2.3" fill="#5f9b3e" />)}</g>],
  [/poulet/i, () => <g transform="rotate(-38)"><rect x="24" y="-5" width="32" height="10" rx="5" fill="#f6ead2" /><circle cx="55" cy="-5" r="6.5" fill="#f6ead2" /><circle cx="55" cy="5" r="6.5" fill="#f6ead2" /><path d="M-40 2C-42-32 8-36 32-8 36-3 36 5 32 9 8 38-38 34-40 2Z" fill="#c77a2f" /><path d="M-28-6C-24-22 0-23 14-11" fill="none" stroke="#eeb062" strokeWidth="6" strokeLinecap="round" /></g>],
  [/rôti/i, () => <>{[24, 2, -20].map((y, i) => <g key={y} transform={`translate(${i * 3 - 2} ${y}) rotate(-10)`}><ellipse cy="3" rx="36" ry="21" fill="#1c2747" opacity=".13" /><ellipse rx="36" ry="20" fill="#b9764f" /><ellipse rx="31" ry="16" fill="#f0c8ad" /><path d="M-16-3Q0-9 16-2" fill="none" stroke="#dfa787" strokeWidth="3" strokeLinecap="round" /></g>)}</>],
  [/bœuf/i, (r) => <>{stew(r, 40, 49, '#6e2f22', ['#8c4a34', '#7a3c29'], 11)}{rounds(r, 4, 26, 32, 7, '#f28a2e', '#dc7420')}</>],
  [/dahl/i, (r) => <><Pile rx={40} ry={49} fill="#e39a35" />{dots(r, 85, 38, 46, ['#f0ae4b', '#d68827', '#f6c26d'], 3.8)}{leaves(r, 9, 9, ['#4f9440'])}</>],
  [/chili/i, (r) => <><Pile rx={40} ry={49} fill="#b03a27" />{sticks(r, 28, 36, 43, ['#6d2418', '#7f2d1e'], 14, 9)}{dots(r, 18, 34, 41, ['#f7cf4e'], 4)}</>],
  [/couscous/i, (r) => <>{stew(r, 40, 49, '#dd8a3c', ['#f28a2e', '#76ab45', '#f4d58c'], 8)}{dots(r, 14, 32, 40, ['#f0d79b'], 5)}</>],
  [/blanquette/i, (r) => <>{stew(r, 40, 49, '#f6e8c4', ['#e2bd98', '#d8ae87'], 11)}{rounds(r, 4, 26, 32, 7, '#f28a2e', '#dc7420')}</>],
  [/./, (r) => stew(r, 40, 49, '#e2b355', ['#f0d2a6', '#e6bf8c'], 11)],
]
function Fish({ pink }: { pink: boolean }) {
  const [body, line, dark] = pink ? ['#f59b7c', '#fbc9b4', '#dd7a5a'] : ['#fbf4e4', '#e5d8ba', '#dccba6']
  return (
    <g transform="rotate(-64)"><path d="M-48 6C-34-20 26-28 50-7 54 0 52 10 45 14 18 30-32 28-48 6Z" fill={dark} /><path d="M-48 1C-34-25 26-33 50-12 54-5 52 5 45 9 18 25-32 23-48 1Z" fill={body} />
      {[-24, -8, 8, 24].map((x) => <path key={x} d={`M${x}-15q9 14 0 27`} fill="none" stroke={line} strokeWidth="3.4" strokeLinecap="round" />)}
      <g transform="translate(8 25)"><circle r="13" fill="#f4c92f" /><circle r="10" fill="#fdeb9a" />{[0, 60, 120].map((a) => <path key={a} d="M-9 0H9" stroke="#f4c92f" strokeWidth="2" transform={`rotate(${a})`} />)}</g></g>
  )
}
/** Accompagnements, dans une ellipse d'environ 34 × 46. */
const SIDES: Rule[] = [
  [/riz/i, (r) => <><Pile rx={33} ry={46} fill="#f1e9d3" />{sticks(r, 105, 32, 45, ['#fffdf5', '#f9f2df', '#e9dfc4'], 9, 3.6)}</>],
  [/semoule/i, (r) => <><Pile rx={33} ry={46} fill="#ecd08a" />{dots(r, 130, 33, 45, ['#f5e0a4', '#dfbf72', '#f0d692'], 2.5)}</>],
  [/purée/i, () => <><Pile rx={33} ry={46} fill="#f6dd8e" /><path d="M-20-22C-4-40 24-26 15-8S-22 2-16 18 18 34 21 14" fill="none" stroke="#fcecb8" strokeWidth="9" strokeLinecap="round" /></>],
  [/haricots verts/i, (r) => <>{sticks(r, 38, 25, 38, ['#4f9a3f', '#6bb450', '#3d8234'], 40, 5.4)}</>],
  [/lentilles/i, (r) => <><Pile rx={33} ry={46} fill="#6f6a3a" />{dots(r, 95, 32, 45, ['#85804a', '#5c582d', '#99935a'], 3.9)}</>],
  [/coquillettes/i, (r) => <><Pile rx={33} ry={46} fill="#edc767" />{scatter(r, 32, 28, 41).map((p, i) => <path key={i} d="M-6 3A7 7 0 0 1 6 3" fill="none" stroke={pick(r, ['#fbe29a', '#f5d581', '#e8bd57'])} strokeWidth="6" strokeLinecap="round" transform={`translate(${p.x} ${p.y}) rotate(${p.a})`} />)}</>],
  [/ratatouille/i, (r) => <><Pile rx={33} ry={46} fill="#cf5130" />{dices(r, 42, 31, 44, ['#6da246', '#e2603a', '#6c3a6b', '#f0b53d'], 11)}</>],
  [/chou-fleur/i, (r) => <><Pile rx={33} ry={46} fill="#eeca72" />{dots(r, 22, 28, 40, ['#fdf5dc', '#f8e9bd', '#e5b04c'], 8)}</>],
  [/épinards/i, (r) => <><Pile rx={33} ry={46} fill="#3f7a3a" />{leaves(r, 30, 42, ['#3b7236', '#4d8c44', '#2f632d'])}<path d="M-12-20Q12-10-4 8T8 28" fill="none" stroke="#f3f3e2" strokeWidth="5" strokeLinecap="round" opacity=".85" /></>],
  [/./, (r) => <>{leaves(r, 34, 46)}</>],
]
const wedge = (top: string, side: string, extra?: ReactNode) => <g transform="rotate(-18)"><path d="M-22 13L20-13Q26 0 21 17Z" fill="#1c2747" opacity=".12" transform="translate(1 4)" /><path d="M-23 9V15L21 19V12Z" fill={side} /><path d="M-23 9L18-16Q26-2 21 13Z" fill={top} />{extra}</g>
/** Laitages, dans une coupelle de rayon 27. */
const DAIRY: Rule[] = [
  [/bleu/i, (r) => wedge('#fbf3dc', '#e6d7ae', scatter(r, 9, 11, 7).map((p, i) => <circle key={i} cx={p.x + 7} cy={p.y + 2} r={f(1.2 + r() * 1.6)} fill="#5c7fa8" />))],
  [/emmental|comté/i, (r) => wedge('#fbd75f', '#e3b63c', scatter(r, 5, 11, 7).map((p, i) => <circle key={i} cx={p.x + 7} cy={p.y + 2} r={f(1.6 + r() * 2)} fill="#e3b63c" />))],
  [/camembert|nectaire/i, () => wedge('#fdf6e2', '#e9dcb6', <path d="M18-16Q26-2 21 13" fill="none" stroke="#cdbb8f" strokeWidth="3" />)],
  [/tomme|cantal/i, () => wedge('#f6d987', '#dcb75c', <path d="M18-16Q26-2 21 13" fill="none" stroke="#9c8054" strokeWidth="4" />)],
  [/./, (r) => { const c = pick(r, ['#4f8fd6', '#e36a86', '#57ab6d']); return <><circle r="24" fill={c} /><circle r="19.5" fill="#fffdf8" /><path d="M-9 2C-7-9 9-9 8 1S-3 7-2 1" fill="none" stroke="#ece4d4" strokeWidth="3.6" strokeLinecap="round" /></> }],
]
const fruit = (body: string, light: string, leaf = true) => <><circle cy="4" r="25" fill="#1c2747" opacity=".12" /><circle r="25" fill={body} /><path d="M-15-7A17 17 0 0 1-3-16" fill="none" stroke={light} strokeWidth="5" strokeLinecap="round" />{leaf && <><path d="M1-6Q2-16 7-20" fill="none" stroke="#6b4226" strokeWidth="3.4" strokeLinecap="round" /><path d="M7-15Q18-23 23-12 13-7 7-15Z" fill="#5fae4b" /></>}</>
/** Desserts, dans une assiette de rayon 38. */
const DESSERTS: Rule[] = [
  [/compote/i, () => liquid(37, '#edc163', '#f8dfa0')],
  [/chocolat/i, () => liquid(37, '#6b3d26', '#9a6242')],
  [/tarte/i, () => <g transform="translate(-3 2) rotate(-14)"><path d="M-32 0L22-27Q34 0 22 27Z" fill="#1c2747" opacity=".12" transform="translate(0 5)" /><path d="M-32 0L22-27Q34 0 22 27Z" fill="#cf8a3c" /><path d="M-23 0L17-21Q25 0 17 21Z" fill="#f6d381" />{[-6, 3, 12].map((x) => <path key={x} d={`M${x}${-(x + 23) * 0.36}q7 ${(x + 23) * 0.36} 0 ${(x + 23) * 0.72}`} fill="none" stroke="#e2a048" strokeWidth="3" strokeLinecap="round" />)}</g>],
  [/madeleine/i, () => <>{[-1, 1].map((s) => <g key={s} transform={`translate(${s * 13} ${s * 3}) rotate(${s * 14})`}><path d="M0-24C15-24 17 2 8 21Q0 27-8 21C-17 2-15-24 0-24Z" fill="#e2a040" />{[-6, 0, 6].map((x) => <path key={x} d={`M${x}-15L${x * 0.5} 17`} stroke="#c07f29" strokeWidth="2.6" strokeLinecap="round" />)}</g>)}</>],
  [/salade de fruits/i, (r) => <><circle r="36" fill="#f9dfa6" />{dices(r, 28, 30, 30, ['#e8483f', '#f7c63b', '#8cc152', '#f28a2e', '#fff3cf'], 12)}</>],
  [/banane/i, () => <g transform="rotate(-20)"><path d="M-23-9Q-2 26 26-8" fill="none" stroke="#1c2747" strokeOpacity=".12" strokeWidth="17" strokeLinecap="round" transform="translate(0 4)" /><path d="M-23-9Q-2 26 26-8" fill="none" stroke="#f8d03c" strokeWidth="17" strokeLinecap="round" /><path d="M-22-9Q-2 22 25-9" fill="none" stroke="#fce58a" strokeWidth="4" strokeLinecap="round" /><circle cx="-24" cy="-13" r="4.5" fill="#6b4e23" /><circle cx="28" cy="-12" r="4" fill="#6b4e23" /></g>],
  [/kiwi/i, () => <>{[-1, 1].map((s) => <g key={s} transform={`translate(${s * 15} ${s * 6})`}><circle r="17.5" fill="#7c5a32" /><circle r="15" fill="#8cc63f" /><ellipse rx="5" ry="6" fill="#f3f7d8" />{Array.from({ length: 11 }, (_, i) => <circle key={i} cx={f(Math.cos(i * 0.571) * 9)} cy={f(Math.sin(i * 0.571) * 9.5)} r="1.3" fill="#26331a" />)}</g>)}</>],
  [/raisin/i, (r) => <>{scatter(r, 17, 23, 23).reverse().map((p, i) => <g key={i} transform={`translate(${p.x} ${p.y})`}><circle r="8.4" fill={i % 2 ? '#6b3578' : '#7f468d'} /><circle cx="-2.5" cy="-2.8" r="2.1" fill="#c39acb" /></g>)}<path d="M0-26L4-36" stroke="#6d8a3a" strokeWidth="4" strokeLinecap="round" /></>],
  [/ananas/i, () => <>{[[-12, -4], [12, 6]].map(([x, y]) => <g key={x} transform={`translate(${x} ${y})`}><circle cy="3" r="21" fill="#1c2747" opacity=".1" /><circle r="14" fill="none" stroke="#f7c93a" strokeWidth="14" />{Array.from({ length: 10 }, (_, i) => <path key={i} d="M10 0H18" stroke="#e5ac20" strokeWidth="1.8" transform={`rotate(${i * 36})`} />)}</g>)}</>],
  [/orange|clémentine/i, () => <>{fruit('#f58e2a', '#fcc27d', false)}<path d="M-4-3L4 3M4-3L-4 3" stroke="#5a8f3a" strokeWidth="3.6" strokeLinecap="round" /></>],
  [/poire/i, () => <g transform="rotate(16)"><path d="M0-27C11-27 10-11 17-1 27 14 15 28 0 28S-27 14-17-1C-10-11-11-27 0-27Z" fill="#b9c743" /><path d="M-12 6Q-13-1-7-8" fill="none" stroke="#e2ea94" strokeWidth="5" strokeLinecap="round" /><path d="M0-26Q0-33 5-36" fill="none" stroke="#6b4226" strokeWidth="3.4" strokeLinecap="round" /></g>],
  [/four/i, () => fruit('#c98436', '#efbd77')],
  [/./, () => fruit('#da3b36', '#f59287')],
]

function Plate({ x, y, r, i, on, name, onPick, children }: { x: number; y: number; r: number; i: number; on?: boolean; name?: string; onPick?: () => void; children: ReactNode }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className={`dish ${on ? 'on' : ''} ${onPick ? 'can' : ''}`} style={{ '--i': i } as React.CSSProperties} onClick={onPick}>
        {name && <title>{name}</title>}
        <circle cy={r * 0.08} r={r + 1} fill="#1c2747" opacity=".2" /><circle r={r} fill="#fff" /><circle r={r * 0.8} fill="#f1f3f7" />
        {children}
      </g>
    </g>
  )
}
const Loose = ({ x, y, i, children }: { x: number; y: number; i: number; children: ReactNode }) => <g transform={`translate(${x} ${y})`}><g className="dish" style={{ '--i': i } as React.CSSProperties}>{children}</g></g>

/** Verre d'eau vu de dessus, avec le numéro qu'on lit au fond. */
const Glass = ({ n }: { n: number }) => <><circle cy="3" r="28" fill="#1c2747" opacity=".16" /><circle r="28" fill="#e4f1fb" /><circle r="22.5" fill="#bfe0f6" /><path d="M-15-9A17.5 17.5 0 0 1-3-17" fill="none" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" /><text y="6" textAnchor="middle" fontSize="16" fontWeight="700" fill="#5b8fb5">{n}</text></>


interface Props { meal?: MealId; menu?: Menu; date: string; active?: Dish['course'] | null; onPick?: (c: Dish['course'] | null) => void; className?: string }
export function Tray({ meal = 'self', menu, date, active, onPick, className = '' }: Props) {
  const clip = useId()
  const label = meal === 'self' ? `Plateau : ${menu?.dishes.map((d) => d.name).join(', ')}` : meal === 'panier' ? 'Panier repas : sandwich, crudités, fruit et eau' : 'Plateau fast-food : burger, frites, boisson et cookie'
  const dish = (c: Dish['course']) => menu?.dishes.find((d) => d.course === c)?.name ?? ''
  const props = (c: Dish['course'], i: number) => ({ i, on: active === c, name: dish(c), onPick: onPick && (() => onPick(active === c ? null : c)) })
  const r = rand(date + meal)
  return (
    <svg className={`tray ${meal} ${className}`} viewBox="0 0 440 300" role="img" aria-label={label}>
      <rect x="6" y="12" width="428" height="286" rx="38" fill="#0b1226" opacity=".22" />
      <rect x="4" y="2" width="432" height="288" rx="38" className="tray-rim" />
      <rect x="15" y="13" width="410" height="266" rx="28" className="tray-well" />
      {meal === 'self' && menu && (
        <>
          <g fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" opacity=".95">
            <path d="M34 160V256M27 122V141Q27 152 34 152T41 141V122M34 122V146" />
          </g>
          <Loose x={64} y={57} i={0}><Glass n={1 + Math.floor(r() * 50)} /></Loose>
          <Loose x={156} y={42} i={1}><g transform="rotate(-6)"><rect x="-35" y="-13" width="70" height="31" rx="15" fill="#1c2747" opacity=".16" /><rect x="-35" y="-16" width="70" height="31" rx="15" fill="#d99a4e" />{[-17, 0, 17].map((x) => <path key={x} d={`M${x - 4} 6L${x + 5}-8`} stroke="#f6d9a5" strokeWidth="5" strokeLinecap="round" />)}</g></Loose>
          <Plate x={162} y={172} r={99} {...props('Plat', 2)}>
            <g transform="translate(-33 -4)">{find(MAINS, dish("Plat"))}</g>
          </Plate>
          <g transform="translate(162 172)"><g className={`dish side ${active === 'Accompagnement' ? 'on' : ''} ${onPick ? 'can' : ''}`} style={{ '--i': 3 } as React.CSSProperties} onClick={onPick && (() => onPick(active === 'Accompagnement' ? null : 'Accompagnement'))}><title>{dish('Accompagnement')}</title><g transform="translate(41 3)">{find(SIDES, dish('Accompagnement'))}</g></g></g>
          <Plate x={264} y={56} r={33} {...props('Laitage', 4)}>{find(DAIRY, dish('Laitage'))}</Plate>
          <Plate x={360} y={88} r={53} {...props('Entrée', 5)}><clipPath id={clip}><circle r="42.5" /></clipPath><g clipPath={`url(#${clip})`}>{find(STARTERS, dish('Entrée'))}</g></Plate>
          <Plate x={348} y={214} r={49} {...props('Dessert', 6)}>{find(DESSERTS, dish('Dessert'))}</Plate>
        </>
      )}
      {meal === 'panier' && (
        <>
          <Loose x={222} y={148} i={0}><rect x="-182" y="-106" width="284" height="220" rx="24" fill="#1c2747" opacity=".18" /><rect x="-182" y="-112" width="284" height="220" rx="24" fill="#c99c66" /><rect x="-172" y="-102" width="264" height="200" rx="16" fill="#e6c596" /><path d="M-40-102V98M-40 0H92" stroke="#c99c66" strokeWidth="8" /></Loose>
          <Loose x={116} y={146} i={1}>{[-1, 1].map((s) => <g key={s} transform={`translate(${s * 4} ${s * 44}) rotate(${s > 0 ? 180 : 0})`}><path d="M-54 34L54 34L54-36Z" fill="#c98b45" stroke="#c98b45" strokeWidth="11" strokeLinejoin="round" /><path d="M-40 29L49 29L49-28Z" fill="#fbe9c6" /><path d="M-45 38q7 9 14 0t14 0 14 0 14 0 14 0 14 0 14 0" fill="none" stroke="#6fb84f" strokeWidth="8" strokeLinecap="round" /><path d="M-40 34H50" stroke="#dc4d3a" strokeWidth="5" strokeLinecap="round" /></g>)}</Loose>
          <Loose x={252} y={94} i={2}>{Array.from({ length: 6 }, (_, k) => <rect key={k} x={-52 + k * 11} y={-32 + (k % 2) * 5} width="8.5" height="58" rx="4" fill={k % 2 ? '#f7a24a' : '#f28a2e'} />)}{[[34, -20], [42, 2], [30, 20]].map(([x, y]) => <g key={y} transform={`translate(${x} ${y})`}><circle r="14" fill="#dff0b8" stroke="#4b9440" strokeWidth="3" /><circle r="6" fill="#c9e59a" /></g>)}</Loose>
          <Loose x={250} y={200} i={3}><g transform="scale(1.35)">{fruit('#da3b36', '#f59287')}</g></Loose>
          <Loose x={374} y={146} i={4}><rect x="-27" y="-84" width="54" height="186" rx="22" fill="#1c2747" opacity=".16" /><rect x="-27" y="-88" width="54" height="184" rx="22" fill="#cfe8f8" /><rect x="-13" y="-112" width="26" height="30" rx="6" fill="#4f8fd6" /><rect x="-27" y="-30" width="54" height="66" fill="#4f8fd6" /><path d="M-14 6q7-10 14 0t14 0" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" /><path d="M-15-66V-44M-15 50V72" stroke="#fff" strokeWidth="6" strokeLinecap="round" /></Loose>
        </>
      )}
      {meal === 'fastfood' && (
        <>
          <rect x="44" y="28" width="352" height="236" rx="6" fill="#fff8ea" transform="rotate(-2 220 146)" />
          <Loose x={138} y={150} i={1}><circle cy="7" r="78" fill="#1c2747" opacity=".14" /><g>{Array.from({ length: 16 }, (_, k) => <circle key={k} cx={f(Math.cos(k * 0.3927) * 66)} cy={f(Math.sin(k * 0.3927) * 66)} r="15" fill={k % 2 ? '#7cc45e' : '#5fae4b'} />)}</g><circle r="69" fill="#c97a2c" /><circle r="66" cy="-2" fill="#e39a43" /><path d="M-44-22A50 50 0 0 1-12-47" fill="none" stroke="#f6c783" strokeWidth="9" strokeLinecap="round" />{scatter(rand('sésame'), 24, 47, 45).map((p, k) => <ellipse key={k} cx={p.x + 3} cy={p.y + 2} rx="4.2" ry="2.6" fill="#fdeecb" transform={`rotate(${p.a} ${p.x + 3} ${p.y + 2})`} />)}</Loose>
          <Loose x={282} y={184} i={2}><g transform="rotate(8)">{Array.from({ length: 9 }, (_, k) => <rect key={k} x={-42 + k * 9.4} y={-64 + ((k * 7) % 5) * 5} width="8.6" height="78" rx="2.5" fill={k % 2 ? '#f9cf55' : '#f2bd38'} transform={`rotate(${(k - 4) * 2.4} ${-38 + k * 9.4} 20)`} />)}<path d="M-48-18Q0 4 48-18L38 58Q37 64 31 64H-31Q-37 64-38 58Z" fill="#d8402f" /><path d="M-19 24a19 13 0 0 0 38 0" fill="none" stroke="#ffd9cf" strokeWidth="6" strokeLinecap="round" /></g></Loose>
          <Loose x={358} y={76} i={3}><circle cy="5" r="39" fill="#1c2747" opacity=".15" /><circle r="39" fill="#fff" stroke="#d9dee8" strokeWidth="4" /><circle r="27" fill="#eef1f6" /><path d="M2 2L30-34" stroke="#d8402f" strokeWidth="8" strokeLinecap="round" /></Loose>
          <Loose x={366} y={222} i={4}><circle cy="4" r="30" fill="#1c2747" opacity=".14" /><circle r="30" fill="#d29a55" />{scatter(rand('cookie'), 9, 22, 22).map((p, k) => <circle key={k} cx={p.x} cy={p.y} r="4" fill="#5b3420" />)}</Loose>
        </>
      )}
    </svg>
  )
}
