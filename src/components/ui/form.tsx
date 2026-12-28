'use client'

import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import * as React from 'react'
import {
  Controller,
  FormProvider,
  type ControllerProps,
  type FieldPath,
  type FieldValues,
} from 'react-hook-form'
import { Label } from '@/components/ui/label'
import { cn } from '@/shared/lib/utils'
import { FormFieldContext, FormItemContext, useFormField } from './form-context'

function Form({ ...props }: React.ComponentProps<typeof FormProvider>) {
  return <FormProvider {...props} />
}

function FormField<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>({ ...props }: ControllerProps<TFieldValues, TName>) {
  return (
    <FormFieldContext.Provider value={{ name: props.name }}>
      <Controller {...props} />
    </FormFieldContext.Provider>
  )
}

function FormItem({ className, ...props }: React.ComponentProps<'div'>) {
  const id = React.useId()

  return (
    <FormItemContext.Provider value={{ id }}>
      <div data-slot="form-item" className={cn('grid gap-2', className)} {...props} />
    </FormItemContext.Provider>
  )
}

interface FormLabelProps extends React.ComponentProps<typeof Label> {
  error?: boolean
}

function FormLabel({ className, error: propsError, ...props }: FormLabelProps) {
  const { error: contextError, formItemId } = useFormField()
  const error = propsError ?? !!contextError

  return (
    <Label
      data-slot="form-label"
      data-error={error}
      className={cn('data-[error=true]:text-destructive', className)}
      htmlFor={formItemId}
      {...props}
    />
  )
}

function FormControl({
  children,
  error: propsError,
  ...props
}: Omit<React.HTMLAttributes<HTMLElement>, 'children'> & {
  children: React.ReactElement
  error?: boolean
}) {
  const { error: contextError, formItemId, formDescriptionId, formMessageId } = useFormField()
  const error = propsError ?? !!contextError

  return useRender({
    render: children,
    props: mergeProps<'div'>(
      {
        'data-slot': 'form-control',
        id: formItemId,
        'aria-describedby': !error
          ? `${formDescriptionId}`
          : `${formDescriptionId} ${formMessageId}`,
        'aria-invalid': error,
      } as React.ComponentProps<'div'>,
      props,
    ),
  })
}

function FormDescription({ className, ...props }: React.ComponentProps<'p'>) {
  const { formDescriptionId } = useFormField()

  return (
    <p
      data-slot="form-description"
      id={formDescriptionId}
      className={cn('text-muted-foreground text-sm', className)}
      {...props}
    />
  )
}

function FormMessage({ className, ...props }: React.ComponentProps<'p'>) {
  const { error: contextError, formMessageId } = useFormField()
  const body = contextError ? String(contextError?.message ?? '') : props.children

  if (!body || (Array.isArray(body) && body.length === 0)) {
    return null
  }

  return (
    <p
      data-slot="form-message"
      id={formMessageId}
      className={cn('text-destructive text-sm', className)}
      {...props}
    >
      {body}
    </p>
  )
}

export { Form, FormItem, FormLabel, FormControl, FormDescription, FormMessage, FormField }
