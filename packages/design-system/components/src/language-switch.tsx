export interface LanguageOption {
  value: string;
  /** Shown in its own language, e.g. "العربية". */
  label: string;
}

export interface LanguageSwitchProps {
  /** Accessible name of the group, in the page language. */
  label: string;
  value: string;
  options: LanguageOption[];
  onChange: (value: string) => void;
}

export function LanguageSwitch({ label, value, options, onChange }: LanguageSwitchProps) {
  return (
    <div role="group" aria-label={label} className="inline-flex gap-1 rounded-control border border-border p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          lang={option.value}
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={
            option.value === value
              ? 'rounded-control bg-primary px-3 py-1 text-sm text-primary-contrast'
              : 'rounded-control px-3 py-1 text-sm text-text'
          }
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
