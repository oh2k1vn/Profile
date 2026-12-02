import { NumericFormat } from 'react-number-format';

interface FormattedNumberInputProps {
  id?: string;
  value: number | undefined;
  onChange: (value: number) => void;
  placeholder?: string;
  decimalScale?: number;
  className?: string;
}

export default function FormattedNumberInput({
  id,
  value,
  onChange,
  placeholder = '0',
  decimalScale = 0,
  className = 'glass-input w-full rounded-2xl px-3 py-2 text-sm tabular-nums',
}: FormattedNumberInputProps) {
  return (
    <NumericFormat
      id={id}
      value={value === undefined || value === 0 ? '' : value}
      thousandSeparator="."
      decimalSeparator=","
      decimalScale={decimalScale}
      allowNegative={false}
      inputMode={decimalScale > 0 ? 'decimal' : 'numeric'}
      placeholder={placeholder}
      className={className}
      onValueChange={(values) => {
        onChange(values.floatValue ?? 0);
      }}
    />
  );
}
