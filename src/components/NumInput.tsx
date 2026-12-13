import { useEffect, useState } from 'react';

/** Numeric input that lets you clear the field while typing. */
export function NumInput({ value, onChange, placeholder, decimal = false, className, ariaLabel }: {
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  placeholder?: string;
  decimal?: boolean;
  className?: string;
  ariaLabel?: string;
}) {
  const [text, setText] = useState(value === undefined ? '' : String(value));
  useEffect(() => {
    setText((t) => (Number(t) === value && t !== '' ? t : value === undefined ? '' : String(value)));
  }, [value]);
  return (
    <input
      className={className}
      aria-label={ariaLabel}
      inputMode={decimal ? 'decimal' : 'numeric'}
      placeholder={placeholder}
      value={text}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        const t = e.target.value.replace(decimal ? /[^0-9.]/g : /[^0-9]/g, '');
        setText(t);
        onChange(t === '' || t === '.' ? undefined : Number(t));
      }}
    />
  );
}
