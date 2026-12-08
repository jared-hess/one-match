import { useEffect, useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import {
  acceptedPhotoTypes,
  maxProfilePhotos,
  validatePhotoSelection
} from '../../lib/memberPhotos';

function PhotoPreview({ file, index }: { file: File; index: number }) {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const preview = URL.createObjectURL(file);
    if (image.current) image.current.src = preview;
    return () => URL.revokeObjectURL(preview);
  }, [file]);
  return (
    <img ref={image} alt={`Selected photo ${index + 1}`} className="h-full w-full object-cover" />
  );
}

export function ProfilePhotoPicker({
  photos,
  previews,
  onChange
}: {
  photos: (File | string)[];
  previews: Map<string, string>;
  onChange: (photos: (File | string)[]) => void;
}) {
  const [error, setError] = useState('');
  return (
    <fieldset>
      <legend className="text-sm font-bold text-ink-900">Profile photos (optional)</legend>
      <p className="mt-1 text-sm text-ink-600">
        Add up to six photos. Your first photo is your cover.
      </p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {photos.map((photo, i) => (
          <div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-blush-100" key={i}>
            {typeof photo !== 'string' ? (
              <PhotoPreview file={photo} index={i} />
            ) : previews.has(photo) ? (
              <img
                src={previews.get(photo)}
                alt={`Saved photo ${i + 1}`}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="grid h-full place-content-center px-2 text-center text-xs text-ink-600">
                Photo {i + 1}
              </span>
            )}
            <button
              type="button"
              aria-label={`Remove photo ${i + 1}`}
              className="absolute right-0 top-0 grid h-11 w-11 place-items-center text-white"
              onClick={() => {
                onChange(photos.filter((_, index) => index !== i));
                setError('');
              }}
            >
              <span className="rounded-full bg-black/70 p-1">
                <X size={16} />
              </span>
            </button>
            {i === 0 ? (
              <span className="absolute bottom-2 left-2 rounded-full bg-black/70 px-2 py-1 text-xs font-bold text-white">
                Cover
              </span>
            ) : (
              <button
                type="button"
                aria-label={`Make photo ${i + 1} the cover`}
                className="absolute inset-x-0 bottom-0 min-h-11 bg-black/70 text-xs font-bold text-white"
                onClick={() => onChange([photo, ...photos.filter((_, index) => index !== i)])}
              >
                Make cover
              </button>
            )}
          </div>
        ))}
        {photos.length < maxProfilePhotos && (
          <label className="relative flex aspect-[3/4] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-blush-500 bg-cream-50 text-xs font-bold text-merlot-900 focus-within:ring-2 focus-within:ring-blush-500">
            <ImagePlus aria-hidden="true" size={24} />
            Add photos
            <input
              type="file"
              multiple
              accept={acceptedPhotoTypes}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              onChange={(event) => {
                const selection = Array.from(event.target.files ?? []);
                event.target.value = '';
                const message = validatePhotoSelection(selection, photos.length + selection.length);
                setError(message);
                if (!message) onChange([...photos, ...selection]);
              }}
            />
          </label>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-merlot-900">
          {error}
        </p>
      )}
    </fieldset>
  );
}
