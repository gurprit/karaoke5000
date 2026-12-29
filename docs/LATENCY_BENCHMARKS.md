# Latency evidence

## Software only

Node 24.22.3 Linux, @roamhq/wrtc 0.10.0, two peer connections on one host. Synthetic 24-sample rectangular pulse every 50 frames of 10 ms mono PCM at 48 kHz. Time from source injection to first decoded sink block crossing 500 PCM counts using one monotonic clock. Median averages middle observations, p95 uses nearest rank. Each configuration ran once in this comparison.

| Opus configuration | pulses | median ms | p95 ms | mean jitter buffer ms | final RTP jitter ms | lost / received | concealment events |
|---|---:|---:|---:|---:|---:|---:|---:|
| default |20/20|37.92|64.97|28.66|0|0 / 529|2|
| requested 10 ms |20/20|59.63|66.93|48.06|0|0 / 1055|2|

The smaller packet interval roughly doubled packet count. No improvement established. Scheduling and adaptive buffering confound single runs. Earlier exploratory 300 ms spacing yielded 57.84/65.92 ms median/p95 and under concurrent browser load 69.68/295.06 ms. That tail approached the pulse interval so the revised harness spaces pulses farther apart and fails on a missing return. The initial Node test runner also failed during native teardown after assertions. The standalone harness explicitly closes peers and exits.

No physical input, Wi-Fi or speaker in these numbers. No credible acoustic estimate yet. The browser reports selected pair RTT, RTP jitter, cumulative loss, concealment events, mean jitter buffer residence and available Web Audio latency estimates. Null or missing means unavailable. RTT is not one-way latency. Concealments are not proven audible dropouts. Encode/decode time, input hardware delay, actual output delay and underruns remain unmeasured where platform counters are absent. Do not add overlapping statistics.

## Physical protocol

1. Log both models, firmware, WebView, network band, separation, TV sound mode and levels. Use internal TV speakers, disable enhancements, Bluetooth and soundbars. Warm up for 30 seconds. Start low and mute immediately on feedback.
2. Run the local Android benchmark for each combination of source and read length three times. Record route, buffer frames, read intervals and partial reads. Read cadence is not capture latency.
3. Pair mic-only. Place an external 48 kHz recorder equidistant from phone and TV speaker. Keep geometry fixed. Record a control with the mic muted using a mechanical click by the phone mic. Verify room reflections. Enable mic, open diagnostics and tap Play test click on phone at least 30 times at irregular intervals over one second apart. The recorder should see the direct click and its TV return. Use mechanical clicks next to the mic if phone audio routing or suppression masks the signal. Record only test signals with consent.
4. For each pair measure onset sample difference × 1000 / sample rate. Subtract 1000 × (TV-to-recorder metres minus click-to-recorder metres) / 343 for unequal distances. Keep the source next to the mic. Count missing returns and ambiguous pairs separately. Report valid count, sorted median, rank ceil(0.95 × count), spread, audible gaps per minute and exported network report. Repeat three times per configuration.
5. Compare processing on/off, default/minimum buffering and normal/game mode one change at a time. Repeat with the fixture and only after clearance with owner-selected official playback. Click timing, focus changes and sustained feedback all matter. Capture and output separation requires hardware reference taps or synchronized instrumentation.

Target 10–20 ms stretch, 20–40 preferred, 40–80 investigate, over 80 likely uncomfortable. Evaluate tails and actual singer comfort before proceeding.
