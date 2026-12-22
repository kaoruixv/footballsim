export function Brand(){
  return <div className="brand">
    <svg viewBox="0 0 40 44" aria-hidden="true">
      <path fill="#50e2bd" d="M1 5 20 0l19 5v15q0 15-19 24Q1 35 1 20Z"/>
      <path stroke="#092337" fill="none" strokeWidth="3" d="M8 9v12q0 8 12 15 12-7 12-15V9L20 6Z M8 20h24"/>
      <circle fill="#50e2bd" stroke="#092337" strokeWidth="3" r="5" cx="20" cy="20"/>
    </svg>
    <span>Chronicle <b>Pitch</b></span>
  </div>;
}

export function PitchArt(){
  return <svg viewBox="0 0 440 240" className="pitch-art" aria-hidden="true">
    <g transform="rotate(-18 220 120)" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="25" y="6" width="390" height="228" rx="3"/>
      <path d="M220 6v228 M25 48h64v144H25m0-106h23v68H25 M415 48h-64v144h64m0-106h-23v68h23"/>
      <circle cx="220" cy="120" r="36"/><path d="M89 91q32 29 0 58M351 91q-32 29 0 58"/>
      <path stroke="#86ffdc" strokeDasharray="5 5" strokeWidth="2" d="M109 165Q140 119 189 133T252 84Q266 35 336 60L303 141 383 113"/>
      <path stroke="#86ffdc" strokeWidth="2" d="M368 109l16 4-9 12"/>
      {[[109,165],[189,133],[252,84],[336,60],[303,141]].map(([cx,cy])=><circle key={cx} cx={cx} cy={cy} r="7" fill="#0c3d47" stroke="#8bffdd" strokeWidth="3"/>)}
      {[[130,86],[214,175],[288,104],[309,56],[344,166],[378,133]].map(([x,y])=><path key={x} stroke="#ffce83" strokeWidth="3" d={'M'+x+' '+y+'l10 10m0-10-10 10'}/>)}
    </g>
  </svg>;
}
