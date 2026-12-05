type Props = {
  id: string;
  alt: string;
  size?: 'thumb' | 'full';
  className?: string;
  width?: number;
  height?: number;
  priority?: boolean;
};

/** The app's address of a stored photo; the route checks that it's the user's own. */
export function photoUrl(id: string, size: 'thumb' | 'full' = 'full') {
  return `/api/photos/${id}${size === 'thumb' ? '?size=thumb' : ''}`;
}

// Plain <img>, not next/image: photos need the session cookie, which the optimizer doesn't send.
export default function PhotoImg({
  id,
  alt,
  size = 'thumb',
  className,
  width,
  height,
  priority,
}: Props) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={photoUrl(id, size)}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      className={className}
    />
  );
}
