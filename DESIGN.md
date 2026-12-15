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

**Home and path.** The illustrated card offers one specific lesson. The first card explains that one second in a single turn is enough to open the next chapter. If several attempts are silent or consistently outside the training range, offer the relevant check. Daily practice is a smaller card with its own setup page.

The six chapters contain 4, 6, 4, 6, 4 and 6 steps. Each landscape follows the chapter’s real contents. A ring shows progress towards the next medal, a badge shows an earned medal and the chapter header shows the required count. Locked steps explain their prerequisites. Headphone-only extras can always be skipped. See [the playability review](docs/playability-review.md).

**Lesson introduction.** Explain the objective before opening the microphone. The first Match pitch has a three-step guide, a link to the range test and an optional unscored warm-up on the actual upcoming notes. Later visits show progress towards the next medal. Include the support-sound selector only when the session uses it.

**Practice.** Listen, count down, sing and rest on a single audio timeline. The starter shows a tolerance band and a meter for one second on pitch. A completed goal stays visible through the remaining turns. Use a short glow and sparkles while the singer is on target, and a quiet completion or miss signal between notes. By ear keeps rhythm visible and withholds pitch and results during singing.

Missing Notes marks each gap in the original phrase and counts down to it. Hold Your Ground uses a balance beam. Harmony Builder places the singer’s third between a root and a fifth. These two games use live guidance at level 1 and hide pitch in later levels.

**Results and history.** Lead with the first real success, earned medals and the next available step. Show the best matched time, best score and average separately. Silence points to the microphone check. Offer separate, temporary playback of the reference and the singer. The active history metric stays visible beside the date on compact screens. A gap represents an unavailable measurement, and zero represents a measured zero.

## Verification

Check 320, 390, 768 and 1440 px, keyboard focus, dialog navigation, paper/stage theme switching and offline artwork/font decoding. Existing audio, scoring, progress and safe PWA-update tests continue to apply. Browser audio tests use synthetic microphone input; physical iPhone and Bluetooth testing is separate.

The generated images are optimised to WebP without changing their artwork. Original PNGs are kept in the development workspace. The service worker precaches all artwork, fonts and piano samples.
