# The Settings dialog's phone layout entered the browser suite

- **Date:** 2026-12-07
- **Type:** test
- **Scope:** `web`

[中文](2026-12-07-settings-narrow-screen.zh.md)

The Settings dialog's shell (`PagedDialog`) is the layer every settings page shares, and the one
place it changes shape is a phone's width: the column of pages folds above the pane into one strip
that scrolls sideways, the group headings ("个人" / "服务器") are dropped along with the second
dimension, and the panel itself becomes a sheet docked to the bottom of the screen instead of a
centred card — from `sm` (640px) up it is the column and the card again. Every settings page's own
browser suite opens this dialog at the desktop width, so none of that folding had anything watching
it: a strip that wrapped its rows into a clipped second line, a rail that could not scroll to a page
past its right edge, a group heading still drawn on a phone, a page lost when the window crossed the
breakpoint with the dialog open, or the close cross pushed off screen would all have stayed green.

Three tests, all as the seeded administrator (the server group exists only for an admin, and the
group headings are what tests 1 and 3 are about): 1. at 390 the panel is docked to the bottom, the
rail is one left-to-right strip wider than its own box (it scrolls sideways), the group headings are
not drawn, the dialog and the page do not overflow sideways, and the rail's last page ("应用信息") is
reachable by tapping its row with the pane following; 2. the close cross stays on screen, closing puts
the dialog away, and the next opening starts on the first page again; 3. widening the open dialog to
1280 restores the stacked column and the group headings, keeps the reader on the page they chose, and
centres the panel as a card.

## Details

- `packages/web/e2e/settings-narrow.spec.mjs` — new, three tests. Opening Settings on a phone takes
  the path a person does — the top bar's drawer button, the drawer's bottom account row, 设置 in the
  account menu; the dialog is portalled to the body, so it sits above the drawer rather than relying
  on the drawer being closed first. The panel arrives with the shared 170 ms `anim-pop` (a scale plus
  travel), so its box is measured once the entrance has settled, through `expect.poll`.
- Counter-proofs, each with a web rebuild: pinning the rail vertical turns the first and second red
  (the rows are no longer one line, and the last page is behind the fold); drawing the group headings
  at every width turns the first red (`toBeHidden` fails); making the dialog stop resetting its page
  on open turns the second red (a reopening stays on "应用信息"). Each source file was restored from
  the copy kept aside (sha256 equal to it) and rebuilt, and all three went green again.
- Neighbouring regression, same process and data root: `about-page` 1 + `general-page` 5 + this file
  3 = **9 passed**.

## Compatibility

No source, interface or stored-data change: this adds a browser test and its changelog entry only.
