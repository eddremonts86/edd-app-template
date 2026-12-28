import { lazy } from 'react'

// The barrel is part of the entry chunk; the editor and its defaults are not needed there.
export const ThemesPage = lazy(() =>
  import('./ThemesPage').then((module) => ({ default: module.ThemesPage })),
)
export const ThemeGallery = lazy(() =>
  import('./ThemeGallery').then((module) => ({ default: module.ThemeGallery })),
)
