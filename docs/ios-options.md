# iOS options for Pitch Story

Decision: keep developing the PWA. Revisit native audio after the gameplay and
physical iPhone audio review are stable.

| Approach                              | Reuse                                                                     | Main benefit                                       | Main work                                                                                            |
| ------------------------------------- | ------------------------------------------------------------------------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Current PWA                           | All current code                                                          | Fast releases, install/offline, no store pipeline  | Browser limits on input selection, audio routes and monitoring                                       |
| Capacitor shell + native audio module | React UI, lesson generation, scoring and history models                   | iOS distribution and targeted native audio control | Swift audio bridge, sample timestamps, interruptions, route changes, testing and store delivery      |
| SwiftUI + AVAudioEngine               | Concepts, assets and test vectors; TS scoring would need a bridge or port | Full native UI and audio lifecycle integration     | Rebuild UI, audio engine, persistence, offline assets and migration; substantial parallel validation |

A wrapper alone does not fix Web Audio routing or Bluetooth latency. The useful
change would be a native audio layer with timestamped capture and playback,
explicit route handling and a well-defined bridge back to the existing game
logic. This is a separate engineering project, not a one-click conversion.

Native iOS can inspect the active input/output route, request an available input
and read audio latency properties. The OS, accessory and audio-session category
still constrain valid combinations. A preferred input is a request, not a promise
that every built-in/Bluetooth microphone and output combination is available.
Bluetooth transport latency does not disappear in a native app; direct monitoring
can still be delayed. Wired audio remains the more predictable baseline.

Official Apple references consulted 8 December 2026:

- [Preferred input](<https://developer.apple.com/documentation/avfaudio/avaudiosession/setpreferredinput(_:)>)
- [Current audio route](https://developer.apple.com/documentation/avfaudio/avaudiosession/currentroute)
- [Output latency](https://developer.apple.com/documentation/avfaudio/avaudiosession/outputlatency)

The current Linux environment can build and run the web app and its browser/audio
tests directly. Compiling, signing and testing a real iOS target needs macOS/Xcode
and physical iPhone/headphone access. Code generation ability is not a substitute
for that validation. There is no reliable disclosed training ratio from which to
claim equal or unequal model expertise across Swift and web development.

If native becomes worthwhile, start with a small audio proof: built-in microphone
plus wired output, built-in microphone plus Bluetooth output where the OS allows
it, headset microphone mode, interruption/reconnect and measured monitoring
latency. Keep the existing PWA as the comparison baseline before choosing a rewrite.
