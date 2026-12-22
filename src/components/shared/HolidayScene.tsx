import { useState } from 'react';
import './HolidayScene.css';

function Chick() {
  return <g transform="translate(180 97)">
    <ellipse cy="35" rx="39" ry="6" fill="#386e50" opacity=".26" />
    <g className="chick">
      <path d="M-21 -12Q-44 -32 -36 -11L-22 4M20 -12Q44 -32 36 -11L22 4" fill="#ed9c26"/>
      <circle cy="-12" r="26" fill="#ffda54"/>
      <path d="M-3 -35Q-13 -50 1 -40Q13 -49 5 -34" fill="#ffda54"/>
      <g fill="#4a322d"><circle cx="-10" cy="-14" r="3"/><circle cx="10" cy="-14" r="3"/></g>
      <g fill="#fff"><circle cx="-11" cy="-15" r="1"/><circle cx="9" cy="-15" r="1"/></g>
      <path d="M-6 -9L0 -13L6 -9L0 -4Z" fill="#df671c"/>
      <path d="M-18 -7h4M14 -7h4" stroke="#f59759" strokeWidth="4" strokeLinecap="round"/>
    </g>
    <g className="shell">
      <path d="M-31 6C-31 -14 -18 -42 0 -42S31 -14 31 6L20 -2L9 7L0 -2L-10 6L-21 -3Z" fill="#fff5df"/>
      <path d="M-25 -18Q0 -7 25 -18" fill="none" stroke="#d18ac7" strokeWidth="8"/>
      <g fill="#ec966e"><circle cy="-28" r="3"/><circle cx="-12" cy="-30" r="3"/><circle cx="12" cy="-30" r="3"/></g>
      <path d="M-23 -7Q-21 -23 -10 -32" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" opacity=".65"/>
    </g>
    <path d="M-31 5L-21 -4L-10 5L0 -3L9 6L20 -3L31 5C31 46 -31 46 -31 5" fill="#fff5df"/>
    <path d="M-29 15Q0 24 29 15" fill="none" stroke="#77c4a4" strokeWidth="7"/>
    <g fill="#ed9572">{[-18,-6,6,18].map(x=><circle key={x} cx={x} cy={28-Math.abs(x)/5} r="3"/>)}</g>
  </g>;
}

function Duck() {
  return <>
    <path fill="#40bbcc" d="M0 83Q60 76 120 84T240 81T360 82V160H0Z"/>
    <path d="M107 48q6 -3 10 3q3 -7 10 -6M139 30q4 -2 7 2q2 -5 7 -4" stroke="#39788e" strokeWidth="2" strokeLinecap="round" fill="none"/>
    <g className="duck">
      <path d="M141 89Q143 114 179 114Q213 114 208 87L175 83Q158 93 141 82" fill="#ffcc37"/>
      <circle cx="192" cy="73" r="21" fill="#ffda43"/>
      <path d="M207 74Q235 71 215 82L207 83Z" fill="#f57b32"/>
      <path d="M157 92Q179 89 184 96Q171 111 157 92" fill="#efa627"/>
      <g transform="rotate(-8 195 70)">
        <path d="M174 68h37" stroke="#34334d" strokeWidth="2.5" strokeLinecap="round"/>
        <path d="M180 68h14v3a7 7 0 0 1 -14 0ZM197 68h14v3a7 7 0 0 1 -14 0Z" fill="#34334d"/>
        <path d="M184 73l3 -3M201 73l3 -3" stroke="#94d5e0" strokeWidth="2" strokeLinecap="round"/>
      </g>
    </g>
    <g className="waves">
      <path d="M-50 108Q-20 99 10 108T70 108T130 108T190 108T250 108T310 108T370 108T430 108V160H-50" fill="#198eae" stroke="#dcfaf2" strokeWidth="3"/>
      <path d="M66 122h27M164 125h25M286 119h27" stroke="#97e2e8" strokeWidth="3" strokeLinecap="round"/>
    </g>
    <path d="M0 126Q54 123 135 137T360 125V160H0" fill="#ffe2a0" stroke="#fff9dc" strokeWidth="5"/>
    <ellipse cx="46" cy="135" rx="33" ry="4" fill="#d79c46" opacity=".45"/>
    <g transform="translate(6 5) rotate(-12 45 130)">
      <path d="M45 130V67" stroke="#986137" strokeWidth="4"/>
      <path d="M-5 75Q45 13 95 75Q83 84 70 75Q58 84 45 75Q33 84 20 75Q7 84 -5 75Z" fill="#ef6654"/>
      <path d="M20 75Q27 53 45 44Q63 53 70 75Q58 84 45 75Q33 84 20 75Z" fill="#fff3dc"/>
    </g>
    <path d="M306 77V47L329 77ZM284 77L302 55V77Z" fill="#fffdf3"/>
    <path d="M282 81H331L321 89H292Z" fill="#d85a42"/>
  </>;
}

