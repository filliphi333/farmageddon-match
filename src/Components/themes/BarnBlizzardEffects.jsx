export default function BarnBlizzardEffects() {
  return (
    <div className="barn-blizzard-effects" aria-hidden="true">
      {Array.from({ length: 100 }).map((_, index) => (
        <span key={index} className={`snowflake snowflake-${(index % 8) + 1}`}>
          ❄
        </span>
      ))}
    </div>
  );
}
