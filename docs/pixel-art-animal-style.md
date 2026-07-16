# Shiba Focus Pixel-Art Animal Style

This document defines the visual language for Mochi and other original animal
companions made for Shiba Focus.

## Art direction

Create cozy, friendly, collectible-looking animal mascots with:

- Chunky, consistent pixels and crisp edges.
- Compact chibi proportions with recognizable animal anatomy.
- Clear silhouettes that remain readable at small display sizes.
- Warm, restrained palettes with large flat-color regions.
- Simple, expressive faces and minimal visual noise.
- Grounded, balanced poses with clearly readable limbs.

The result should feel handmade and polished, not geometrically primitive.
Cute proportions must not erase the animal's legs, stance, or defining traits.

## Canvas and pixel unit

- Use a 64×64 logical canvas for new animal artwork.
- Draw only on whole-pixel coordinates.
- Do not use anti-aliasing, blur, gradients, subpixel transforms, or filtered
  scaling.
- Preview at native 64×64 and at integer multiples such as 4×.
- Scale with nearest-neighbor rendering and `imageSmoothingEnabled = false`.
- Leave transparent breathing room around the silhouette. Do not crop ears,
  tails, paws, or outlines.

Existing 32×32 production sprites are legacy artwork. Do not silently upscale
them and call them 64×64; a production migration requires redrawing and
separate approval.

## Proportions and silhouette

- Favor a head around one-third to two-fifths of the visible character mass.
- Keep the torso compact but large enough to show the animal's pose.
- Exaggerate species-defining features selectively: ears, tail, muzzle, mane,
  shell, wings, or long body.
- Use negative space to separate the head, chest, legs, and tail where they
  would otherwise merge.
- Check the silhouette as a single flat color. The species and pose should
  still be understandable.
- Keep the visual center of mass over the paws or seated base. Avoid accidental
  leaning or a large unsupported mass on one side.

For Mochi's default pose language:

- The body faces sideways.
- The head attaches at one end of the torso rather than floating above its
  center.
- The curled tail sits at the opposite end.
- Legs extend below the torso and read as load-bearing anatomy.
- The face may turn toward the viewer for expression readability.

Other animals should use anatomy appropriate to their species instead of being
forced into a Shiba silhouette.

## Shape construction

- Build the outer silhouette first, then interior color regions, then facial
  features and accents.
- Combine stepped pixel clusters into deliberate curves; avoid both smooth
  vector-like edges and arbitrary single-pixel noise.
- Use larger clusters for body masses and smaller clusters only for features
  that need precision.
- Keep paired anatomy consistent, but allow small asymmetry in ears, paws, or
  posture to prevent stiffness.
- Every visible limb needs a clear attachment, direction, and endpoint.
- Tails must read as tails through placement and attachment, not as detached
  circles or a second head.

## Outline

- Use one animal-color dark outline, usually a warm brown rather than black.
- Keep the outer contour mostly one logical pixel thick.
- Use thicker clusters only at deep overlaps or where they improve separation.
- Interior outlines should be sparse. Prefer color boundaries where possible.
- Do not let the outline overpower cream markings or facial features.

## Palette

Use a restrained palette, normally four to seven functional colors:

- Transparent background.
- Dark warm outline and facial-detail color.
- Main body color.
- One darker body shade.
- Light marking color.
- Optional soft accent for blush, tongue, accessory, or effect.

Keep hue relationships warm and harmonious. Shadows should shift slightly
toward a deeper warm hue instead of merely becoming gray. Highlights should
remain soft enough to preserve the cozy mood.

For additional coat variants, preserve the same value hierarchy:

1. Outline and facial details are darkest.
2. Body shadow is darker than the main coat.
3. Main coat carries the animal's identity.
4. Muzzle, chest, and paws are the lightest large regions.
5. Accents remain secondary.

## Face and expression

- Use the fewest pixels that clearly communicate the expression.
- Keep eyes high-contrast and aligned to the head's perspective.
- Give the muzzle enough space for the nose and mouth to read independently.
- Use highlights sparingly; one-pixel eye highlights are sufficient.
- Blush and mouth accents must remain optional details, not structural crutches.
- Test expressions at native size. If an expression only works when enlarged,
  simplify it.

## Lighting and detail

- Use flat local colors with one restrained shadow family.
- Choose one consistent implied light direction per sprite set.
- Prefer one broad shadow region over scattered texture pixels.
- Avoid gradients, airbrushed shading, realistic fur rendering, and excessive
  dithering.
- Accessories should support the silhouette and never obscure the face or
  defining anatomy.

## Animation

- Keep each frame on the same 64×64 canvas and baseline.
- Animate with small, intentional pixel changes: blink, ear twitch, tail wag,
  breath, head dip, or short body bob.
- Preserve body volume and attachment points between frames.
- Avoid unintentional one-pixel jitter in stationary regions.
- Test the loop at native size and with reduced-motion behavior.

## Reference policy

Store visual references only in `references/art-direction/`. This folder is
non-production, ignored by Git, and must never be imported, bundled, rendered,
converted, or shipped as application assets.

Unless the user explicitly confirms that they own a reference and authorizes
reproduction:

- Use references only for broad, non-proprietary principles such as pixel
  chunkiness, proportion ranges, palette mood, silhouette clarity, and face
  simplification.
- Do not copy, trace, reproduce, closely imitate, or derive a specific
  character, silhouette, pose, composition, sprite sheet, game asset, stock
  asset, or artist's distinctive style.
- Combine general principles with independently designed anatomy and pixel
  placement so the resulting character is original.

The user has identified `references/art-direction/untitled.png` as their own
original 64×64 artwork and explicitly authorized exact reproduction. That
authorization applies only to that file and does not extend to other
references.

## Workflow for a new animal

1. Identify the species and two or three defining anatomical features.
2. Choose a balanced pose and write a one-sentence silhouette description.
3. Select a restrained palette with a clear value hierarchy.
4. Block the silhouette on a 64×64 canvas.
5. Verify balance, limb readability, and species recognition in flat color.
6. Add markings, face, and one restrained shadow region.
7. Inspect at native size and integer zoom.
8. Export review artifacts to `art-experiments/`.
9. Obtain explicit approval before changing production sprite code.

## Acceptance checklist

- The sprite is 64×64 and uses whole, crisp pixels.
- The animal and pose read clearly from the silhouette.
- All limbs and the tail have unambiguous attachments.
- The stance is visually balanced.
- The face is readable at native size.
- The palette is warm, restrained, and accessible in value contrast.
- The outline supports readability without dominating the sprite.
- The result is original, or exact reproduction is explicitly authorized.
- References and review artifacts remain outside the production asset pipeline.
- Production code is unchanged unless the user approved integration.
