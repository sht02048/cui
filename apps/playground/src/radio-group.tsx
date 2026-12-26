export interface RadioGroupProps<Option extends string> {
  legend: string;
  options: readonly Option[];
  value: Option;
  onChange: (option: Option) => void;
}

export function RadioGroup<Option extends string>({
  legend,
  options,
  value,
  onChange,
}: RadioGroupProps<Option>) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      {options.map((option) => (
        <label key={option}>
          <input
            type="radio"
            name={legend}
            value={option}
            checked={option === value}
            onChange={() => onChange(option)}
          />
          {option}
        </label>
      ))}
    </fieldset>
  );
}
