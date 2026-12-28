import { useStore } from '@tanstack/react-store'
import type * as React from 'react'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/shared/lib/utils'
import { useFieldContext, useFormContext } from './form-context'

interface CommonProps {
  label: React.ReactNode
  labelClassName?: string
  description?: React.ReactNode
  /** Classes of the wrapper around label, control and messages. */
  className?: string
}

/** A field shows its error once it was left or the form was submitted. */
function useShownField(id: string | undefined, description: React.ReactNode) {
  const field = useFieldContext<string | number>()
  const value = useStore(field.store, (state) => state.value)
  const first: unknown = useStore(field.store, (state) => state.meta.errors[0])
  const isBlurred = useStore(field.store, (state) => state.meta.isBlurred)
  const submitted = useStore(field.form.store, (state) => state.submissionAttempts > 0)
  // Schemas report issue objects, function validators report strings.
  const message =
    typeof first === 'string' ? first : (first as { message?: string } | undefined)?.message
  const error = isBlurred || submitted ? message : undefined
  const controlId = id ?? field.name
  const errorId = `${controlId}-error`
  const descriptionId = `${controlId}-description`
  const aria = {
    'aria-invalid': error ? true : undefined,
    'aria-describedby':
      [description ? descriptionId : '', error ? errorId : ''].join(' ').trim() || undefined,
  }
  return { field, value, error, controlId, errorId, descriptionId, aria }
}

type TextFieldProps = CommonProps &
  Omit<React.ComponentProps<'input'>, 'value' | 'onChange' | 'onBlur' | 'className'> & {
    inputClassName?: string
    multiline?: boolean
    /** Shown beside the control, such as its button. */
    trailing?: React.ReactNode
  }

export function TextField({
  label,
  labelClassName,
  description,
  className,
  inputClassName,
  multiline,
  trailing,
  id,
  name,
  ...props
}: TextFieldProps) {
  const { field, value, error, controlId, errorId, descriptionId, aria } = useShownField(
    id,
    description,
  )
  const control = {
    ...aria,
    id: controlId,
    name: name ?? field.name,
    // An emptied number field stays empty, for validation to report, instead of turning into 0.
    value: Number.isNaN(value) ? '' : value,
    className: inputClassName,
    onBlur: () => {
      field.handleBlur()
      // So that leaving an untouched field reports it too.
      void field.validate('change')
    },
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const next = event.target.value
      field.handleChange(
        typeof value === 'number' ? (next === '' ? Number.NaN : Number(next)) : next,
      )
    },
  }
  const input = multiline ? (
    <Textarea {...(props as React.ComponentProps<'textarea'>)} {...control} />
  ) : (
    <Input {...props} {...control} />
  )

  return (
    <Field className={className}>
      <FieldLabel htmlFor={controlId} className={labelClassName}>
        {label}
      </FieldLabel>
      {trailing ? (
        <div className="flex gap-2">
          {input}
          {trailing}
        </div>
      ) : (
        input
      )}
      <FieldError id={errorId} role="alert" className="text-xs" errors={error ? [error] : []} />
      {description ? (
        <FieldDescription id={descriptionId} className="text-xs">
          {description}
        </FieldDescription>
      ) : null}
    </Field>
  )
}

type SelectFieldProps = CommonProps & {
  options: Array<{ value: string; label: React.ReactNode; disabled?: boolean }>
  /** Replaces the default, which stores the value in the field. */
  onValueChange?: (value: string) => void
  disabled?: boolean
  id?: string
  triggerClassName?: string
}

export function SelectField({
  label,
  labelClassName,
  description,
  className,
  options,
  onValueChange,
  disabled,
  id,
  triggerClassName,
}: SelectFieldProps) {
  const { field, value, error, controlId, errorId, descriptionId, aria } = useShownField(
    id,
    description,
  )

  return (
    <Field className={className}>
      <FieldLabel htmlFor={controlId} className={labelClassName}>
        {label}
      </FieldLabel>
      <Select
        value={String(value || (options[0]?.value ?? ''))}
        // Radix can report '' while the options of a new value are not there yet.
        onValueChange={(next) => next && (onValueChange ?? field.handleChange)(next)}
        disabled={disabled}
      >
        <SelectTrigger {...aria} id={controlId} className={cn('w-full', triggerClassName)}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value} disabled={option.disabled}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <FieldError id={errorId} role="alert" className="text-xs" errors={error ? [error] : []} />
      {description ? (
        <FieldDescription id={descriptionId} className="text-xs">
          {description}
        </FieldDescription>
      ) : null}
    </Field>
  )
}

export function SubmitButton({ disabled, ...props }: React.ComponentProps<typeof Button>) {
  const form = useFormContext()
  const isSubmitting = useStore(form.store, (state) => state.isSubmitting)
  return <Button type="submit" disabled={disabled || isSubmitting} {...props} />
}
