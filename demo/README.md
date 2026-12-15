# Tollgate demo video

- `tollgate-demo-1080p.mp4` — 1920×1080, 30fps, 95.7s, H.264 + AAC voiceover
- `tollgate-demo-720p.mp4` — 1280×720 cut, same duration/audio
- `narration.py` — 7 voiceover segments (Piper en_US-joe-medium, length-scale 0.9)
- `render.py` — animated PIL frames (dark navy/amber/green UI palette) piped to ffmpeg;
  scene durations are derived from `audio/durations.json` so visuals track narration
- `audio/` — per-segment Piper wavs + assembled `narration.wav`
- `frames-check/` — extracted QC frames; `transcript-check.txt` — faster-whisper (tiny) check

Flow shown with real testnet data: create toll (Lagos traffic dataset, 0.05 XLM/call,
`/t/41fb1a450c`) → HTTP 402 MPP challenge → buyer agent pays on Stellar testnet →
HTTP 200 unlocked with settlement tx
`5bd76a93736ee80ec15b73f9319b0a9b36fc586f745f43675f554153943d31ca`
(earlier receipt `31782d8349c73fde15a1e7f1e339e7c47ff78b87d44d7a7353d3195ec6ea58ad`)
→ dashboard receipts/explorer → Soroban registry
`CBVV5POT6T7BMTUL5TA3MTVQQ6XLJ5364WSWPACWU47ZJY3VAP7DSFKH`.
No music bed; testnet honesty stated on screen and in narration.

Rebuild: regenerate segment wavs with Piper (see narration.py), refresh
`audio/durations.json`, then `python3 render.py`.
