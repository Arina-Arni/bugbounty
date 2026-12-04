// "Neural bug hunt": a brain drawn as a circuit board. Signals flow from the centre out along
// the traces, code symbols drift up like thoughts, and every few seconds a bug appears on one
// path, a magnifying glass catches it and it turns into a green check. Pure SVG + CSS, loops forever,
// and shows a calm still brain when reduced motion is on. Styles: .bb-* in styles.css.
import { useId } from 'react';

// Circuit traces, from the centre line out to a node. [path, end x, end y]
const TRACES = [
  ['M117 48 H98 L88 58 H62', 62, 58],
  ['M117 76 H92 L80 88 H50', 50, 88],
  ['M117 104 H102 L92 114 H58', 58, 114],
  ['M117 132 H96 L86 142 H72', 72, 142],
  ['M123 48 H142 L152 58 H178', 178, 58],
  ['M123 76 H148 L160 88 H190', 190, 88],
  ['M123 104 H138 L148 114 H182', 182, 114], // the path the bug sits on
  ['M123 132 H144 L154 142 H168', 168, 142],
];
const BUG_TRACE = 6;

const LEFT =
  'M117 28 C104 15 80 15 72 29 C56 23 37 35 40 54 C24 60 20 82 32 96 C20 110 26 132 44 137 C44 155 64 167 82 158 C92 172 111 174 117 162';
const RIGHT =
  'M123 28 C136 15 160 15 168 29 C184 23 203 35 200 54 C216 60 220 82 208 96 C220 110 214 132 196 137 C196 155 176 167 158 158 C148 172 129 174 123 162';

const GLYPHS = [
  ['{ }', 28, 14],
  ['</>', 188, 10],
  ['=>', 6, 150],
  [';', 222, 120],
];

export default function BrainAnimation({ className = '', style }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg className={`bb-brain ${className}`} style={style} viewBox="-20 -20 280 220" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a78bfa" />
          <stop offset="0.55" stopColor="#d946ef" />
          <stop offset="1" stopColor="#ec4899" />
        </linearGradient>
        <radialGradient id={`${id}r`}>
          <stop offset="0" stopColor="#f87171" stopOpacity="0.75" />
          <stop offset="1" stopColor="#f87171" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}k`}>
          <stop offset="0" stopColor="#34d399" stopOpacity="0.7" />
          <stop offset="1" stopColor="#34d399" stopOpacity="0" />
        </radialGradient>
      </defs>

      <g className="bb-breathe">
        {/* outline */}
        <path className="bb-lobe" d={LEFT} stroke={`url(#${id}g)`} />
        <path className="bb-lobe" d={RIGHT} stroke={`url(#${id}g)`} />
        <line className="bb-spine" x1="120" y1="24" x2="120" y2="166" />

        {/* circuit traces + travelling signals */}
        {TRACES.map(([d], i) => (
          <path key={`t${i}`} className="bb-trace" d={d} />
        ))}
        {TRACES.map(([d], i) => (
          <path key={`p${i}`} className="bb-pulse" d={d} pathLength="100" style={{ '--k': i }} />
        ))}
        <path className="bb-trace-alert" d={TRACES[BUG_TRACE][0]} />
        {TRACES.map(([, x, y], i) => (
          <circle key={`n${i}`} className="bb-node" cx={x} cy={y} r="3.2" style={{ '--k': i }} />
        ))}

        {/* the bug, its alarm glow, the catch and the check */}
        <circle className="bb-alert" cx="182" cy="114" r="24" fill={`url(#${id}r)`} />
        <circle className="bb-ok" cx="182" cy="114" r="24" fill={`url(#${id}k)`} />
        <g className="bb-bug">
          <path d="M176 110 l-5 -3 M176 114 h-6 M176 118 l-5 3 M188 110 l5 -3 M188 114 h6 M188 118 l5 3" />
          <path d="M179 105 l-3 -5 M185 105 l3 -5" />
          <ellipse cx="182" cy="115" rx="6" ry="7.5" />
          <circle cx="182" cy="106" r="3.4" />
        </g>
        <path className="bb-check" d="M175 114 L180 119 L190 108" pathLength="20" />
      </g>

      <g className="bb-lens">
        <circle cx="182" cy="114" r="13" />
        <path d="M191.5 123.5 L203 135" />
      </g>

      {GLYPHS.map(([t, x, y], i) => (
        <text key={t} className="bb-glyph" x={x} y={y} style={{ '--k': i }}>
          {t}
        </text>
      ))}
    </svg>
  );
}
