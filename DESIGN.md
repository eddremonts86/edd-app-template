# Design System — edd-app-template

## Theme

**Mode:** Light + Dark (system-preference, manual toggle via `useSettings`).  
**Framework:** Tailwind CSS v4 with OKLCH CSS custom properties. All color tokens map from `--color-*` Tailwind aliases to CSS vars.  
**Component library:** shadcn/ui on Base UI (`@base-ui/react`), never Radix; [ui-sdk](https://ui-sdk.dev) for what shadcn does not have. Source of truth for all interactive components — do NOT edit files under `src/components/ui/`.  
**Border radius base:** `1.25rem` (`--radius`). Derived: sm `calc(var(--radius) - 4px)`, md `calc(var(--radius) - 2px)`, xl `calc(var(--radius) + 4px)`, 2xl `calc(var(--radius) + 8px)`.

---

## Color Palette

All values in OKLCH. Neutrals are tinted toward hue ~240 (cool slate) in light mode and hue ~30 (warm charcoal) in dark mode.

### Light Mode

| Token                  | OKLCH                    | Use                                                |
| ---------------------- | ------------------------ | -------------------------------------------------- |
| `--background`         | `oklch(0.96 0.005 240)`  | Page canvas — very light cool white                |
| `--foreground`         | `oklch(0.15 0.01 240)`   | Primary text                                       |
| `--card`               | `oklch(1 0 0)`           | Card surfaces                                      |
| `--card-foreground`    | `oklch(0.15 0.01 240)`   | Card text                                          |
| `--primary`            | `oklch(0.60 0.20 35)`    | **Coppery orange** — buttons, active states, rings |
| `--primary-foreground` | `#ffffff`                | Text on primary                                    |
| `--secondary`          | `oklch(0.93 0.01 240)`   | Secondary surfaces                                 |
| `--muted`              | `oklch(0.93 0.01 240)`   | Muted backgrounds                                  |
| `--muted-foreground`   | `oklch(0.5 0.01 240)`    | Subdued text                                       |
| `--accent`             | `oklch(0.97 0.015 35)`   | Hover tints on primary                             |
| `--accent-foreground`  | `oklch(0.25 0.04 35)`    | Text on accent                                     |
| `--destructive`        | `oklch(0.58 0.24 28.48)` | Errors, delete actions                             |
| `--border`             | `oklch(0.92 0.008 240)`  | Default borders                                    |
| `--ring`               | `oklch(0.60 0.20 35)`    | Focus rings — matches primary                      |
| `--sidebar`            | `oklch(1 0 0)`           | Sidebar background                                 |
| `--sidebar-primary`    | `oklch(0.60 0.20 35)`    | Sidebar active item                                |
| `--sidebar-accent`     | `oklch(0.97 0.015 35)`   | Sidebar hover                                      |

### Dark Mode

| Token                | OKLCH                  | Use                                          |
| -------------------- | ---------------------- | -------------------------------------------- |
| `--background`       | `oklch(0.12 0.008 30)` | Near-black warm charcoal                     |
| `--foreground`       | `oklch(0.96 0.005 30)` | Off-white warm                               |
| `--primary`          | `oklch(0.68 0.22 35)`  | Brighter coppery orange (accessible on dark) |
| `--card`             | `oklch(0.15 0.01 30)`  | Slightly lighter than bg                     |
| `--muted`            | `oklch(0.19 0.01 30)`  | Muted dark surfaces                          |
| `--muted-foreground` | `oklch(0.65 0.01 30)`  | Subdued on dark                              |
| `--sidebar`          | `oklch(0.20 0.01 30)`  | Sidebar (slightly off from bg)               |
| `--border`           | `oklch(0.21 0.01 30)`  | Dark mode borders                            |

### Chart & Accent Ramp

`--chart-1` … `--chart-5` are one warm family (hue 25–80), separated by lightness and chroma, with a lifted variant for the dark ground. **Decorative accents and all data-viz colour must come from this ramp** — never from raw Tailwind palette classes (`bg-sky-500`, `text-violet-500`) or ad-hoc `hsl()`. The dashboard previously hardcoded the stock shadcn demo palette (blue-600, violet-500, teal-600), which contradicts two of PRODUCT.md's own anti-references.

Semantic status colour is the one exception — see below.

### Semantic Colors (Status)

Derived from Badge variants — not CSS vars, use Tailwind classes:

- **Success**: `text-green-500`, `bg-green-50/50`, `border-green-200` (dark: `dark:bg-green-950/20`)
- **Warning**: `text-amber-500`, `bg-amber-50`
- **Error**: `text-red-500`, `bg-red-50`
- **Info**: `text-blue-500`, `bg-blue-50`

---

## Typography

| Role      | Family           | Notes                                                                  |
| --------- | ---------------- | ---------------------------------------------------------------------- |
| Body / UI | **Geist** (sans) | Loaded via `next/font` equivalent; fallback `ui-sans-serif, system-ui` |
| Monospace | **Geist Mono**   | Used in code blocks, API endpoints, model IDs                          |
| Serif     | Geist (serif)    | Rarely used; available as fallback                                     |

**Scale (Tailwind defaults, fluid via `clamp` where needed):**

- `text-xs` — 12px — table meta, badges, timestamps
- `text-sm` — 14px — body, form labels, card descriptions
- `text-base` — 16px — default body
- `text-lg` — 18px — card titles, section headings
- `text-xl` — 20px — sheet and dialog accents
- `text-2xl` — 24px — page headings
- `text-3xl`+ — Hero / marketing

**Tracking:** `tracking-tight` on headings. Default tracking on body.  
**Font weight:** `font-normal` body, `font-medium` labels/nav, `font-semibold` card titles, `font-bold` page headings.

---

## Layout & Spacing

**Dashboard shell:**

- Sidebar: fixed-width collapsible left rail
- Main content: full remaining width, `p-6` internal padding
- Settings: 2-column layout — collapsible nav (left) + content area (right), `w-full` no artificial max-width cap

**Card anatomy:**

- `CardHeader`: icon + title + description stacked, `pb-4`
- `CardContent`: `pt-0` when following header
- No nested cards. Cards do not have shadows by default in light mode; `shadow-sm` for elevated surfaces

**Widget grid:** 12-column masonry system at `lg` breakpoint. Widget col-span set via `--col-span` CSS var.

**Section spacing:** `space-y-6` between cards in a column, `gap-6` in grids.

---

## Components

All from Shadcn UI at `src/components/ui/`. Key patterns:

- **Sheet** — Right-side panel for create/edit forms. Used via `EditSheet` convention.
- **Tabs** (`variant="line"`) — Underline tabs, `TabsList` with `grid` for equal widths.
- **Badge** — `variant` options: `default`, `secondary`, `destructive`, `outline`, `success`, `warning`.
- **Button** — Sizes: `sm`, `default`, `lg`, `icon`. Variants: `default`, `secondary`, `outline`, `ghost`, `destructive`, `link`.
- **Select / Combobox** — Always pair with `Field` + `FieldLabel` from form helpers.
- **Toast** — Used for all success/error feedback, and for confirming **reversible** actions via the `toast.error` + action button pattern. Never `window.confirm()`.
- **AlertDialog** — Required for **irreversible** actions (deleting a user, dropping data). A toast is the wrong instrument here: it is transient, anchored far from the control that triggered it, styled identically to a failure, and moves no focus, so keyboard and screen-reader users never receive it. An irreversible confirmation must name the specific record it will destroy, open with Cancel focused, and disable the destructive action when the target would lock the operator out (e.g. deleting your own account).
- **Collapsible** — `Collapsible`, `CollapsibleTrigger`, `CollapsibleContent` from `@/components/ui/collapsible`.
- **Switch** — Toggles for boolean settings. Always labeled.

---

## Motion

Tailwind animate plugin (`tailwindcss-animate`) + custom keyframes:

- `animate-fade-in` / `animate-fade-out` — `0.2s ease-out`
- `animate-slide-in` / `animate-slide-out` — `translateY(-10px)` to `0`, `0.2s ease-out`
- `animate-accordion-down/up` — height collapse via `--accordion-panel-height`

**Conventions:**

- Entry animations on new sheet panels: `animate-in slide-in-from-right`
- Toast: handled by Sonner
- No bounce/elastic easing — only `ease-out` or `ease-in-out`
- Always include `prefers-reduced-motion` consideration: Tailwind's `motion-reduce:` variant
- Reduced motion is handled globally, in two places, so components do not each re-implement it: `<MotionConfig reducedMotion="user">` in `AppProviders` covers every Framer Motion animation, and a `@media (prefers-reduced-motion: reduce)` block in `globals.css` covers the Tailwind utilities.
- That block is **not** a blanket `* { animation-duration: 0.01ms }`. Entrances and exits land on their final state immediately and decorative loops (`animate-pulse`, `animate-bounce`) stop, but `animate-spin` is left alone: spinners are the only signal that a request is in flight, and removing them destroys feedback rather than calming motion.

---

## Icons

**Library:** `@tabler/icons-react` — all icons prefixed `Icon*`.  
**Size convention:** `size-4` (16px) inline in text/buttons, `size-5` in card headers, `size-8` for feature icons, `size-12` for illustration-scale.  
**Known valid icons used in this project:** `IconSettings`, `IconCode`, `IconLanguage`, `IconRobot`, `IconActivity`, `IconTool`, `IconAdjustmentsHorizontal`, `IconLoader2`, `IconBrain`, `IconWorldCheck`, `IconPlugConnected`, `IconFileText`, `IconPlayerPlay`, `IconChevronUp`, `IconChevronDown`, `IconRefresh`, `IconKey`, `IconCircleCheck`, `IconCircleX`.

> Note: `IconWrench` does NOT exist in this package. Use `IconTool` instead.

---

## Page Structure

- **Every dashboard page starts with `PageHeader`** (`src/shared/ui/PageHeader.tsx`): the name its menu entry has, one line on what the page is for, and the page's actions on the right. Screens with a table get it through `TablePage`. Never write an `<h1>` by hand in a dashboard module.
- **Order:** header, then tabs (`variant="line"`, left-aligned), then content, 24px apart. A part of a page uses `<PageHeader section>`.

- **Exactly one `<h1>` per route**, and it is the page title. Section headings inside the page start at `<h2>`; never skip a level. `CardTitle` renders a `<div>` and contributes nothing to the outline, so a widget title is not a heading.
- **Every route sets its own `document.title`** via `head: () => ({ meta: [{ title: '… · edd App Template' }] })` in its route file. Browser history and tab strips are unusable when every route shares one title.

## i18n

All UI strings go through `useTranslation()`. No hardcoded text in components.  
Key namespaces: `common`, `settings`, `dashboard`, `auth`.  
Locales: `en` (primary), `es`, `dk`. Always update all three when adding keys.

---

## Dark Mode

Toggle via `useSettings().theme`. Applied as `.dark` class on `<html>`.  
All colors use CSS vars — dark mode is automatic. Don't hardcode `bg-white` or `text-black` — use `bg-background`, `text-foreground`.  
Dark mode shadows are heavier (`oklch(0 0 0 / 0.15–0.4)` vs `0.02–0.1` in light).
