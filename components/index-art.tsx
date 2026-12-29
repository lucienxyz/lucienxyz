/** A family of curves inspired by engraving on banknotes. */
export function IndexArt() {
  return (
    <svg aria-hidden="true" className="index-art" viewBox="0 0 820 420" preserveAspectRatio="none" fill="none" stroke="currentColor" strokeWidth="0.9">
      {Array.from({ length: 76 }, (_, i) => (
        <path key={i} opacity={0.55} d={`M0 ${185 + i * 2} C260 ${430 - i * 3} 310 ${-165 + i * 6} 550 ${124 + i * 2} S760 ${275 - i * 4} 840 ${50 + i * 3}`} />
      ))}
    </svg>
  )
}
