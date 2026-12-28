import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vite-plus/test'
import { z } from 'zod'
import { useAppForm } from '@/shared/ui/form'

const schema = z.object({ email: z.email('Bad email'), port: z.number().max(10, 'Too big') })

function Harness({ onSubmit }: { onSubmit: (value: unknown) => void }) {
  const form = useAppForm({
    defaultValues: { email: '', port: 1 },
    validators: { onChange: schema },
    onSubmit: ({ value }) => onSubmit(value),
  })
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
      noValidate
    >
      <form.AppField name="email">{(field) => <field.TextField label="Email" />}</form.AppField>
      <form.AppField name="port">
        {(field) => <field.TextField type="number" label="Port" />}
      </form.AppField>
      <form.AppForm>
        <form.SubmitButton>Send</form.SubmitButton>
      </form.AppForm>
    </form>
  )
}

const type = (label: string, value: string) =>
  act(async () => void fireEvent.change(screen.getByLabelText(label), { target: { value } }))
const leave = (label: string) => act(async () => void fireEvent.blur(screen.getByLabelText(label)))
const send = () => act(async () => void fireEvent.click(screen.getByRole('button')))

describe('shared form', () => {
  it('reports a field once it is left, and follows the typing afterwards', async () => {
    render(<Harness onSubmit={vi.fn()} />)

    await type('Email', 'ada')
    expect(screen.queryByRole('alert')).toBeNull()

    await leave('Email')
    expect(screen.getByRole('alert').textContent).toBe('Bad email')
    expect(screen.getByLabelText('Email').getAttribute('aria-invalid')).toBe('true')

    await type('Email', 'ada@example.com')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('reports an untouched field that is left', async () => {
    render(<Harness onSubmit={vi.fn()} />)
    await leave('Email')
    expect(screen.getByRole('alert').textContent).toBe('Bad email')
  })

  it('submits only valid values, with numbers kept as numbers', async () => {
    const onSubmit = vi.fn()
    render(<Harness onSubmit={onSubmit} />)

    await send()
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toBe('Bad email')

    await type('Email', 'ada@example.com')
    await type('Port', '7')
    await send()
    expect(onSubmit).toHaveBeenCalledWith({ email: 'ada@example.com', port: 7 })
  })

  it('leaves an emptied number field empty instead of turning it into 0', async () => {
    const onSubmit = vi.fn()
    render(<Harness onSubmit={onSubmit} />)

    await type('Email', 'ada@example.com')
    await type('Port', '')
    await send()

    expect(screen.getByLabelText<HTMLInputElement>('Port').value).toBe('')
    expect(screen.getByRole('alert')).toBeTruthy()
    expect(onSubmit).not.toHaveBeenCalled()
  })
})
