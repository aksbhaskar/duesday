import { clamp } from '../calendar/useTurn'
import { sample } from '../paper/geometry'

// Fixed-width rounded display numerals. The rhythm stays constant across
// operating systems and each column can roll independently.
const nine =
  'M.7 16.4C.7 9.1 6.4 3.8 14.2 3.8C23.8 3.8 28.7 10.5 28.7 22C28.7 34.6 23.2 42.1 14.1 42.1C7.4 42.1 2.9 38.4 1.8 33.1Q1.5 31.3 3.3 31.3H6.2Q7.7 31.3 8.2 32.6C9 35.1 11.5 36.6 14.2 36.6C19.5 36.6 22.2 31.7 22.3 24.4H22C20.2 27.4 16.9 29 12.9 29C5.9 29 .7 23.9 .7 16.4ZM7.2 16.3C7.2 20.6 10.1 23.8 14.4 23.8C18.7 23.8 21.7 20.5 21.7 16.5C21.7 12.2 18.5 9.2 14.4 9.2C10.3 9.2 7.2 12.4 7.2 16.3Z'
const outlines: Record<string, string> = {
  $: 'M13.1 1.6C13.1-.5 16.1-.5 16.1 1.6V4.1C22.6 4.6 27.4 7.8 28 12.9Q28.2 14.5 26.6 14.5H23.5Q22.2 14.5 21.7 13.2Q20.7 9.8 16.1 9.1V19.6L18.6 20.2C25.6 21.9 28.7 24.8 28.7 30.5C28.7 36.9 23.7 41.1 16.1 41.6V44.6C16.1 46.7 13.1 46.7 13.1 44.6V41.6C5.8 41.2 .9 37.6 .5 32.1Q.3 30.4 2 30.4H5.1Q6.5 30.4 6.9 31.8Q7.9 35.9 13.1 36.5V25.2L10.8 24.6Q1.2 22.1 1.2 14.5C1.2 8.6 6 4.6 13.1 4.1ZM13.1 9.1Q7.6 9.8 7.6 14.1Q7.6 17.3 13.1 18.9ZM16.1 25.9V36.5Q22.3 35.9 22.3 31.1Q22.3 27.6 16.1 25.9Z',
  '0': 'M14.5 3.8C23.7 3.8 29 11 29 23S23.7 42.1 14.5 42.1S0 35 0 23S5.3 3.8 14.5 3.8ZM14.5 9.4C9.4 9.4 6.7 14.6 6.7 23S9.4 36.5 14.5 36.5S22.3 31.5 22.3 23S19.6 9.4 14.5 9.4Z',
  '1': 'M4.5 13.5Q4.5 12 5.7 11.2L14.3 5.1Q15.2 4.5 16.6 4.5H19Q21 4.5 21 6.5V39.5Q21 41.5 19 41.5H16.2Q14.2 41.5 14.2 39.5V11.8L7.3 16.7Q4.5 18.6 4.5 15Z',

  '2': 'M3.4 41.5Q1.5 41.5 1.5 39.6V37Q1.5 35.6 2.8 34.4L15.2 22.5C19.3 18.6 20.7 16.8 20.7 14.4C20.7 11.2 18.1 9.3 14.5 9.3Q8.9 9.3 8 14.3Q7.7 15.9 6.1 15.9H3.4Q1.4 15.9 1.6 13.9C2.3 7.7 7.4 3.8 14.7 3.8C22.4 3.8 27.3 8 27.3 14.1Q27.3 20 19.7 26.8L10.1 35.6V35.9H26Q28 35.9 28 37.9V39.5Q28 41.5 26 41.5Z',
  '3': 'M2.7 14.4Q1.2 14.4 1.4 12.7C2.3 7.4 7.2 3.8 14.6 3.8C22.3 3.8 27.1 7.6 27.1 13.5Q27.1 20.1 20 22V22.2Q28 23.3 28 31C28 37.6 22.5 42.1 14.3 42.1C6.5 42.1 1.4 38.4 .7 32.9Q.5 31.1 2.2 31.1H5.5Q6.8 31.1 7.3 32.5Q8.5 36.6 14.3 36.6Q21.2 36.6 21.2 30.9Q21.2 25.2 13.5 25.2H12Q10.3 25.2 10.3 23.5V21.4Q10.3 19.8 12 19.8H13.4Q20.6 19.8 20.6 14.2Q20.6 9.1 14.4 9.1Q9.3 9.1 7.9 13.1Q7.5 14.4 6 14.4Z',
  '4': 'M17.7 33.8H1.8Q0 33.8 0 32V28Q0 26.6 .8 25.4L14 5.9Q15 4.5 16.6 4.5H22Q24 4.5 24 6.5V28.3H27.2Q29 28.3 29 30.1V32Q29 33.8 27.2 33.8H24V39.6Q24 41.5 22 41.5H19.6Q17.7 41.5 17.7 39.6ZM17.7 10.6L6.1 28.1V28.3H17.7Z',
  '5': 'M2.1 23.1L3.5 6.3Q3.7 4.5 5.5 4.5H24.4Q26.3 4.5 26.3 6.4V8.2Q26.3 10.1 24.4 10.1H8.9L8.1 19.6H8.3Q11 16.9 15.9 16.9C23.2 16.9 28 21.9 28 29.1C28 36.8 22.5 42.1 14.4 42.1C7.2 42.1 2.1 38.1 1.2 32.8Q1 31.3 2.7 31.3H5.9Q7.4 31.3 7.9 32.6Q9.3 36.6 14.4 36.6Q21.5 36.6 21.5 29.3Q21.5 22 14.4 22Q10.9 22 8.6 24.4Q7.8 25.2 6.3 25.2H3.8Q1.9 25.2 2.1 23.1Z',
  '6': nine,
  '7': 'M1.4 6.6Q1.4 4.5 3.5 4.5H25.4Q27.5 4.5 27.5 6.6V8.9Q27.5 10.2 26.7 11.8L12.7 40Q12 41.5 10.3 41.5H6.6Q4.3 41.5 5.4 39.4L20.3 10.5V10.3H3.5Q1.4 10.3 1.4 8.2Z',
  '8': 'M8 21.9Q2.1 19.5 2.1 13.5C2.1 7.9 7.3 3.8 14.5 3.8S27 7.9 27 13.5Q27 19.4 21 21.9V22.1Q28.7 24.4 28.7 31.3C28.7 37.8 23 42.1 14.5 42.1S.4 37.8 .4 31.3Q.4 24.3 8 22.1ZM8.6 14.2C8.6 17.6 11 19.8 14.5 19.8S20.5 17.6 20.5 14.2S18 9.1 14.5 9.1S8.6 10.8 8.6 14.2ZM7.1 30.8C7.1 34.5 10.1 36.9 14.5 36.9S22 34.5 22 30.8S19 24.8 14.5 24.8S7.1 27.1 7.1 30.8Z',
  '9': nine,
}

