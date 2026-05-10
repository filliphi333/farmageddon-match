export default function AlienMoovasionEffects() {
  return (
    <div className="alien-moovasion-effects" aria-hidden="true">
      <div className="ufo-beam ufo-beam-main" />
      <div className="ufo-beam ufo-beam-left" />
      <div className="ufo-beam ufo-beam-right" />
      <div className="alien-scanline" />
      {Array.from({ length: 36 }).map((_, index) => (
        <span key={index} className={`alien-particle alien-particle-${(index % 12) + 1}`}>
          ✦
        </span>
      ))}
    </div>
  );
}
