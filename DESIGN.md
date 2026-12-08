# Pitch Story

A playful, quietly crafted singing journey. Practice is a story you build one note at a time: an inviting illustrated world for exploration, a clear next step, and an uncluttered stage for listening and singing. The interface is English throughout, including help, microphone guidance, calibration, accessibility labels and results.

## Identity

The apricot note explorer is the brand character. Its curved flag suggests motion and its simple face stays readable as a home-screen icon. `public/pitch-story-mark.svg` is the canonical vector adaptation of the Imagegen concept. `Brand.tsx` pairs it with an italic Fraunces wordmark and a hand-drawn underline. The character is welcoming rather than a reward mechanic; it does not interrupt singing.

Imagegen developed three directions: an illustrated singing journey, a tactile music studio, and small musical worlds. The singing journey was selected and developed into the actual home illustration, exercise illustrations and path landscapes. These are production assets, not screenshots pretending to be implemented UI.

All illustrated path artwork comes from Imagegen:

- `public/art/pitch-story-journey.webp`: the home-screen landscape and note explorer.
- `public/art/pitch-story-skills.webp`: six transparent illustrations in a 3 × 2 atlas: pitch matching, steady notes, clean onsets, intervals, melodies and piano support.
- `public/art/pitch-story-worlds.webp`: three vertical landscapes in a 3 × 1 atlas, with winding paths, meadow arches, a bridge and a small hill village.

`SkillIcon.tsx` displays the generated atlas in CSS, consistently across the path, library, session introduction and results. The same skill illustration returns at higher levels. `Trail.tsx` overlays the real exercise buttons on the generated path landscapes. Halos, level numbers, locks, completion checks and focus states remain live, accessible UI driven by actual progress; they are not baked into an illustration. See [artwork provenance](docs/pitch-story-artwork.md).

`node scripts/build-brand.mjs` regenerates the app-icon SVG and PNGs at 180, 192 and 512 px. Earlier icon URLs also serve the new character. The repository URL, manifest scope/start URL, exercise identifiers and `klang.*` storage keys stay stable. Existing history is preserved. Cached daily-plan explanations are translated without changing task IDs, notes or completion credit.

## Visual system

- **Paper world:** warm ivory `#fff8ee`, plum text `#4a293b`, apricot actions `#f0a27e`, sage progress, buttery paths and soft skill colours.
- **Singing stage:** warm dark plum `#211c2b`, cream text and apricot actions. Coloured target notes stay distinct from the mint live-voice trace. Decorative landscapes do not appear in the pitch lane.
- **Typography:** Fraunces for the wordmark and expressive headings; DM Sans and Manrope for controls, guidance and measurements. Fonts are local, licensed through their Fontsource packages and cached offline.
- **Shape:** soft asymmetry, rounded controls, subtle solid bottom edges and plenty of space. No ornamental dashboard panels around the singing lane.

`src/story.css` holds the identity layer; `journey.css` provides path/session layout and `styles.css` provides base and older lesson styles. The browser theme colour follows the paper or stage route. Reduced-motion preferences are respected. Audio timing and scoring never depend on CSS animation.

## Screens

**Today:** one clear action for approximately ten minutes of adaptive practice. The illustration introduces the world, then makes room for today's focus and the next step. Piano support is optional and requires headphones.

**Path:** eighteen existing skill steps grouped into three visual chapters: First notes, Notes in motion, Your own melody. The chapters add structure without resetting the curriculum or changing unlock requirements. A skill returns at increasing difficulty, with three halo segments recording completed sequences. Details open in an accessible panel.

**Exercises:** every exercise remains freely available. The generated skill illustrations match the path; level labels explain differences within a family. Each practice session contains five varied sequences.

**Practice:** one continuous listen → prepare → sing sequence. The large lane is the main focus. Monitoring, Bluetooth sync and no-visual practice remain available.

**Results:** scores, relevant measurements and temporary local playback. Self-assessment can precede objective results. Progress is kept separate when the measurement context differs.

## Verification

Check 320, 390, 768 and 1440 px, keyboard focus, dialog navigation, paper/stage theme switching and offline artwork/font decoding. Existing audio, scoring, progress and safe PWA-update tests continue to apply. Browser audio tests use synthetic microphone input; physical iPhone and Bluetooth testing is separate.

The generated images are optimised to WebP without changing their artwork. Original PNGs are kept in the development workspace. The service worker precaches all artwork, fonts and piano samples.
