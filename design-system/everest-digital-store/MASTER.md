# Everest Digital Store — Master Design System

Generated with UI/UX Pro Max (`minimalism-and-swiss-style` + `glassmorphism` navigation overlays + subtle SaaS motion).

## Brand Identity
- **Name:** Everest Digital Store
- **Tagline:** Everything Digital. One Trusted Store.
- **Visual Direction:** Minimal black-and-white premium digital software marketplace with complete Light Mode and Dark Mode, crisp 1px borders, clean editorial spacing, rounded corners (`8px`–`12px`, avoiding excessive pill shapes), subtle single accent color for active states and focus rings, zero gratuitous gradients, zero decorative emojis.
- **Disclosure:** Independent digital product marketplace. All third-party product trademarks and logos belong to their respective owners and are used solely to identify products.

## Design Dials
- **Storefront:** Variance 4/10 (Balanced / Modern) · Motion 3/10 (Subtle 150–300ms) · Density 5/10 (Standard 16–64px)
- **Admin Dashboard (`/admin`):** Density 8/10 (Compact data-dense 8–32px)

## Color Tokens (Three-Layer: Primitive → Semantic → Component)

### Light Mode (`:root`)
| Token | Value | Role | Contrast Notes |
|---|---|---|---|
| `--bg-canvas` | `#FFFFFF` | Primary page background | Base |
| `--bg-subtle` | `#F7F7F8` | Alternating section / footer / panel | Subtle separation |
| `--bg-surface` | `#FFFFFF` | Cards, dialogs, inputs | Elevated with 1px border |
| `--bg-elevated` | `#F2F2F4` | Hover states, table headers, badges | Neutral tint |
| `--fg-primary` | `#09090B` | Headings, primary body text | >19:1 on `#FFFFFF` |
| `--fg-secondary` | `#3F3F46` | Supporting copy, descriptions | >10:1 on `#FFFFFF` |
| `--fg-muted` | `#52525B` | Metadata, captions, labels | >7.4:1 on `#FFFFFF` (WCAG AAA) |
| `--border-default` | `#E4E4E7` | Standard card/divider border | Crisp hairline |
| `--border-strong` | `#D4D4D8` | Hover / input border | Clear focus separation |
| `--action-primary` | `#09090B` | Primary CTA fill | `#FFFFFF` text (>19:1) |
| `--action-primary-fg` | `#FFFFFF` | Primary CTA text | >19:1 |
| `--accent` | `#2563EB` | Active links, focus rings, selected indicators | >=4.5:1 on white (`5.17:1`) |
| `--accent-fg` | `#FFFFFF` | Text on accent fill | `5.17:1` |
| `--status-success` | `#047857` | In stock, fulfilled, paid | >=5.4:1 on white |
| `--status-warning` | `#B45309` | Low stock, processing, pending | >=5.0:1 on white |
| `--status-danger` | `#B91C1C` | Out of stock, failed, destructive | >=6.4:1 on white |

### Dark Mode (`.dark`)
| Token | Value | Role | Contrast Notes |
|---|---|---|---|
| `--bg-canvas` | `#09090B` | Primary page background | Deep neutral (not harsh `#000` everywhere) |
| `--bg-subtle` | `#111113` | Alternating section / sidebar / panel | Clear separation |
| `--bg-surface` | `#141417` | Cards, dialogs, inputs | Elevated surface |
| `--bg-elevated` | `#1C1C21` | Hover states, table headers, badges | Neutral lift |
| `--fg-primary` | `#FAFAFA` | Headings, primary body text | >18:1 on `#09090B` |
| `--fg-secondary` | `#D4D4D8` | Supporting copy | >13:1 on `#09090B` |
| `--fg-muted` | `#A1A1AA` | Metadata, captions, labels | >7.4:1 on `#09090B` |
| `--border-default` | `#27272A` | Standard card/divider border | Visible in dark mode |
| `--border-strong` | `#3F3F46` | Hover / input border | Clear control boundary |
| `--action-primary` | `#FAFAFA` | Primary CTA fill | `#09090B` text (>18:1) |
| `--action-primary-fg` | `#09090B` | Primary CTA text | >18:1 |
| `--accent` | `#3B82F6` | Active links, focus rings, selected indicators | >=4.5:1 against `#09090B` (`5.3:1`) |
| `--accent-fg` | `#09090B` | Text on dark-mode blue accent | >7:1 |
| `--status-success` | `#34D399` | In stock, fulfilled, paid | >9:1 on `#09090B` |
| `--status-warning` | `#FBBF24` | Low stock, processing, pending | >11:1 on `#09090B` |
| `--status-danger` | `#F87171` | Out of stock, failed, destructive | >6.9:1 on `#09090B` |

## Typography
- **Display & Headings:** `Plus Jakarta Sans` (`600`, `700`) — tight tracking (`-0.025em` on H1/H2)
- **Body & UI:** `Inter` (`400`, `500`, `600`) — crisp legibility for dense product cards, variants, tables
- **Numeric / SKUs / Codes / API Keys:** `JetBrains Mono` (`400`, `500`) — `tabular-nums` for prices, INR/USD amounts, order IDs, timestamps
- **Scale:**
  - Hero Display: `clamp(2.25rem, 4.5vw, 3.75rem)` / `1.08`
  - Page H1: `2rem`–`2.5rem` / `1.15`
  - Section H2: `1.5rem`–`1.875rem` / `1.2`
  - Card Title H3: `1rem`–`1.0625rem` / `1.35`
  - Body: `0.9375rem` (15px) / `1.6`
  - Compact / Table / Meta: `0.8125rem` (13px) / `1.45`
  - Micro label / badge: `0.75rem` (12px) / `1.2`

## Shape, Elevation & Glassmorphism
- **Border Radius:** `--radius-sm: 6px` (badges, inputs), `--radius-md: 8px` (buttons, variant cards), `--radius-lg: 12px` (product cards, panels), `--radius-xl: 16px` (modals, chat panel). Avoid pill shapes except small circular icon buttons or avatar dots.
- **Sticky Navigation:** Frosted translucent background (`bg-canvas/85 backdrop-blur-md border-b border-border-default`).
- **Elevation:** Flat border-first Swiss aesthetic. Subtle shadow only on floating chat button, dropdowns, modals, and card hover lift.

## Icons & Brand Marks
- **UI Icons:** `lucide-react` exclusively (stroke width `1.75`, consistent sizing `16px`/`18px`/`20px`). Zero emojis used as icons.
- **Product Brand Logos:** `simple-icons` official SVG paths inside neutral crisp containers (`aria-hidden` when beside brand name) with clean monochrome fallback emblems only when a brand has no Simple Icons entry.

## Motion & Accessibility
- Subtle micro-interactions (`150ms–250ms ease-out`), Framer Motion scroll reveal limited to `opacity` + small `y: 8px` offset under `<MotionConfig reducedMotion="user">`.
- All interactive elements: `cursor-pointer`, visible `2px` focus ring (`outline-offset: 2px`), WCAG AA `>=4.5:1` contrast in both Light and Dark themes.
- Respect `prefers-reduced-motion: reduce`.
