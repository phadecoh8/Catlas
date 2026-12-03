import Image from 'next/image';

type CatlasLogoProps = {
  className?: string;
};

export function CatlasLogo({
  className,
}: CatlasLogoProps) {
  return (
    <span
      aria-hidden="true"
      className={`catlas-logo ${className ?? ''}`}
    >
      <Image
        alt=""
        className="catlas-logo-image catlas-logo-light"
        height={213}
        src="/logo-light.png"
        width={354}
      />
      <Image
        alt=""
        className="catlas-logo-image catlas-logo-dark"
        height={204}
        src="/logo-dark.png"
        width={351}
      />
    </span>
  );
}
