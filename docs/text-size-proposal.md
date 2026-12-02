# Text size

**Status:** decided 2026-12-01 (§9), not built · Also as [`.html`](text-size-proposal.html), with the screens at each size.

## 1. Goal

Every front built on connectinq-ui gets a **Text size** choice next to the theme in the account menu: **Compact**, **Normal** and **Large**. The choice changes the size of almost everything on screen: text, spacing, rows, buttons, icons and panels. Normal is what the fronts draw today and stays the default.

## 2. How: one scale on the page

The page is scaled as a whole with CSS `zoom` on `<html>`: 87.5 % for Compact, 100 % for Normal, 112.5 % for Large. connectinq-ui sets one attribute, `data-cq-size`, the way it sets the theme today with `data-cq-theme`.

The other way, writing every size in `rem` and changing the root font size, gives the same result on screen and means rewriting about 760 sizes written in `px` here and about 5 900 in the fronts, so it was not taken.

## 3. What the test showed

Tested on 2026-12-01 on a test build of one front, with Playwright and nothing saved. It covered four scales (87.5, 100, 112.5 and 125 %), a 1 400 × 900 window and a 1 024 × 768 tablet, five data screens, a 390 px phone and three browser engines. The fixes below were tried as a temporary patch and removed afterwards.

| | `zoom` alone | With the three fixes (§4) |
|---|---|---|
| Clicks land on what is drawn | Yes, at every scale | Yes |
| The frame fills the window | No: a strip is left at 87.5 %, the page overflows by 113 px at 112.5 % and by 225 px at 125 %, and the account at the foot of the menu leaves the screen | Yes, at every scale and in both windows |
| Menus (`PopButton`) open beside their button | No: up to 288 px away, and some leave the screen on the right | Yes |
| Text cut or a sideways scroll bar on five screens, desk and phone | — | None |
| Charts | — | Sharp at every size: none of them draws on a `<canvas>` |

| Engine | How it treats `zoom` | With the fixes |
|---|---|---|
| Chrome 158 | Standard: viewport units and measured positions are scaled | Correct |
| Firefox 142 | Standard, same as Chrome | Correct |
| WebKit 26 (Safari) | The older way: viewport units and measured positions are not scaled | Correct, because the fixes measure instead of assuming |

Not tested yet: a real iPad (WebKit through Playwright stands in for it), the guided tours, and dragging on a timeline.

## 4. The three fixes

The two failures have one cause: the page is scaled, but some code and some styles work in screen pixels. Chrome and Firefox scale viewport units and measured positions, WebKit does not, so each fix measures what the engine does when the size is applied.

1. **Viewport units.** Every `100dvh`, `100vh` and `100vw` becomes `calc(100dvh / var(--cq-viewport-scale, 1))`. connectinq-ui measures the factor once when the size is applied: a hidden `100vh` box against the window's height. In Chrome and Firefox it equals the zoom, in WebKit it is 1. There are 26 here.
2. **Positions measured on screen.** One helper, `screenToCss()`, turns a `getBoundingClientRect()` and the window size into CSS pixels by the measured ratio between an element's box on screen and its own width (1.125 in Chrome at Large, 1 in WebKit). `PopButton`, the tours and `DataTable` use it, and so does every front's own code that places things from the mouse or from a measured box.
3. **Printing.** A print style puts the zoom back to 100 %, so a printed page or a PDF made from the browser is the same at every size.

## 5. Where the choice is kept

As with the theme, connectinq-ui only applies the choice and keeps a copy in the browser to paint the first screen; the front decides where the choice lives. Decided: on the account, like the theme, so it is the same in every application and device.

## 6. The control

A **Text size** row in the account menu, under **Theme**, drawn like it: three buttons in one row, each with a letter at the size it gives, the chosen one filled. On a phone the account menu is a sheet and the row is the same. The screen changes as soon as a button is pressed.

On a touch screen Compact makes a 44 px button 38.5 px, under the size a finger needs, so the row offers only Normal and Large there.

## 7. Steps

1. **connectinq-ui**: `size.ts` (`SizeChoice`, `applySize()`, the factor, `screenToCss()`, the browser copy), the scales and the print reset in `tokens.css`, the 26 viewport units, `PopButton`, the tours and `DataTable` on the helper, a `sizes` row in `AccountMenu` like `themes` (left out on touch screens), the first-paint line in the README, a test that fails on a bare viewport unit in `src/`, a `CHANGELOG.md` line and a version bump.
2. **Where the account keeps it**: a field beside the theme, read with the account and saved when the row changes.
3. **Each front**: the first-paint line, the choice beside the theme, the row's texts, its own viewport units and the code that places things from measured positions:

   | Front | Viewport units | Files with placing code |
   |---|---|---|
   | Planner | 12 | 4 |
   | Manage | 6 | 1 |
   | Saw Splitter | 6 | 6 |
   | MOB LITE | 2 | 0 |
   | Supplier portal | 4 | 0 |

4. **Check**: the test scripts become a Playwright check in one front, run in Chrome, Firefox and WebKit at the three sizes (the frame fits, menus open beside their button, clicks land); the other fronts are checked by hand once, and Safari on a real iPad once.

## 8. Things to know

- **Layout breakpoints read the real window.** At Large, a 1 024 px tablet has the room of a 910 px window but keeps the desk layout. None of the screens tested overflowed.
- **The smallest text gets smaller.** About 35 sizes here sit between 9.5 and 11 px; at Compact a 10 px label is 8.75 px. Compact is for large monitors.
- **Code that measures positions** in a front and is not moved to the helper keeps working at Normal and is off by the scale at the other two sizes. The test that fails on bare viewport units cannot catch these; the list in step 3 is complete for today's code.

## 9. Decisions

Taken by the product owner on 2026-12-01.

| # | Question | Decision |
|---|---|---|
| D1 | The scales | 87.5 / 100 / 112.5 % |
| D2 | The names in the menu | Compact, Normal, Large |
| D3 | Compact on touch screens | Not offered: only Normal and Large |
| D4 | Where the choice is kept | On the account, like the theme: the same in every application and device |
