import { createFormHook } from '@tanstack/react-form'
import { SelectField, SubmitButton, TextField } from './fields'
import { fieldContext, formContext } from './form-context'

export const { useAppForm } = createFormHook({
  fieldContext,
  formContext,
  fieldComponents: { TextField, SelectField },
  formComponents: { SubmitButton },
})
