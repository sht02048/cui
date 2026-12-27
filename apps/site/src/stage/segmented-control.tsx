import "./segmented-control.css";

import { useId } from "react";

export interface SegmentedControlProps<Option extends string> {
  label: string;
  options: readonly Option[];
  value: Option;
  onChange: (option: Option) => void;
}

export function SegmentedControl<Option extends string>({
  label,
  options,
  value,
  onChange,
}: SegmentedControlProps<Option>) {
  const name = useId();
  return (
    <div className="segments" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <label key={option}>
          <input
            type="radio"
            name={name}
            value={option}
            checked={option === value}
            onChange={() => onChange(option)}
          />
          {option}
        </label>
      ))}
    </div>
  );
}

export function ControlRow<Option extends string>(props: SegmentedControlProps<Option>) {
  return (
    <div className="control-row">
      <div>
        <div className="control-name">{props.label}</div>
        <div className="control-values">{props.options.join(" | ")}</div>
      </div>
      <SegmentedControl {...props} />
    </div>
  );
}
