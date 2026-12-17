import { useCallback, useRef, useState, type ChangeEvent } from 'react';
import {
  useFileWidgetProps,
  type FileInfoType,
  type FormContextType,
  type RJSFSchema,
  type StrictRJSFSchema,
  type WidgetProps,
} from '@rjsf/utils';
import { Button } from '../uswds/elements.js';
import { widgetDescribedBy } from '../utilities/describedBy.js';
import { classNames } from '../utilities/uswdsOptions.js';

/** The 1x1 transparent image USWDS shows behind its file-type icons. */
const SPACER_GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const INVALID_TYPE_MESSAGE = 'Error: This is not a valid file type.';
const PREVIEWABLE_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);

/** The USWDS icon modifier for files that have no image preview. */
function fallbackPreviewClass(fileName: string): string {
  const extension = fileName.split('.').pop()?.toLowerCase();
  switch (extension) {
    case 'pdf':
      return 'usa-file-input__preview-image--pdf';
    case 'doc':
    case 'docx':
    case 'pages':
      return 'usa-file-input__preview-image--word';
    case 'xls':
    case 'xlsx':
    case 'numbers':
      return 'usa-file-input__preview-image--excel';
    case 'mov':
    case 'mp4':
      return 'usa-file-input__preview-image--video';
    default:
      return 'usa-file-input__preview-image--generic';
  }
}

/** Mirrors USWDS's `accept` check, which also guards files dropped onto the input. */
function allFilesAccepted(files: FileList, accept: string): boolean {
  const acceptedTypes = accept
    .split(',')
    .map((type) => type.trim())
    .filter(Boolean);
  return Array.from(files).every((file) =>
    acceptedTypes.some(
      (type) => file.name.indexOf(type) > 0 || file.type.includes(type.replace(/\*/g, '')),
    ),
  );
}

function FilePreview({ fileInfo }: { fileInfo: FileInfoType }) {
  const { dataURL, name, type } = fileInfo;
  const showsImage = Boolean(dataURL) && PREVIEWABLE_IMAGE_TYPES.has(type);
  const [failed, setFailed] = useState(false);
  const useFallback = !showsImage || failed;
  return (
    <div className="usa-file-input__preview" aria-hidden="true">
      <img
        src={useFallback ? SPACER_GIF : (dataURL ?? SPACER_GIF)}
        alt=""
        className={classNames(
          'usa-file-input__preview-image',
          useFallback && fallbackPreviewClass(name),
        )}
        onError={() => setFailed(true)}
      />
      {name}
    </div>
  );
}

/**
 * Renders `format: data-url` strings as the USWDS file input.
 *
 * USWDS's file-input script turns a plain `usa-file-input` input into a drop
 * zone with instructions, a screen-reader status and file previews. That
 * script rewrites the DOM outside React, so the theme renders the same
 * enhanced structure, classes and messages itself.
 */
export default function FileWidget<
  T = any,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = any,
>(props: WidgetProps<T, S, F>) {
  const {
    id,
    htmlName,
    value,
    required,
    disabled,
    readonly,
    autofocus,
    multiple = false,
    options,
    onChange,
  } = props;
  const { filesInfo, handleChange } = useFileWidgetProps(value, onChange, multiple);
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [invalidType, setInvalidType] = useState(false);

  const isDisabled = Boolean(disabled || readonly);
  const accept = options.accept ? String(options.accept) : undefined;
  const itemsLabel = multiple ? 'files' : 'file';
  const defaultAriaLabel = `Drag ${itemsLabel} here or choose from folder`;
  const fileNames = filesInfo.map((fileInfo) => fileInfo.name);
  const hasFiles = fileNames.length > 0;
  const changeText = fileNames.length > 1 ? 'Change files' : 'Change file';

  let status = `No ${itemsLabel} selected.`;
  if (fileNames.length === 1) {
    status = `You have selected the file: ${fileNames[0]}`;
  } else if (fileNames.length > 1) {
    status = `You have selected ${fileNames.length} files: ${fileNames.join(', ')}`;
  }

  let ariaLabel = hasFiles ? changeText : defaultAriaLabel;
  if (invalidType) {
    ariaLabel = `${INVALID_TYPE_MESSAGE} ${defaultAriaLabel}`;
  }

  const handleInputChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const { files } = event.target;
      if (!files) {
        return;
      }
      if (accept && files.length > 0 && !allFilesAccepted(files, accept)) {
        setInvalidType(true);
        event.target.value = '';
        onChange(multiple ? [] : options.emptyValue);
        return;
      }
      setInvalidType(false);
      // handleChange is async; a DOM event handler cannot await it.
      void handleChange(files);
    },
    [accept, handleChange, multiple, onChange, options.emptyValue],
  );

  const handleRemove = useCallback(() => {
    if (inputRef.current) {
      inputRef.current.value = '';
    }
    setInvalidType(false);
    onChange(multiple ? [] : options.emptyValue);
  }, [multiple, onChange, options.emptyValue]);

  return (
    <>
      <div className={classNames('usa-file-input', isDisabled && 'usa-file-input--disabled')}>
        {isDisabled ? null : (
          <div className="usa-sr-only" aria-live="polite">
            {status}
          </div>
        )}
        <div
          className={classNames(
            'usa-file-input__target',
            dragging && 'usa-file-input--drag',
            invalidType && 'has-invalid-file',
          )}
          onDragOver={() => setDragging(true)}
          onDragLeave={() => setDragging(false)}
          onDrop={() => setDragging(false)}
        >
          <div className="usa-file-input__box" />
          {hasFiles ? (
            <div className="usa-file-input__preview-heading">
              {fileNames.length > 1 ? `${fileNames.length} files selected` : 'Selected file'}{' '}
              <span className="usa-file-input__choose">{changeText}</span>
            </div>
          ) : null}
          <div className="usa-file-input__instructions" aria-hidden="true" hidden={hasFiles}>
            <span className="usa-file-input__drag-text">Drag {itemsLabel} here or</span>{' '}
            <span className="usa-file-input__choose">choose from folder</span>
          </div>
          {filesInfo.map((fileInfo, index) => (
            <FilePreview key={`${fileInfo.name}-${index}`} fileInfo={fileInfo} />
          ))}
          {invalidType ? (
            <div className="usa-file-input__accepted-files-message" aria-hidden="true">
              {INVALID_TYPE_MESSAGE}
            </div>
          ) : null}
          <input
            ref={inputRef}
            id={id}
            name={htmlName || id}
            className="usa-file-input__input"
            type="file"
            accept={accept}
            multiple={multiple}
            // A chosen file satisfies the requirement even though the native
            // input cannot be given a value.
            required={hasFiles ? false : required}
            disabled={isDisabled}
            autoFocus={autofocus}
            onChange={handleInputChange}
            aria-label={ariaLabel}
            aria-describedby={widgetDescribedBy(props)}
          />
        </div>
      </div>
      {hasFiles && !isDisabled ? (
        <Button variant="unstyled" className="rjsf-uswds-file-remove" onClick={handleRemove}>
          {fileNames.length > 1 ? 'Remove selected files' : 'Remove selected file'}
        </Button>
      ) : null}
    </>
  );
}
