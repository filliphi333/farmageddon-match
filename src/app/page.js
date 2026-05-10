import Image from 'next/image';
import AnimalMatchGame from '@/components/AnimalMatchGame';

export default function Home() {
  return (
    <main className="game-page px-3 py-4 sm:px-6 sm:py-8">
      <video
        className="background-video"
        autoPlay
        muted
        loop
        playsInline
        aria-hidden="true"
      >
        <source src="/videos/farm-background.mp4" type="video/mp4" />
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
          <AnimalMatchGame />
        </div>
      </section>
    </main>
  );
}
