import { useId } from 'react'
import { Input } from '@/components/ui/input'
import { Slider } from '@/components/ui/slider'

/** A slider for feel and a number box for precision, both on the same value. */
export function NumberSlider({
  label,
  value,
  min = 0,
  max,
  step,
  onChange,
}: Readonly<{
  label: string
  value: number
  min?: number
  max: number
  step: number
  onChange: (value: number) => void
}>) {
  const labelId = useId()
  const commit = (next: number) => {
    if (Number.isFinite(next)) onChange(Math.min(max, Math.max(min, next)))
  }

  return (
    <div className="grid grid-cols-[6rem_1fr_6rem] items-center gap-3">
      <span id={labelId} className="text-sm">
        {label}
      </span>
      <Slider
        aria-labelledby={labelId}
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={(next) => commit(Array.isArray(next) ? next[0]! : (next as number))}
      />
      <Input
        type="number"
        aria-labelledby={labelId}
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(event) => commit(event.target.valueAsNumber)}
      />
    </div>
  )
}
