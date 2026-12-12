import type { ActiveChapter } from '../data/bookCatalog.ts';

const set = (n: number) => Array.from({ length: n }, (_, i) => i);
const copper = 'var(--c-copper)';

// Decorative chapter vignettes, not scaled data plots.
export function ChapterEtching({ id }: { id: ActiveChapter }) {
  const motif = () => {
    switch (id) {
      case 1: return <>
        {set(8).map(i => <g key={i} transform={`translate(${i*4} 0)`}>
          <path d="M66 23 Q79 48 66 73"/><path d="M46 23 Q33 48 46 73" transform={`translate(${-i*8} 0)`}/>
        </g>)}
        <path strokeWidth="2.5" d="M56 15V44M56 52V81"/><circle cx="56" cy="48" r="3" fill={copper} stroke="none"/>
      </>;
      case 2: return <>
        {set(19).map(i => <ellipse key={i} cx="56" cy="48" rx="47" ry="14" transform={`rotate(${i*9.47} 56 48) scale(1 .79) translate(0 13)`} />)}
        <circle cx="56" cy="48" r="4" fill={copper} stroke="none"/>
      </>;
      case 3: return <>
        <g strokeOpacity=".48">{set(5).map(i => <circle key={i} cx="52" cy="50" r={8+i*8}/>)}
          {set(8).map(i => <path key={i} transform={`rotate(${i*22.5} 52 50)`} d="M4 50H100"/>)}</g>
        <g transform="rotate(-32 52 50)">{set(8).map(i => <path key={i} transform={`translate(52 50) scale(1 ${1-i*.12})`} d="M0 0 C60 -42 60 42 0 0 C-18 25 -18 -25 0 0Z"/>)}
        <path stroke={copper} strokeWidth="1.6" d="M52 50H105"/></g>
      </>;
      case 4: return <>
        <path d="M10 73L101 21" strokeWidth="2"/>
        {set(8).map(i => <path key={i} d={`M${-1+13*i} ${47-5*i}l${27-1.6*i} ${53-3*i}`} stroke={i===1 ? copper : undefined} strokeWidth="2.2"/>)}
      </>;
      case 5: return <>
        {set(9).map(i => <g key={i}><path d={`M${9+i*11} 76v-9L${45+i*6} ${12+i*3}`}/>
          <circle cx={9+i*11} cy="76" r="3" fill="currentColor"/>
          <path stroke={copper} d={`M${12+i*4} ${55-i*5}l57 26`}/></g>)}
      </>;
      case 6: return <g transform="rotate(-34 56 47)">
        {set(9).map(i => <path key={i} d={`M9 38 Q56 ${43+i*9} 103 38`}/>)}
        <ellipse cx="56" cy="38" rx="47" ry="14"/>
        <path d="M18 47L56 20L94 47M56 20V74"/><circle cx="56" cy="20" r="4" fill={copper}/>
      </g>;
      case 7: return <>
        {set(6).map(i => <path key={i} transform={`translate(0 ${i*3})`} d="M4 42L53 16L108 41L57 68Z"/>)}
        {set(3).map(i => <path key={i} transform={`translate(${i*10} ${i*5})`} stroke={copper} strokeWidth="3" d="M29 44l32-17"/>)}
      </>;
      case 8: return <>{set(5).map(i => <g key={i}>{set(5).map(j => <path key={j} d={`M16 ${16+i*16}L96 ${16+j*16}`}/>)}
        {[16,96].map(x => <circle key={x} cx={x} cy={16+i*16} r="3.5" fill={copper}/>)}</g>)}</>;
      case 9: return <>
        {set(8).map(i => <ellipse key={i} cx="56" cy="40" rx="53" ry={3+i*3}/>)}
        <path d="M3 40H109M3 40L56 74L109 40" stroke={copper} strokeWidth="1.5"/>
        <path d="M3 81Q56 67 109 81"/>
      </>;
      case 10: return <>
        {set(11).map(i => <path key={i} d={`M4 ${54+i*4}Q56 ${-10+i*5} 108 ${54+i*4}`}/>)}
        {set(7).map(i => <path key={i} stroke={copper} d={`M${40+i*9} 14l-31 64`}/>)}
      </>;
      case 11: return <>
        {set(10).map(i => <path key={i} d={`M4 72Q56 ${-53+i*10} 108 72`}/>)}
        <path d="M4 72Q56 51 108 72M4 72Q56 -16 108 72" stroke={copper} strokeWidth="1.6"/>
      </>;
      case 12: return <>
        {set(9).map(i => <rect key={i} x={4+i*12} y={77-((i*37)%58)} width="9" height={7+(i*37)%58}/>)}
        <path d="M6 12L105 61M6 12L31 58L105 61M6 12L82 31L105 61" stroke={copper} strokeWidth="1.5"/>
      </>;
    }
  };
  return <svg className="chapter-etching" aria-hidden="true" viewBox="0 0 112 96" stroke="currentColor" fill="none" strokeWidth=".95">{motif()}</svg>;
}
