# 100K Overnight

[![Live Demo](https://img.shields.io/badge/Live_Demo-Cloud_Run-2CE5C6?style=for-the-badge&logo=googlecloud)](https://overnight-100k-310963177898.asia-south1.run.app)
[![Built for Gemini 4 Sprints](https://img.shields.io/badge/Gemini_4_Sprints-Bangalore_Edition-4285F4?style=for-the-badge&logo=google)](https://github.com/nkmht9/100k-overnight)
[![Powered by Gemini](https://img.shields.io/badge/AI-Gemini_4_Hydrogen-8E75B2?style=for-the-badge)](https://ai.google.dev/)

A high-octane, 5-minute Telltale-style adaptive survival simulation built for the **Gemini 4 Sprints (Bangalore Edition) — Gaming Track**.

You play a zero-budget solo indie game developer whose passion project unexpectedly explodes to **100,000+ concurrent players on Steam overnight**—30 days before your first storefront payout arrives. Survive 30 time-lapsed days of crashing servers, negative bank debt, impatient fans, and circling investors while a live **Gemini AI Game Master** dynamically generates crises, grades your free-text PR/ops responses, and writes your Day 30 post-mortem.

**Live Playable Build (No Login Required):** https://overnight-100k-310963177898.asia-south1.run.app

---

## Core Features

- **5-Minute / 30-Day Time-Lapse Engine:** Real-time 300-second master clock (`10s = 1 in-game day`) centered above the globe; automatically pauses during live Gemini API calls and triggers the Day 30 Post-Mortem Report at 100% completion or bankruptcy.
- **AI Priority-Based Decision Timers & Radio-Silence Penalties:** Gemini assigns `priority` (`low | medium | high | critical`), `category` (`fan | server | finance | investor`), `decision_window_sec`, and `impact_scale` to every crisis. Letting a timer hit `0s` triggers a `TIMEOUT` evaluation penalizing developer silence.
- **Preset Choices + Custom Free-Text Dev Actions:** Select from 3 dynamic tactical choices or type a custom PR/engineering response graded (`S`–`F`) by Gemini against live metrics and persistent memory flags.
- **Interactive WebGL Globe, Crisis Pins & Scaled Blobs:** Drag/spin the `cobe` WebGL globe (rotating the synchronized 3D procedural space backdrop). Active crises spawn clickable **Crowd** or **Warning** pins on the sphere; resolved issues leave **green pixelated spots**, while missed crises leave **red pixelated blobs** scaled by `impact_scale`.
- **Live Multi-Platform Fan Feed (`Steem`, `Discorn`, `Y`):** Parody community pulse with `ALL | STEEM | DISCORN | Y` tabs drip-feeding Gemini-generated fan posts live with timestamps and sentiment accents.
- **Procedural Cyberpunk Audio:** Zero-dependency Web Audio API engine generating tactile mechanical clicks, dispatch alerts, and a 126 BPM synthwave soundtrack (`BGM` and `SFX` toggles in the top-right HUD)—100% copyright-free.
- **Dynamic Day 30 Post-Mortem & Payout Report:** Live Gemini-generated finale detailing Player Base trajectory, Net Earnings (Day 30 Steam payout minus 30 days of server debt and investor equity cuts), and community verdict.

---

## Architecture Overview

```text
+-------------------------------------------------------------------------+
|                        CLIENT (React + Vite + Tailwind)                 |
|  - Interactive cobe WebGL Globe + 2D Tactical Overlay + 3D Starfield    |
|  - 300s (30-Day) Master Clock & AI Priority Countdown Bars              |
|  - Live Multi-Platform Fan Ticker (Steem / Discorn / Y)                 |
|  - Zero-Dependency Web Audio API Procedural Synth (BGM + SFX)           |
+------------------------------------+------------------------------------+
                                     | HTTPS REST (JSON)
                                     v
+-------------------------------------------------------------------------+
|                    BACKEND (Node.js + Express on Cloud Run)             |
|  - Serves static Vite bundle + /api/game/{start,turn,report}            |
|  - Deterministic stateMath.js (daily server burn, payout vault, clamp)  |
|  - Rolling memory flags (capped for flat token usage across 30 days)    |
+------------------------------------+------------------------------------+
                                     | @google/genai (Interactions API)
                                     v
+-------------------------------------------------------------------------+
|                     LIVE GEMINI API (Strict JSON Schema)                |
|  - Primary: gemini-4-hydrogen (exponential-backoff retry)               |
|  - Fallback: gemini-3.8-flash | generation_config: {thinking_level:"low"}|
|  - Single-call combo: Evaluates choice/TIMEOUT + generates next crisis  |
+-------------------------------------------------------------------------+
