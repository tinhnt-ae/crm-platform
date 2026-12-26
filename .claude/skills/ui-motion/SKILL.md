---
name: ui-motion
description: How things move in this CRM - whether something should animate at all, which shared utility, curve and duration, how it is interrupted, and reduced motion. Load it when a change in frontend/ adds or touches a transition, an entrance, a dialog, menu, panel, drag, skeleton or indicator, or when something feels slow, jumpy or janky.
---

# UI motion

Based on Emil Kowalski's rules, fitted to a tool people use all day: motion explains where something came from or what changed, and nobody ever waits for it. The best answer is often no animation.

The values live in `frontend/src/app/globals.css` and the rules in `frontend/src/components/README.md`. **Do not add a curve, a duration or a library.** If the `emil:*` skills are installed, use them to reason; the values here win.

## 1. Should it move?

Stop at the first match:

1. **Started from the keyboard, or repeated quickly** (arrow keys on the board, a shortcut): no motion.
2. **You cannot name the purpose** in one of these words: feedback, where it came from, what changed, avoiding a jump. No motion.
3. **Data the reader is using** (numbers, sorting, filtering, a page of a table, a refresh): no motion on the values. Rows may enter once, when the page opens.
4. **Seen many times a day** (hover, press, tab): colour, or the shared indicator. 150 ms at most, except that indicator.
5. **Now and then** (dialog, panel, menu): the standard one below.

There is no rare "delight" tier in this app: no confetti, counting numbers, parallax, scroll reveals or idle loops.

## 2. Use what exists

| What moves                           | Use                                                                   | Time             |
| ------------------------------------ | --------------------------------------------------------------------- | ---------------- |
| Page content, a card, an empty state | `animate-fade-up`                                                     | 220 ms           |
| Rows when the page opens             | `RecordTable` (it sets `stagger` and `data-entering`)                 | 140 ms of delays |
| Something appearing in place         | `animate-fade-in`                                                     | 150 ms           |
| A skeleton                           | `animate-appear-late` on the `role="status"` element                  | after 150 ms     |
| Centred dialog, side panel           | `Dialog` with `DialogContent`; never restyle its motion               | 200 / 250 ms     |
| Tooltip                              | `Tooltip`                                                             | 150 ms           |
| Menu, popover, list of a field       | Transition from `scale-[0.97]` and `opacity-0` at its trigger (below) | 150 ms           |
| Selected tab or rail item            | `useActiveIndicator`                                                  | 220 ms           |
| A dropped card                       | `useCardMotion`                                                       | 220 ms           |
| Press                                | `Button` does it                                                      | 150 ms           |
| Wrong value in a field               | `aria-invalid` does it                                                | 320 ms           |
| A pending action                     | `Button loading`                                                      | -                |

Curves: `ease-(--motion-out)` to enter, leave or answer; `ease-(--motion-move)` for something that travels on screen; `ease-(--motion-panel)` for the side panel. Durations: `duration-(--dur-fast)` (150 ms) and `duration-(--dur-base)` (220 ms).

`frontend/src/components/organisms/workspace/workspace-menu.tsx` is the model for a hand-made menu, `molecules/customer-combobox.tsx` for one from Base UI:

```tsx
<Combobox.Popup className="origin-(--transform-origin) transition-[opacity,scale] duration-150 ease-(--motion-out) data-ending-style:scale-[0.97] data-ending-style:opacity-0 data-starting-style:scale-[0.97] data-starting-style:opacity-0" />
```

## 3. Rules that are easy to break

- **Name the property Tailwind really sets.** In Tailwind 4 `scale-*` and `translate-*` set the CSS properties `scale` and `translate`, not `transform`. `transition-[opacity,transform]` with `scale-[0.97]` therefore jumps. Write `transition-[opacity,scale]`, or `translate`, or use `transition-transform`, which covers all of them. Check it in the browser: a missing property looks like "no animation", not like an error.
- **Move only `transform`, `translate`, `scale` and `opacity`.** Never `width`, `height`, `margin` or `top`, and never `transition-all`.
- **Never start below 0.97** or from nothing. A panel comes from its edge, a menu from its trigger (`origin-*`), a centred dialog from its centre.
- **One entrance per container.** A dialog, panel or menu brings its content along; nothing inside it staggers or fades up as it opens.
- **Leaving is quicker and simpler than arriving**, by the same way, all at once.
- **Do not animate a page change.** The rail stays; only the new content enters.
- **Hover changes colour**, not size or position. Tailwind already limits `hover:` to devices that can hover.
- **A loading state under 150 ms shows nothing.** Do not replace a visible list with a skeleton on a refresh.
- **Keep the size.** Motion must not hide a jump: reserve the room (field messages, counts with `tabular-nums`, skeletons as big as the content).

## 4. It can be interrupted

People close a menu while it opens. So:

- What can be reversed (menu, dialog, panel, tab, toggle) is a **transition** between two states: `data-starting-style` / `data-ending-style` in Base UI, or `starting:` with `hidden` and `transition-discrete`. `animate-*` keyframes always restart from their first frame; they are only for an entrance that happens once.
- State changes on the click, never in `onAnimationEnd` or a timer. The exception is cleaning up after a dialog has left: `onOpenChangeComplete`.
- Never disable or ignore a click because something is moving. A closing layer has `pointer-events-none`.
- Do not change a `key` to replay an entrance, except on a value that really changed (the status badge in a panel).

## 5. Reduced motion

`globals.css` already removes movement and keeps fades and colour. Do nothing extra for the shared utilities and for transitions. You must act when:

- something slides without a fade: give it one with `motion-reduce:` (see `side` in `atoms/dialog.tsx`);
- you call `element.animate()`: check `matchMedia("(prefers-reduced-motion: reduce)")` first (see `use-card-motion.ts`).

Never let motion be the only sign of a change.

## 6. Where this app differs from the general rules

These are decisions. Do not "fix" them:

- Table rows do enter one after the other, but only when a page opens, 140 ms in all, and a click works at once.
- The selected tab and rail item do slide, because it shows which list you left.
- Something that appears in place only fades, without a move or scale, so the text around it stays readable.
- `Skeleton` pulses in opacity; there is no moving gradient.

## 7. Check it

1. `node .claude/skills/review-ui/scripts/check-style.mjs <files>` finds wrong curves, `transition-all`, layout properties and small scales.
2. In the browser, slow it down (DevTools, Animations, 10%): right origin, no jump at the end.
3. Interrupt it: close while opening, press five times quickly, press Escape halfway. It ends in the last state chosen and focus goes back to the trigger.
4. Turn on reduced motion: nothing travels, and every change is still visible.
5. Think of the fiftieth time today. If you would skip it, delete it.

A headless screenshot proves none of this. If you only read the code, say so. In the report, name for each animation its purpose, the utility used and what you tried.
