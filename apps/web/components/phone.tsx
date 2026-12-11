import Image from 'next/image';

/** Floating phone frame around a real screenshot of the app's Today screen. */
export function PhoneMockup() {
  return (
    <div className="relative mx-auto w-[248px] sm:w-[268px]">
      {/* moonlight glow behind the phone */}
      <div
        className="absolute -inset-10 -z-10 rounded-[3rem] blur-3xl"
        style={{
          background: 'radial-gradient(closest-side, rgba(138,162,255,0.35), rgba(138,162,255,0))',
        }}
      />
      <div className="animate-floaty rounded-[2.6rem] border border-line bg-night2 p-3 shadow-[0_50px_120px_-30px_rgba(0,0,0,0.85)]">
        <div className="relative overflow-hidden rounded-[2rem] border border-line bg-night">
          {/* notch */}
          <div className="absolute left-1/2 top-2 h-1.5 w-16 -translate-x-1/2 rounded-full bg-white/10" />
          <Image
            src="/screenshots/today.png"
            alt="The Locklune Today screen: day 4 of a period, the fertile window and ovulation dates, mood and symptoms, and today's log."
            width={413}
            height={863}
            className="h-auto w-full"
            priority
          />
        </div>
      </div>
    </div>
  );
}
