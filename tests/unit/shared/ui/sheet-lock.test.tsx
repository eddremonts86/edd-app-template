import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { Sheet, SheetContent, SheetTitle, useSheetLock } from '@/components/ui/sheet'

afterEach(cleanup)

function Lock({ locked }: { locked: boolean }) {
  useSheetLock(locked)
  return null
}

const renderSheet = (locked: boolean) => {
  const onOpenChange = vi.fn()
  render(
    <Sheet open onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetTitle>Panel</SheetTitle>
        <Lock locked={locked} />
      </SheetContent>
    </Sheet>,
  )
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
  return onOpenChange
}

// What a pinned CrudSheet relies on.
describe('sheet lock', () => {
  it('lets Escape close an unlocked sheet', () => {
    expect(renderSheet(false)).toHaveBeenCalledWith(false, expect.anything())
  })

  it('ignores Escape while locked', () => {
    expect(renderSheet(true)).not.toHaveBeenCalled()
  })
})
