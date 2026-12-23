# OMNIHOLIC (`Omniholic.com`) — Master Design System

## Brand Identity
- **Name:** OMNIHOLIC (`O-M-N-I-H-O-L-I-C`)
- **Domain:** `Omniholic.com`
- **Positioning:** Premium, minimal, trustworthy digital software & developer marketplace. Light-first Apple-inspired craft with airy negative space, soft white & alabaster surfaces, subtle pearlescent gradients, refined blue accent (`#0071E3`), and zero clutter.
- **Disclosure:** Independent digital software marketplace. All third-party product trademarks and brand icons belong solely to their respective owners and do not imply official affiliation.

## Color System (Light-First Default + Optional Pro Dark Mode)

### Light Mode (`:root`, default)
| Token | Value | Role |
|---|---|---|
| `--bg-canvas` | `#FFFFFF` | Primary clean canvas |
| `--bg-subtle` | `#F5F5F7` | Apple-inspired alabaster section background |
| `--bg-surface` | `#FFFFFF` | Elevated cards, inputs, modals |
| `--bg-elevated` | `#EFEFF2` | Subtle chips, hover fills, secondary buttons |
| `--fg-primary` | `#1D1D1F` | Primary graphite ink (>16:1 on white) |
| `--fg-secondary` | `#424245` | Body & secondary text (>10:1 on white) |
| `--fg-muted` | `#6E6E73` | Captions, metadata (>5:1 on white) |
| `--border-default` | `#E5E5EA` | Delicate hairline dividers |
| `--border-strong` | `#D2D2D7` | Input & interactive control borders |
| `--action-primary` | `#1D1D1F` | High-contrast monochrome action |
| `--accent` | `#0071E3` | Signature blue CTA, active rings, links |
| `--accent-hover` | `#0077ED` | Hover state for primary blue CTAs |
| `--status-success` | `#0E7A50` | In stock, fulfilled, verified |
| `--status-warning` | `#A15C07` | Low stock, processing |
| `--status-danger` | `#C62828` | Out of stock, errors |

### Dark Mode (`.dark`, optional user toggle)
- Canvas `#0B0B0D`, Subtle `#141416`, Surface `#1C1C1F`, Primary `#F5F5F7`, Secondary `#D2D2D7`, Muted `#98989D`, Accent `#2997FF`.

## Typography & Motion
- **Display & Headings:** `Plus Jakarta Sans` (`600`, `700`), tight tracking (`-0.03em` hero, `-0.022em` section titles)
- **Body & UI:** `Inter` (`400`, `500`, `600`)
- **Prices, SKUs & Order IDs:** `JetBrains Mono` (`tabular-nums`)
- **Motion:** Framer Motion under `<MotionConfig reducedMotion="user">` — scroll progress bar, subtle background/showcase parallax (`5–10%` transform delta), small `y: 16px` fade-in reveals (`[0.22, 1, 0.36, 1]`), smooth card hover lift.
