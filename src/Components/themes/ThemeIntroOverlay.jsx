import Image from 'next/image';

export default function ThemeIntroOverlay({ theme, level }) {
  const customIntro = theme.customIntro;

  if (customIntro?.type === 'gif') {
    return (
      <div className="theme-intro-overlay alien-fullscreen-intro" aria-hidden="true">
        <Image
          className="alien-intro-gif"
          src={customIntro.image}
          alt=""
          fill
          sizes="100vw"
          unoptimized
          priority
        />
        <div className="alien-intro-tint" />
        <div className="alien-intro-content">
          <p className="theme-intro-kicker">Level {level.level}</p>
          <h2>{level.label}</h2>
          <p>{theme.introSubtitle}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="theme-intro-overlay" aria-hidden="true">
      <div className="theme-intro-card">
        <div className="theme-intro-emoji">{theme.introEmoji}</div>
        <p className="theme-intro-kicker">Level {level.level}</p>
        <h2 className="theme-intro-title">{level.label}</h2>
        <p className="theme-intro-subtitle">{theme.introSubtitle || level.label}</p>
      </div>
    </div>
  );
}
