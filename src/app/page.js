'use client';

import Image from 'next/image';
import { useState } from 'react';
import AnimalMatchGame from '@/components/AnimalMatchGame';
import { normalTheme } from '@/utils/themes/normalTheme';

const DEFAULT_BACKGROUND_VIDEO = '/videos/farm-background.mp4';

export default function Home() {
  const [activeTheme, setActiveTheme] = useState(normalTheme);
  const backgroundVideo = activeTheme.backgroundVideo || DEFAULT_BACKGROUND_VIDEO;
  const isBarnBlizzardTheme = activeTheme.id === 'barn-blizzard';

  return (
    <main className={`game-page ${activeTheme.className} px-3 py-4 sm:px-6 sm:py-8`}>
      <video
        key={backgroundVideo}
        className="background-video"
        autoPlay
        muted
        loop={!isBarnBlizzardTheme}
        playsInline
        aria-hidden="true"
        onLoadedMetadata={(event) => {
          if (isBarnBlizzardTheme && event.currentTarget.duration > 5) {
            event.currentTarget.currentTime = 5;
          }
        }}
        onTimeUpdate={(event) => {
          if (isBarnBlizzardTheme && event.currentTarget.currentTime >= 10) {
            event.currentTarget.currentTime = 5;
            event.currentTarget.play().catch(() => {});
          }
        }}
      >
        <source src={backgroundVideo} type="video/mp4" />
      </video>

      <div className="background-overlay" />

      <section className="game-content mx-auto flex min-h-[calc(100vh-2rem)] w-full max-w-5xl items-center justify-center sm:min-h-[calc(100vh-4rem)]">
        <div className="game-frame">
          <div className="game-logo-wrap" aria-label="Farmageddon Match">
            <Image
              className="game-logo"
              src="/images/farmageddon-logo-v2.png"
              alt="Farmageddon Match"
              width={1533}
              height={992}
              priority
              sizes="(max-width: 640px) 82vw, 420px"
            />
          </div>
          <AnimalMatchGame onThemeChange={setActiveTheme} />
        </div>
      </section>
    </main>
  );
}