function Hedgehog() {
  return <g transform="translate(180 105)">
    <ellipse cy="26" rx="50" ry="7" fill="#773523" opacity=".3"/>
    <g className="hedgehog">
      <path d="M-38 17L-46 6L-39 4L-46 -7L-36 -9L-40 -22L-29 -21L-28 -33L-18 -29L-12 -40L-5 -32L4 -39L10 -30L21 -32L22 -23L33 -24L31 -13L39 -7L32 14Q13 35 -38 17" fill="#723c33"/>
      <path d="M-35 -7l5 4M-23 -17l5 3M-10 -25l4 4M-34 7l4 2M0 -23l3 2" stroke="#bc7954" strokeWidth="3" strokeLinecap="round"/>
      <circle cx="2" cy="-12" r="8" fill="#e69a72"/>
      <path d="M-16 5Q-1 -28 24 -13Q30 -4 43 2Q33 28 -3 23Q-23 23 -16 5" fill="#ffe0ac"/>
      <circle cx="19" cy="-2" r="3.5" fill="#39282b"/><circle cx="42" cy="2" r="5" fill="#39282b"/>
      <circle cx="18" cy="-3" r="1.2" fill="#fff"/>
      <path d="M-12 21h7M15 21h6" stroke="#562f29" strokeLinecap="round" strokeWidth="6"/>
      <ellipse cx="9" cy="6" rx="6" ry="3" fill="#f09a72"/>
      <path d="M21 10q5 6 10 0" fill="none" stroke="#723c33" strokeWidth="2" strokeLinecap="round"/>
    </g>
    {[-1,1].map(side=><g key={side} transform={`scale(${side} 1)`}>
      <g className="leaves">
        {['#d74926','#f6ad28','#b73220','#fa8132','#fccc50'].map((color,i)=>
          <g key={color} transform={`translate(${i*11-6} ${i%2*10+12}) rotate(${i*32-60})`}>
            <path d="M0 9Q-19 -9 0 -29Q19 -9 0 9" fill={color}/>
          </g>)}
      </g>
    </g>)}
  </g>;
}

function Picnic() {
  return <g transform="translate(180 98)">
    <ellipse cy="30" rx="47" ry="6" fill="#48576c" opacity=".28"/>
    <path d="M25 -12C62 -26 58 16 24 13" fill="none" stroke="#fffcf0" strokeWidth="8"/>
    <ellipse cy="28" rx="43" ry="6" fill="#c5b5e3"/>
    <ellipse cy="26" rx="43" ry="5" fill="#f3edff"/>
    <path d="M-32 -19H32Q32 29 13 29H-13Q-32 29 -32 -19" fill="#fffcf0"/>
    <path d="M-32 -19Q-31 29 -13 29H13Q22 29 25 19Q-17 32 -23 -15Z" fill="#efdfd5"/>
    <ellipse cy="-19" rx="32" ry="7" fill="#f2dcbc"/>
    <ellipse cy="-18" rx="27" ry="5" fill="#804535"/>
    <g className="marshmallows" fill="#fff9f3">
      <rect x="-16" y="-25" width="12" height="10" rx="3" transform="rotate(-12 -10 -20)"/>
      <rect x="4" y="-27" width="13" height="11" rx="3" transform="rotate(15 10 -21)"/>
    </g>
    <path className="heart" d="M0 15C-28 -1 -6 -11 0 0C6 -11 28 -1 0 15" fill="#df5063"/>
    <path className="steam" d="M-9 -32c9 -13 -10 -12 0 -26M8 -32c10 -13 -10 -12 0 -26" stroke="#fff9ef" fill="none" strokeLinecap="round" strokeWidth="4"/>
  </g>;
}

