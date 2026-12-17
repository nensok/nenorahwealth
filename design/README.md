# NoraWealth design system

Source of truth for values: `lib/app/theme.ts`. Screens read them through `useTheme()`; never write a colour in a screen.

**The mark.** An N cut by the naira bar, with the bar split along the N's own diagonal: one salary, shared out. `mark.py` generates every icon. Run `npm run brand` after changing it (needs `rsvg-convert`). Keep clear space of one bar height around it. Do not outline, rotate or recolour it.

**The salary band.** The one signature element. A single bar cut into shares with the mark's slant (`Band` in `components/figures.tsx`). Solid is used, pale is still to go. Use it only for parts of one whole.

| Colour | Light | Dark | Use |
|---|---|---|---|
| Panel green | `#0F4D3A` | `#0F4D3A` | Home header, PIN, report header |
| Gold | `#E5A823` | `#E5A823` | The mark's bar, main action on green or dark |
| Background | `#F1F5F2` | `#0B1812` | Page |
| Surface | `#FFFFFF` | `#15271F` | Grouped lists, fields |
| Ink / muted | `#12231B` / `#56675E` | `#EDF4EF` / `#9DB0A5` | Text |
| Good / bad | `#176B45` / `#AE3620` | `#6CD3A0` / `#F2917C` | Gains, overspending. Always with words or a sign |

**Bucket colours** come in a fixed order (Needs, Giving, Family, Debt, Savings, Investments), checked so neighbours stay distinct for colour-blind readers. A colour belongs to its bucket everywhere. Always show the name beside it.

**Type.** Familjen Grotesk throughout. It has the ₦ sign, which many popular fonts lack, and equal-width digits, so amounts line up. Display 40, title 28, heading 19, body 16, small 14. Nothing smaller.

**Layout.** 4-point spacing (4, 8, 12, 16, 24, 32). Corners: 10 for controls, 18 for grouped lists. One main action per screen, fixed at the bottom on forms. Touch targets are at least 42 points.

**Words.** Sentence case, plain verbs. A button says what it does: "Record repayment", not "Submit". Errors say what happened and what to do.

**Logo files:** `logo/`, as SVG with outlined lettering: on light, on green, black and white.

**Dialogs:** use `ask()` and `tell()` from `lib/app/dialog.ts`. They draw in the app's own style, not the phone's.

Screens: see `screens/` (sample data).
