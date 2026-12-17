/** A stack of handset outlines for the customer display masthead. */
export function CatalogArtwork() {
  return (
    <svg viewBox="0 0 360 150" aria-hidden="true" fill="none" stroke="currentColor"
      className="pointer-events-none absolute inset-y-0 right-0 h-full max-w-[48%] text-[#97edc7] max-md:opacity-30">
      <g transform="translate(175 84) rotate(31)">
        {Array.from({ length: 16 }, (_, i) => (
          <rect key={i} x={-160 + i * 9} y={-40 - i * 4} width="108" height="212" rx="20" opacity={0.09 + i * 0.025} />
        ))}
        <g transform="translate(-16 -104)">
          <rect width="108" height="212" rx="20" fill="#144e3c" />
          <rect x="7" y="7" width="94" height="198" rx="15" fill="#0b372c" />
          <rect x="41" y="14" width="26" height="6" rx="3" />
          <path d="M112 55v32M-4 46v15m0 6v19" strokeWidth="2" strokeLinecap="round" />
          {Array.from({ length: 10 }, (_, i) => (
            <path key={i} d={`M7 ${72+i*8} C52 ${66+i*8} 45 ${168+i*2} 101 ${98+i*8}`} opacity={1-i*0.08} />
          ))}
        </g>
      </g>
    </svg>
  );
}
