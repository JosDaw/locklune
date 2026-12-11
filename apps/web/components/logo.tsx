import Image from 'next/image';

/** The Locklune mark: the app icon artwork, sized by the `className` you pass (e.g. `h-5 w-5`). */
export function MoonMark({
  title = 'Locklune',
  className = '',
}: {
  title?: string;
  className?: string;
}) {
  return (
    <Image
      src="/locklune-icon.png"
      alt={title}
      width={256}
      height={256}
      className={`rounded-full ${className}`}
    />
  );
}

/** Wordmark + icon lockup (uses the app icon image). */
export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <Image
        src="/locklune-icon.png"
        alt=""
        width={32}
        height={32}
        className="h-8 w-8 rounded-lg"
        priority
      />
      <span className="font-display text-lg font-semibold tracking-tight text-fg">Locklune</span>
    </span>
  );
}
