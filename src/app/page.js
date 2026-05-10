import AnimalMatchGame from '@/Components/AnimalMatchGame';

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

      <section className="game-content mx-auto flex min-h-[calc(100vh-2rem)] w-full max-w-4xl flex-col items-center justify-center gap-3 sm:min-h-[calc(100vh-4rem)] sm:gap-5">
        <header className="text-center text-white drop-shadow-md">
          <h1 className="text-[clamp(2rem,8vw,4.5rem)] font-black leading-none tracking-normal">
            Animal Match-3
          </h1>
          <p className="mt-2 text-sm font-semibold text-white/90 sm:text-base">
            Cute swaps, big cascades, twenty moves.
          </p>
        </header>
        <AnimalMatchGame />
      </section>
    </main>
  );
}
