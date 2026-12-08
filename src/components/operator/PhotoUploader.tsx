import { ImagePlus } from 'lucide-react';

type PhotoUploaderProps = {
  imageUrls: string[];
  onSelect: (files: File[]) => void;
  onRemove: (index: number) => void;
  onMove: (fromIndex: number, toIndex: number) => void;
};

export function PhotoUploader({ imageUrls, onSelect, onRemove, onMove }: PhotoUploaderProps) {
  return (
    <section className="rounded-app border border-white/80 bg-white/84 p-5 shadow-card">
      <h2 className="font-display text-3xl font-semibold tracking-[-0.04em] text-merlot-900">
        Profile photos
      </h2>
      <p className="mt-1 text-sm text-ink-600">The first photo is your cover in Discover.</p>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {imageUrls.map((url, index) => (
          <div
            key={url + index}
            className="overflow-hidden rounded-2xl border border-blush-100 bg-cream-50"
          >
            <div className="relative">
              <img
                src={url}
                alt={`Profile photo ${index + 1}`}
                className="aspect-[3/4] w-full object-cover"
              />
              {index === 0 && (
                <span className="absolute bottom-2 left-2 rounded-full bg-black/70 px-2 py-1 text-xs font-bold text-white">
                  Cover
                </span>
              )}
            </div>
            <div className="flex flex-wrap justify-around px-1 text-xs font-bold text-merlot-900">
              {index > 0 && (
                <button
                  className="min-h-11 px-1"
                  type="button"
                  aria-label={`Move photo ${index + 1} earlier`}
                  onClick={() => onMove(index, index - 1)}
                >
                  Earlier
                </button>
              )}
              {index + 1 < imageUrls.length && (
                <button
                  className="min-h-11 px-1"
                  type="button"
                  aria-label={`Move photo ${index + 1} later`}
                  onClick={() => onMove(index, index + 1)}
                >
                  Later
                </button>
              )}
              <button
                className="min-h-11 px-1"
                type="button"
                aria-label={`Remove photo ${index + 1}`}
                onClick={() => onRemove(index)}
              >
                Remove
              </button>
            </div>
          </div>
        ))}
        <label className="relative flex aspect-[3/4] cursor-pointer flex-col items-center justify-center gap-2 self-start rounded-2xl border border-dashed border-blush-500 bg-cream-50 text-sm font-bold text-merlot-900 focus-within:ring-2 focus-within:ring-blush-500">
          <ImagePlus size={24} aria-hidden="true" /> Add photos
          <input
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            type="file"
            accept="image/*"
            multiple
            onChange={(event) => {
              const files = Array.from(event.currentTarget.files ?? []);
              event.currentTarget.value = '';
              if (files.length) onSelect(files);
            }}
          />
        </label>
      </div>
    </section>
  );
}
