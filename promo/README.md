# Shot By Mason — Christmas Unlocked 2026 promo (9:16, 1080×1920, 60 fps)

Everything needed to rebuild the Reels/TikTok promo from source.

| Folder | What it is |
|---|---|
| `capture/` | Playwright recorder for the **real** shotbymason.com (CDP screencast → 60 fps CFR masters; the recorded clips are in `video/public/clips/`). Every non-GET request is aborted, so nothing is ever submitted to the live site. |
| `audio/` | Cleaned voice-over (`vo_clean.wav`), word-level transcript, synthesized SFX (`sfx/`), beat grid, SFX cue list. |
| `tools_*.py` | VO silence trimming/cleanup, caption grouping, SFX synthesis, final mix with auto-ducking. |
| `video/` | Remotion project (`src/Main.tsx` = timeline + scenes, `src/components.tsx` = devices, snow, captions, kinetic type). |

## Rebuild

```bash
# 1. (optional) re-record the site
cd capture && node rec_desktop.js && node rec_mobile.js && cp clips/*.mp4 ../video/public/clips/

# 2. audio — needs the licensed song placed at audio/music_full.wav (not committed)
ffmpeg -ss 178.382 -t 68.5 -i audio/music_full.wav -af afade=t=in:d=0.25 audio/music_bed.wav
python3 tools_captions.py          # → video/src/captions.json
python3 tools_mix.py               # → audio/mix_pre.wav
ffmpeg -i audio/mix_pre.wav -af "volume=1.59dB,alimiter=limit=0.89:level=disabled" -c:a pcm_s24le audio/mix.wav
cp audio/mix.wav video/public/audio/mix.wav

# 3. video
cd video && npm install && npm run studio    # preview / edit
npm run render                               # → out/ShotByMason_ChristmasUnlocked_2026_1080x1920_60fps.mp4
```

`remotion.config.ts` points at the pre-installed Chromium headless shell; change `setBrowserExecutable` (or delete it) on another machine.

## Timeline (seconds)
Intro logo 0–4.75 · Five days / mystery giveaways / R500+ 4.75–10.5 · 21–25 Dec + locked doors 10.5–17.65 · How to enter 17.65–19.3 ·
Step 1 desktop 19.3–25.35 · Step 2 iPhone sign-up 25.35–29.5 · Step 3 Instagram 29.5–35.1 · Step 4 door/username/T&Cs/submit 35.1–44.7 ·
It's that simple / once per day 44.7–49.85 · 5×5×5 49.85–55.3 · Showcase 55.3–61.95 · Finale 61.95–68.

## Notes on what is real vs. motion graphics
* Real recordings: homepage → "Enter for free" click → giveaway page, all five doors (locked, "Mystery prize"), How-to-enter cards, and the real sign-up form being filled in with a reserved placeholder address (`yourname@example.com`). The form is **not** submitted.
* Motion graphics (clearly stylised, not a copy of the site UI): "Verify your email" badge, Instagram follow/like badges, and the username → T&Cs → submit sequence. The doors only open on 21 Dec, and no test account/staging was available, so those steps could not be recorded live.
* No prize is named or shown anywhere; door "openings" only spill light and a "?".
* Music: *Scream & Shout* section 2:58–4:06, chosen to avoid explicit lyrics. Using it in a published ad requires a licence; Instagram/TikTok may mute or block uploads containing it.
