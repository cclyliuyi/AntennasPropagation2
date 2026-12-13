import { useState, type ComponentProps } from 'react';

type Props = Omit<ComponentProps<'input'>, 'type' | 'value' | 'onChange' | 'onBlur'> & {
  value: number;
  onValue: (value: number) => void;
};

// Allow intermediate text (e.g. "3" while typing 300 km) without ever passing
// out-of-range values to the simulation. Blur restores the last valid value.
export function ParameterInput({ value, onValue, ...props }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      {...props}
      type="number"
      value={draft ?? value}
      onChange={({ currentTarget: input }) => {
        const { valueAsNumber, validity } = input;
        if (!Number.isFinite(valueAsNumber) || validity.rangeUnderflow || validity.rangeOverflow) {
          setDraft(input.value);
          return;
        }
        setDraft(null);
        onValue(valueAsNumber);
      }}
      aria-invalid={draft !== null}
      onBlur={() => setDraft(null)}
    />
  );
}
