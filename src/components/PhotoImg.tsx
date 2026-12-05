type Props = {
  id: string;
  alt: string;
  size?: 'thumb' | 'full';
  className?: string;
  width?: number;
  height?: number;
  priority?: boolean;
};

// Photos are private and served by /api/photos/[id] with the owner's session cookie, so they
// can't go through the next/image optimizer, which fetches images without cookies.
export default function PhotoImg({
  id,
  alt,
  size = 'thumb',
  className,
  width,
  height,
  priority,
}: Props) {
  const src = `/api/photos/${id}${size === 'thumb' ? '?size=thumb' : ''}`;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      className={className}
    />
  );
}
