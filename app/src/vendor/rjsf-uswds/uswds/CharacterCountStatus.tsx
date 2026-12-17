import { useEffect, useRef, useState } from 'react';
import { getCountMessage } from '../utilities/characterCount.js';
import { classNames } from '../utilities/uswdsOptions.js';

/** USWDS waits this long after typing stops before updating screen readers. */
const SR_STATUS_DEBOUNCE_MS = 1200;
/** Short delay USWDS uses for the live region's setup and for recovery. */
const AT_DEFER_MS = 100;

export interface CharacterCountStatusProps {
  /** Id of the limit message, referenced by the field's `aria-describedby`. */
  id: string;
  length: number;
  maxLength: number;
}

/**
 * The three elements USWDS's character-count script maintains after the
 * form group: the limit message (kept for `aria-describedby`, visually
 * hidden), the visible status, and a screen-reader status that updates only
 * once typing pauses so each keystroke is not announced.
 */
export function CharacterCountStatus({ id, length, maxLength }: CharacterCountStatusProps) {
  const message = getCountMessage(length, maxLength);
  const overLimit = length > maxLength;
  const srMessage = overLimit ? `Character limit exceeded. ${message}` : message;

  const [srStatus, setSrStatus] = useState({ text: srMessage, assertive: false });
  // USWDS adds aria-live shortly after render so the initial text is not
  // announced as an update on page load.
  const [live, setLive] = useState(false);
  const wasOverLimit = useRef(overLimit);

  useEffect(() => {
    const timer = window.setTimeout(() => setLive(true), AT_DEFER_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    // Getting back under the limit is announced promptly; everything else
    // waits for a pause in typing.
    const crossedUnderLimit = wasOverLimit.current && !overLimit;
    wasOverLimit.current = overLimit;
    const timer = window.setTimeout(
      () => setSrStatus({ text: srMessage, assertive: overLimit }),
      crossedUnderLimit ? AT_DEFER_MS : SR_STATUS_DEBOUNCE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [srMessage, overLimit]);

  let ariaLive: 'polite' | 'assertive' | undefined;
  if (live) {
    ariaLive = srStatus.assertive ? 'assertive' : 'polite';
  }

  return (
    <>
      <span id={id} className="usa-character-count__message usa-sr-only">
        You can enter up to {maxLength} characters
      </span>
      <div
        className={classNames(
          'usa-character-count__status',
          'usa-hint',
          overLimit && 'usa-character-count__status--invalid',
        )}
        aria-hidden="true"
      >
        {message}
      </div>
      <div className="usa-character-count__sr-status usa-sr-only" aria-live={ariaLive}>
        {srStatus.text}
      </div>
    </>
  );
}
