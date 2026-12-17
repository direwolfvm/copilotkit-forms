import {
  useEffect,
  useRef,
  useState,
  type FocusEvent as ReactFocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { classNames } from '../utilities/uswdsOptions.js';

export interface ComboBoxOption {
  /** The value stored when the option is chosen. Must not be empty. */
  value: string;
  /** The text shown in the list and, once chosen, in the input. */
  label: string;
}

export interface ComboBoxProps {
  /** Id of the text input, which is what the field's label points at. */
  id: string;
  /** Name of the hidden select that carries the value in a native submit. */
  name: string;
  options: ComboBoxOption[];
  /** The selected option's value, or `''` when nothing is selected. */
  value: string;
  /** Called with the chosen option's value, or `''` when the selection is cleared. */
  onChange: (value: string) => void;
  onBlur?: () => void;
  onFocus?: () => void;
  /** Id of the element that labels the field; names the option list. */
  labelledBy?: string;
  /** Accessible name for the option list when there is no label element. */
  label?: string;
  describedBy?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  error?: boolean;
  className?: string;
  /**
   * Decides whether an option matches what was typed. Defaults to USWDS's
   * filter: the option text contains the query, ignoring case.
   */
  matches?: (option: ComboBoxOption, query: string) => boolean;
  /**
   * Always list every option, and use what was typed only to move the
   * highlight to the first match. USWDS's time picker works this way.
   */
  disableFiltering?: boolean;
}

const containsQuery = (option: ComboBoxOption, query: string) =>
  option.label.toLowerCase().includes(query);

/**
 * The USWDS combo box, rendered in React.
 *
 * USWDS ships it as a script that turns a `<select>` into a text input with
 * a filterable list. That script rewrites the DOM outside React, so this
 * component renders the same enhanced structure, classes, ARIA attributes
 * and status messages, and follows the same keyboard and focus behavior.
 */
export function ComboBox({
  id,
  name,
  options,
  value,
  onChange,
  onBlur,
  onFocus,
  labelledBy,
  label,
  describedBy,
  placeholder,
  required,
  disabled,
  autoFocus,
  error,
  className,
  matches = containsQuery,
  disableFiltering = false,
}: ComboBoxProps) {
  const selectedOption = options.find((option) => option.value === value);
  const selectedLabel = selectedOption?.label ?? '';

  // `pristine` means the input is showing the selected option untouched, so
  // the list offers every option rather than filtering by that text.
  const [state, setState] = useState({ value, text: selectedLabel, pristine: Boolean(value) });
  if (state.value !== value) {
    // The value changed from outside (new form data, a reset).
    setState({ value, text: selectedLabel, pristine: Boolean(selectedOption) });
  }
  const [open, setOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const listId = `${id}--list`;
  const optionId = (index: number) => `${listId}--option-${index}`;

  const query = state.text.toLowerCase();
  let shown: ComboBoxOption[];
  let firstMatchIndex = -1;
  if (disableFiltering) {
    shown = options;
    if (query && !state.pristine) {
      firstMatchIndex = options.findIndex((option) => matches(option, query));
    }
  } else if (state.pristine || !query) {
    shown = options;
  } else {
    const matching = options.filter((option) => matches(option, query));
    // USWDS lists options that start with the query ahead of the rest.
    shown = [
      ...matching.filter((option) => option.label.toLowerCase().startsWith(query)),
      ...matching.filter((option) => !option.label.toLowerCase().startsWith(query)),
    ];
  }
  const selectedShownIndex = shown.findIndex((option) => option.value === value);
  // With no keyboard position yet, USWDS marks the first match for typed text
  // (when it is not filtering), else the selected option, else the first.
  let activeIndex: number | null = null;
  if (shown.length > 0) {
    let initialIndex = selectedShownIndex >= 0 ? selectedShownIndex : 0;
    if (firstMatchIndex >= 0) {
      initialIndex = firstMatchIndex;
    }
    activeIndex = focusedIndex ?? initialIndex;
  }

  // Keep the highlighted option in view, as USWDS does, except when the
  // pointer moved the highlight (the option is already under the pointer).
  const skipScroll = useRef(false);
  useEffect(() => {
    const list = listRef.current;
    if (!open || activeIndex === null || !list) {
      return;
    }
    if (skipScroll.current) {
      skipScroll.current = false;
      return;
    }
    const option = list.children[activeIndex];
    if (!(option instanceof HTMLElement)) {
      return;
    }
    const optionBottom = option.offsetTop + option.offsetHeight;
    if (optionBottom > list.scrollTop + list.offsetHeight) {
      list.scrollTop = optionBottom - list.offsetHeight;
    }
    if (option.offsetTop < list.scrollTop) {
      list.scrollTop = option.offsetTop;
    }
  }, [open, activeIndex]);

  const focusInput = () => inputRef.current?.focus();
  const focusOption = (index: number) => {
    setFocusedIndex(index);
    // The list may only just have opened; focus once the option is rendered.
    window.requestAnimationFrame(() => {
      const option = listRef.current?.children[index];
      if (option instanceof HTMLElement) {
        option.focus();
      }
    });
  };

  const showList = () => {
    setOpen(true);
    setFocusedIndex(null);
  };
  const hideList = () => {
    setOpen(false);
    setFocusedIndex(null);
  };

  const select = (option: ComboBoxOption) => {
    setState({ value: option.value, text: option.label, pristine: true });
    hideList();
    if (option.value !== value) {
      onChange(option.value);
    }
    focusInput();
  };

  /** Puts the selected option's text back in the input, or empties it. */
  const resetSelection = () => {
    setState({ value, text: selectedLabel, pristine: Boolean(selectedOption) });
  };

  /** Accepts typed text that exactly names an option; otherwise resets. */
  const completeSelection = () => {
    const exact = query
      ? options.find((option) => option.label.toLowerCase() === query)
      : undefined;
    if (exact) {
      setState({ value: exact.value, text: exact.label, pristine: true });
      if (exact.value !== value) {
        onChange(exact.value);
      }
    } else {
      resetSelection();
    }
  };

  const clear = () => {
    setState({ value: '', text: '', pristine: false });
    setFocusedIndex(null);
    if (value) {
      onChange('');
    }
    focusInput();
  };

  const handleRootKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      hideList();
      resetSelection();
      focusInput();
    }
  };

  const handleInputKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      completeSelection();
      hideList();
      // Enter picks an option; it must not also submit the form.
      event.preventDefault();
    } else if (event.key === 'ArrowDown' || event.key === 'Down') {
      setOpen(true);
      if (activeIndex !== null) {
        focusOption(activeIndex);
      }
      event.preventDefault();
    }
  };

  const handleOptionKeyDown = (event: ReactKeyboardEvent<HTMLLIElement>, index: number) => {
    switch (event.key) {
      case 'ArrowDown':
      case 'Down':
        if (index + 1 < shown.length) {
          focusOption(index + 1);
        }
        event.preventDefault();
        break;
      case 'ArrowUp':
      case 'Up':
        if (index > 0) {
          focusOption(index - 1);
        } else {
          // Up from the first option returns to the input and closes the list.
          hideList();
          focusInput();
        }
        event.preventDefault();
        break;
      case 'Enter':
      case ' ':
        select(shown[index]);
        event.preventDefault();
        break;
      default:
    }
  };

  const handleBlur = (event: ReactFocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget;
    if (!(next instanceof Node) || !rootRef.current?.contains(next)) {
      resetSelection();
      hideList();
      onBlur?.();
    }
  };

  const handleFocus = (event: ReactFocusEvent<HTMLDivElement>) => {
    const previous = event.relatedTarget;
    if (!(previous instanceof Node) || !rootRef.current?.contains(previous)) {
      onFocus?.();
    }
  };

  let status = '';
  if (open) {
    status =
      shown.length > 0
        ? `${shown.length} result${shown.length > 1 ? 's' : ''} available.`
        : 'No results.';
  }

  return (
    <div
      ref={rootRef}
      className={classNames(
        'usa-combo-box',
        state.pristine && selectedOption && 'usa-combo-box--pristine',
        className,
      )}
      data-enhanced="true"
      onKeyDown={handleRootKeyDown}
      onBlur={handleBlur}
      onFocus={handleFocus}
    >
      {/* USWDS keeps the original select, hidden, to carry the value in a
          native form submit. */}
      <select
        className="usa-select usa-sr-only usa-combo-box__select"
        name={name}
        aria-hidden="true"
        tabIndex={-1}
        value={selectedOption ? value : ''}
        onChange={() => undefined}
      >
        <option value="">- Select -</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <input
        ref={inputRef}
        id={id}
        className={classNames('usa-combo-box__input', error && 'usa-input--error')}
        type="text"
        role="combobox"
        aria-owns={listId}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-expanded={open}
        aria-activedescendant={open && focusedIndex !== null ? optionId(focusedIndex) : undefined}
        aria-describedby={describedBy}
        aria-invalid={error || undefined}
        autoCapitalize="off"
        autoComplete="off"
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        autoFocus={autoFocus}
        value={state.text}
        onChange={(event) => {
          setState({ value, text: event.target.value, pristine: false });
          showList();
        }}
        onClick={() => {
          if (!open) {
            showList();
          }
        }}
        onKeyDown={handleInputKeyDown}
      />
      <span className="usa-combo-box__clear-input__wrapper" tabIndex={-1}>
        <button
          type="button"
          className="usa-combo-box__clear-input"
          aria-label="Clear the select contents"
          disabled={disabled}
          onClick={clear}
        >
          &nbsp;
        </button>
      </span>
      <span className="usa-combo-box__input-button-separator">&nbsp;</span>
      <span className="usa-combo-box__toggle-list__wrapper" tabIndex={-1}>
        <button
          type="button"
          tabIndex={-1}
          className="usa-combo-box__toggle-list"
          aria-label="Toggle the dropdown list"
          disabled={disabled}
          onClick={() => {
            if (open) {
              hideList();
            } else {
              showList();
            }
            focusInput();
          }}
        >
          &nbsp;
        </button>
      </span>
      <ul
        ref={listRef}
        tabIndex={-1}
        id={listId}
        className="usa-combo-box__list"
        role="listbox"
        aria-labelledby={labelledBy}
        aria-label={labelledBy ? undefined : label}
        hidden={!open}
      >
        {open && shown.length === 0 ? (
          <li className="usa-combo-box__list-option--no-results">No results found</li>
        ) : null}
        {open
          ? shown.map((option, index) => (
              <li
                key={option.value}
                id={optionId(index)}
                className={classNames(
                  'usa-combo-box__list-option',
                  index === activeIndex && 'usa-combo-box__list-option--focused',
                  index === selectedShownIndex && 'usa-combo-box__list-option--selected',
                )}
                role="option"
                aria-setsize={shown.length}
                aria-posinset={index + 1}
                aria-selected={index === selectedShownIndex}
                tabIndex={index === activeIndex ? 0 : -1}
                data-value={option.value}
                onClick={() => select(option)}
                onMouseOver={() => {
                  skipScroll.current = true;
                  setFocusedIndex(index);
                }}
                onKeyDown={(event) => handleOptionKeyDown(event, index)}
              >
                {option.label}
              </li>
            ))
          : null}
      </ul>
      <div className="usa-combo-box__status usa-sr-only" role="status">
        {status}
      </div>
    </div>
  );
}
