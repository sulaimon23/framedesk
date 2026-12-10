import { useState } from 'react';
import { ImageOff } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ThumbnailProps {
  src: string | null;
  className?: string;
  /** Larger placeholder icon for the hero image. */
  large?: boolean;
}

/** Decorative thumbnail; a missing/broken URL (e.g. a partial response) renders a placeholder. */
export function Thumbnail({ src, className, large }: ThumbnailProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = src && failedSrc !== src;
  // A span (styled as a flex box) so it is valid inside buttons and links.
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted text-muted-foreground',
        className,
      )}
    >
      {showImage ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          onError={() => setFailedSrc(src)}
          className="size-full object-cover"
        />
      ) : (
        <ImageOff aria-hidden className={large ? 'size-8' : 'size-4'} />
      )}
    </span>
  );
}
