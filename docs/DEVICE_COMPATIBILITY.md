# Compatibility

| Device | Status | Evidence |
|---|---|---|
| Linux Node local WebRTC peers | Verified compatible for synthetic software transport only | 20/20 pulses in each comparison |
| Managed desktop Chromium | Partially compatible | UI, SDP, synthetic input and fixture passed. Managed UDP policy prevented direct ICE |
| Samsung Galaxy S25 | Not yet tested | Primary phone |
| Older Motorola and Pixel Fold | Not yet tested | API 28+ required |
| Android TV / Google TV | Not yet tested | Needs trusted HTTPS and WebView with WebRTC and Web Audio |
| Smart TV browser | Not yet tested | Check secure context, controls, ICE, audio and video individually |
| Chromecast custom receiver | Not yet tested | Capability probe only |
| Default Cast media receiver | Unsupported for this protocol | Cannot run the paired receiver code |

No physical pairing verified. Record exact model, OS build, firmware, WebView or Cast version, audio route, Wi-Fi, date, test IDs and results for each new row. A smart TV label alone does not imply Cast support.
