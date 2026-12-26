import Image from 'next/image';

type CatlasLogoProps = {
  className?: string;
  variant?: 'theme' | 'light';
};

export function CatlasLogo({
  className,
  variant = 'theme',
}: CatlasLogoProps) {
  if (variant === 'light') {
    return (
      <span
        aria-hidden="true"
        className={`catlas-logo ${className ?? ''}`}
      >
        <Image
          alt=""
          className="catlas-logo-image"
          height={396}
          src="/logo-light-enhanced.png"
          width={548}
        />
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`catlas-logo ${className ?? ''}`}
    >
      <Image
        alt=""
        className="catlas-logo-image catlas-logo-light"
        height={396}
        src="/logo-light-enhanced.png"
        width={548}
      />
      <Image
        alt=""
        className="catlas-logo-image catlas-logo-dark"
        height={452}
        src="/logo-dark-enhanced.png"
        width={488}
      />
    </span>
  );
}
