import { Heart, X } from 'lucide-react';
import type { SwipeDirection } from '../../types';

export function SwipeActions({
  onAction,
  disabled
}: {
  onAction: (direction: SwipeDirection) => void;
  disabled: boolean;
}) {
  return (
    <fieldset className="floating-decisions" disabled={disabled}>
      <legend className="sr-only">Profile actions</legend>
      <button type="button" className="pass" onClick={() => onAction('left')}>
        <X aria-hidden="true" size={20} />
        Pass
      </button>
      <button type="button" className="like" onClick={() => onAction('right')}>
        <Heart aria-hidden="true" size={20} fill="currentColor" />
        Like
      </button>
    </fieldset>
  );
}