const scenes = {
  Osterferien: { theme: 'spring', label: 'Küken schlüpfen lassen', Subject: Chick },
  Sommerferien: { theme: 'summer', label: 'Ente auf den Wellen schaukeln', Subject: Duck },
  Herbstferien: { theme: 'autumn', label: 'Igel im Laub entdecken', Subject: Hedgehog },
  pause: { theme: 'pause', label: 'Eine Tasse Kakao aufwärmen', Subject: Picnic },
};

export function HolidayScene({ name, wide = false }: { name: string; wide?: boolean }) {
  const [active, setActive] = useState(false);
  const { theme, label, Subject } = scenes[name as keyof typeof scenes] ?? scenes.pause;
  const autumn = theme === 'autumn';
  return (
    <button type="button" className={`holiday-scene ${wide ? 'wide' : 'mini'} ${theme}`}
      aria-label={label} title={label} aria-pressed={active} onClick={() => setActive(value => !value)}>
      <svg viewBox={wide ? '0 0 360 150' : theme === 'summer' ? '131 24 120 120' : '120 24 120 120'} aria-hidden="true">
        <g transform="translate(259 40)">
          <circle r="31" fill="#fff4b8" opacity=".25"/>
          <circle r="22" fill="#fff4b8"/>
        </g>
        <path d="M23 41a11 11 0 0 1 11 -11a18 18 0 0 1 34 1a11 11 0 0 1 12 10ZM181 28q1 -9 9 -9q11 -22 25 0q8 0 9 9Z" fill="#fff" opacity=".78"/>
        {theme !== 'summer' && <>
          <path d="M0 58Q77 53 174 97Q275 47 360 64V150H0" fill="var(--hill)"/>
          {[8,46,80,303,345].map((x,i)=><g key={x} transform={`translate(${x} ${i%2 ? 63 : 85})`}>
            <ellipse cy="-13" rx={i%2 ? 27 : 21} ry={i%2 ? 43 : 32} fill={i%2 ? 'var(--tree)' : 'var(--hill)'}/>
            <path d="M0 40V-26M0 -4l-10 -12M0 7l13 -14" stroke="var(--branch)" strokeWidth="3" fill="none" strokeLinecap="round"/>
          </g>)}
          <path d="M0 98Q95 76 180 104Q273 78 360 102V150H0" fill="var(--field)"/>
          {[18,54,93,123,246,286,334].map((x,i) => (
            <g key={x} transform={`translate(${x} ${112+i*17%28}) rotate(${i%2 ? 25 : -25})`}>
              {autumn ? (
                <path d="M-8 0Q0 -13 9 0Q0 10 -8 0" fill={i%2 ? '#fbd15b' : '#db5328'}/>
              ) : <>
                <path d="M0 0v10m0 -2l-5 -3" stroke="var(--tree)" strokeWidth="2"/>
                <g fill={i%2 ? '#fff7ea' : '#ffaeae'}>
                  {[0,72,144,216,288].map(angle => <circle key={angle} cy="-4" r="3" transform={`rotate(${angle})`}/>)}
                </g>
                <circle r="2.6" fill="#ffca50"/>
              </>}
            </g>
          ))}
        </>}
        <Subject />
      </svg>
    </button>
  );
}