function Glyph({ char, y = 0 }: { char: string; y?: number }) {
  return (
    <g transform={`translate(0 ${y})`}>
      {char === '.' ? (
        <circle cx="14.5" cy="37.8" r="4.05" />
      ) : char === ',' ? (
        <path d="M12 36Q12.3 34 14 34H17Q19 34 18.3 36L15 46Q14.6 47.6 13 47.6H11.8Q10.4 47.6 10.7 46Z" />
      ) : (
        <path
          d={outlines[char]}
          transform={char === '6' ? 'rotate(180 14.5 23)' : undefined}
          fillRule="evenodd"
        />
      )}
    </g>
  )
}

type Props = { from: string; to: string; progress: number; direction: number }

// Each drum runs for 21 ticks. The last one starts six ticks after the first.
const travel = [
  [0, 0],
  [3, 4],
  [6, 17],
  [10, 44],
  [14, 69],
  [18, 83],
  [21, 86],
]

export function Digits({ from, to, progress, direction }: Props) {
  const columns = Array.from(to)
  const width = columns.reduce((acc, c) => acc + (c === '.' || c === ',' ? 12.5 : 32), 0)
  // Symbols other than dollars use the UI typeface. For a change in
  // column count, fade at the midpoint so no two amounts overlap.
  const simple = !/^[$0-9.,]+$/.test(to)
  if ((simple || from.length !== to.length || !/^[$0-9.,]+$/.test(from)) && progress < 1) {
    const value = progress < 0.5 ? from : to
    return (
      <span style={{ opacity: Math.abs(progress * 2 - 1) }}>
        <Digits from={value} to={value} progress={1} direction={1} />
      </span>
    )
  }
  if (simple)
    return (
      <span className="currency-amount" style={{ fontSize: Math.min(51, 560 / to.length) }}>
        {to}
      </span>
    )
  const count = columns.filter((c, i) => c !== from[i]).length
  let slot = 0
  let x = 0
  return (
    <svg
      className="digits"
      height={62 * Math.min(1, 362 / width)}
      width={Math.min(362, width)}
      viewBox={`0 -8 ${width} 62`}
      fill="currentColor"
    >
      {columns.map((c, i) => {
        const step = c === '.' || c === ',' ? 12.5 : 32
        const offset = x + step / 2 - 14.5
        x += step
        const still = c === from[i]
        const phase = still
          ? 1
          : clamp((progress * 27 - (6 * slot++) / Math.max(1, count - 1)) / 21)
        const amount = (direction * 57 * sample(phase * 21, travel)[0]) / 86
        return (
          <g key={i} transform={`translate(${offset} 0)`}>
            {phase < 1 && <Glyph char={from[i]} y={-amount} />}
            <Glyph char={c} y={phase === 1 ? 0 : direction * 57 - amount} />
          </g>
        )
      })}
    </svg>
  )
}
