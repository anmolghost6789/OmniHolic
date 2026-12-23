# Admin Dashboard — Page Override

Inherits tokens, typography, theme polarity, and icon discipline from `MASTER.md`.

## Overrides
- **Density:** 8/10 — Compact operational spacing (`12px`–`16px` card padding, `8px` table row vertical padding, `13px` body text in data tables).
- **Layout:** Fixed collapsible left sidebar (`248px` desktop, drawer on mobile) + slim top bar (`56px`) with breadcrumb, database/gateway health indicator, theme toggle, MFA status badge, and admin sign-out.
- **Tables:** Semantic `<Table><TableHeader><TableBody><TableRow><TableHead><TableCell>` structure with horizontal scroll wrapper on small screens, `tabular-nums` for currency/counts, and status badges using both icon/dot + explicit text label (never color alone).
- **Charts:** `recharts` responsive `AreaChart` / `BarChart` with monochrome primary series + subtle `--accent` highlight, interactive keyboard-focusable tooltip, dashed gridlines, and accessible summary table toggle below charts.
- **Real Telemetry Rule:** Never render fabricated revenue, sales, or review counts. Show clear empty states when no real orders exist, and clearly mark integration status (`Connected` vs `Pending configuration`).
