import { useState } from 'react';
import { Headphones, Laptop, Mic, Monitor, Package } from 'lucide-react';
import { sanitizeImageUrl } from '@/lib/format';
import { cn } from '@/lib/utils';

interface ProductThumbnailProps {
  name: string;
  category: string;
  imageUrl?: string | null;
  className?: string;
}

function CategoryFallbackIcon({ category }: { category: string }) {
  const key = category.toLowerCase();
  if (key.includes('laptop')) return <Laptop className="h-9 w-9 text-zinc-400" aria-hidden="true" />;
  if (key.includes('headphone') || key.includes('audio')) {
    return <Headphones className="h-9 w-9 text-zinc-400" aria-hidden="true" />;
  }
  if (key.includes('mic')) return <Mic className="h-9 w-9 text-zinc-400" aria-hidden="true" />;
  if (key.includes('monitor') || key.includes('display')) {
    return <Monitor className="h-9 w-9 text-zinc-400" aria-hidden="true" />;
  }
  return <Package className="h-9 w-9 text-zinc-400" aria-hidden="true" />;
}

export function ProductThumbnail({
  name,
  category,
  imageUrl,
  className,
}: ProductThumbnailProps) {
  const [failed, setFailed] = useState(false);
  const safeSrc = sanitizeImageUrl(imageUrl);

  return (
    <div
      className={cn(
        'flex items-center justify-center overflow-hidden rounded-xl bg-surface-muted/70',
        className,
      )}
    >
      {safeSrc && !failed ? (
        <img
          src={safeSrc}
          alt={name}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-contain p-2"
        />
      ) : (
        <CategoryFallbackIcon category={category} />
      )}
    </div>
  );
}
