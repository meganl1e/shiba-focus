---
name: pixel
description: Creates and revises code-generated 64×64 pixel-art animal companions in the Shiba Focus visual style. Use when the user requests a pixel-art animal, Mochi sprite, animal pose, expression, animation frame, coat variant, sprite prototype, or production sprite change.
---

# Pixel-Art Animals

Create polished animal sprites with code, following
[`docs/pixel-art-animal-style.md`](../../../docs/pixel-art-animal-style.md).
Read that document before designing or editing artwork.

## Required workflow

1. Confirm the requested species, pose, expression, and deliverable from context.
2. Inspect every image in `references/art-direction/` before planning art changes.
3. Classify each reference:
   - **General inspiration:** extract only broad principles.
   - **User-owned with explicit reproduction permission:** exact pixel
     reproduction is allowed only for the named file and requested scope.
4. State a concise art direction covering silhouette, anatomy, palette, and
   expression.
5. Generate the sprite with code on a 64×64 logical canvas.
6. Export review-only PNGs to `art-experiments/`.
7. Inspect the output visually at native size and integer zoom.
8. Validate the acceptance checklist in the style guide.
9. Ask for approval before modifying production sprite code or UI.

Work one review stage at a time when the user requests staged approval.

## Code-generated artwork

- Use whole-pixel coordinates and RGBA pixel buffers.
- Prefer small reusable primitives such as `setPixel`, `fillRect`,
  `fillEllipse`, `fillPolygon`, clear/cutout operations, and outline passes.
- Use run-length encoded rows or indexed-palette data when reproducing
  explicitly authorized user-owned pixels exactly.
- Write PNGs losslessly and render previews with nearest-neighbor scaling.
- Do not use image-generation models for the sprite.
- Do not require a reference file at runtime; encode approved pixel data or
  independently authored geometry in code.
- Keep review generators in `scripts/` and review output in
  `art-experiments/`.

## Design order

1. Block the silhouette in one flat color.
2. Confirm species recognition, balance, limb attachment, and pose.
3. Add the dark warm outline.
4. Add main coat, restrained shadow, and light markings.
5. Add the minimal face.
6. Add optional expression accents.
7. Add animation only after the base frame is approved.

Never try to rescue a broken silhouette with face details or shading.

## Animal adaptation

Preserve the shared cozy mascot language while respecting the species:

- Identify two or three defining features before drawing.
- Give every limb and tail a readable attachment.
- Use negative space to separate overlapping anatomy.
- Keep the center of mass supported by paws, feet, or a seated base.
- Simplify details before simplifying essential anatomy.
- Do not force non-canine animals into Mochi's silhouette.

For Mochi, default to a side-facing torso with the head attached at one end,
the curled tail at the opposite end, visible legs below, and a face turned
toward the viewer when expression readability requires it.

## Reference safeguards

Reference files are non-production inputs. Never import, bundle, render,
convert, commit, or ship them as app assets.

Without explicit user ownership and reproduction permission:

- Do not copy or trace pixel placement.
- Do not reproduce a specific character, silhouette, pose, composition,
  sprite sheet, game asset, stock asset, or distinctive artist style.
- Use only broad principles such as chunkiness, proportion ranges, palette
  mood, silhouette clarity, and face simplification.
- Ensure the resulting geometry and pixel placement are independently
  designed.

If permission is ambiguous, ask before reproducing. Record explicit permission
in a nearby code comment when exact pixel data is encoded.

## Production boundary

Review work must not change `lib/shibaSprites.ts`,
`components/ShibaCompanion.tsx`, or application behavior unless the user
explicitly approves production integration.

When integration is approved:

- Read the applicable Next.js documentation under `node_modules/next/dist/docs/`.
- Preserve shared types and the existing event/expression architecture.
- Keep pixel rendering crisp and honor reduced-motion behavior.
- Run lint and the production build after implementation.

## Review report

After each stage, report:

- Files created or changed.
- Canvas size and generation method.
- What was validated.
- Whether production code remains unchanged.
- The exact next approval needed.
