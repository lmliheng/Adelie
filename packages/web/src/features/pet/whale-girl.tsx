/**
 * The pet's one still figure: the blue-haired whale girl, drawn from the illustration the owner
 * sent on 2026-11-24 (cut to a transparent background in `pet-pictures/`, beside the app's own
 * repo rather than inside it before then).
 *
 * WHY ONLY HER. Until 2026-12-03 the /pet page offered three static figures — this one, an inline
 * SVG penguin, and a picture of the reader's own — behind a row in Settings. The owner then had all
 * three deleted as useless beside the animated pet the desktop package draws: an install with
 * `pet-anim` never shows a static figure at all, and a plain browser tab gets this one. Keeping her
 * (rather than dropping every still figure) is what leaves a browser tab with a pet to draw.
 *
 * A figure is one box the page asks to draw itself in: the `className` the page hands it. The image
 * is not draggable on purpose: the pet is the window's handle, and a browser's own image drag would
 * take the pointer gesture away from the page that moves the window.
 */
export function WhaleGirl({ className }: { className?: string }) {
  return (
    <img
      src="/pet-figures/whale-girl.png"
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`${className ?? ""} object-contain`}
    />
  );
}
