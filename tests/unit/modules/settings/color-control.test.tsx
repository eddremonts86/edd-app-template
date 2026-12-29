import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vite-plus/test'
import { inSrgb, maxChroma, oklchToHex } from '@/modules/settings/model/color'
import type { Oklch } from '@/modules/settings/model/theme'
import { ColorControl } from '@/modules/settings/ui/themes/ColorControl'

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))

describe('ColorControl', () => {
  it('takes the color chosen in the picker and keeps its transparency', () => {
    const onChange = vi.fn()
    render(
      <ColorControl
        value={{ l: 0.855, c: 0, h: 0, alpha: 0.5 }}
        isSet
        onChange={onChange}
        onReset={() => {}}
      />,
    )

    const picker = screen.getByLabelText<HTMLInputElement>('settings.themes.pick')
    expect(picker.type).toBe('color')
    expect(picker.value).toBe('#cfcfcf')

    fireEvent.change(picker, { target: { value: '#3b82f6' } })
    const picked = onChange.mock.calls[0]![0]
    expect(oklchToHex(picked)).toBe('#3b82f6')
    expect(picked.alpha).toBe(0.5)
  })

  it('gives the vividness back after passing through white, and stays on screen colors', () => {
    let current: Oklch = { l: 0.45, c: 0.11, h: 155 }
    function Held() {
      const [value, setValue] = useState(current)
      current = value
      return <ColorControl value={value} isSet onChange={setValue} onReset={() => {}} />
    }
    render(<Held />)
    const bar = (name: string) =>
      screen.getByLabelText(`settings.themes.${name}`, { selector: 'input' })

    fireEvent.change(bar('lightness'), { target: { value: '100' } })
    expect(current).toMatchObject({ l: 1, c: 0 })
    fireEvent.change(bar('lightness'), { target: { value: '45' } })
    expect(current).toMatchObject({ l: 0.45, c: 0.11 })

    fireEvent.change(bar('chroma'), { target: { value: '100' } })
    expect(current.c).toBeCloseTo(maxChroma(0.45, 155), 3)
    fireEvent.change(bar('hue'), { target: { value: '200' } })
    expect(inSrgb(current)).toBe(true)
  })
})
