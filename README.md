<div align="center">

![BARCODE — Drop a song. Decode the bars.](./public/readme/hero-banner.svg)

<br/>

![BARCODE Live Typing Highlights](./public/readme/typing-tagline.svg)

<br/>

![BARCODE Core Tech Stack Icons](./public/readme/hero-tech-strip.svg)

<br/>

<a href="https://nextjs.org/"><img src="https://skillicons.dev/icons?i=nextjs,react,ts,tailwind,nodejs,html,css,vercel&theme=dark" alt="Next.js, React, TypeScript, Tailwind CSS, Node.js, HTML5, CSS3, Vercel" height="44"/></a>

<br/><br/>

<p>
  <img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Objects/Headphone.png" width="24" height="24" alt="Headphones" align="absmiddle"/>
  &nbsp;<strong>BARCODE</strong> is an AI-powered rap lyrics intelligence studio for <strong>Desi Hip-Hop, Punjabi, Urdu &amp; Global Rap</strong>.<br/>
  Search any track, play the <strong>full song</strong>, follow <strong>live LRC-synced lyrics</strong>, tap any bar to <strong>decode in Hinglish · EN · हिन्दी · मराठी</strong>, and export <strong>1080×1920 Story Bar Cards</strong>.
</p>

<br/>

![BARCODE Key Metrics](./public/readme/stats-strip.svg)

<br/>

![BARCODE Floating Glass Dock](./public/readme/dock.svg)

</div>

<br/>

![BARCODE Soundwave Divider](./public/readme/wave-divider.svg)

<div align="center">

<a id="the-studio"></a>
![The Studio — Live Stage](./public/readme/header-studio.svg)

<br/>

![BARCODE Studio Live UI — Synced Lyrics, Full Audio & AI Decode](./public/readme/ui-studio.svg)

</div>

<br/>

- <img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Objects/Microphone.png" width="20" height="20" align="absmiddle" alt="Mic"/> **5-Catalog Search**: Simultaneously queries **iTunes IN + US**, **Artist Discography**, **LRCLIB**, and **YouTube (`yt-search`)** alongside curated **Hot Drops** & **Bar of the Day**.
- <img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Objects/Musical%20Note.png" width="20" height="20" align="absmiddle" alt="Sync"/> **Bi-Directional LRC Sync**: Single **`Sync ON / OFF`** pill in Now Playing, **Instrumental Intro Wait** (`Instrumental Intro · Vocals in Xs`), and **Tap-to-Seek** on any lyric bar whether playing or paused.
- <img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Activities/Sparkles.png" width="20" height="20" align="absmiddle" alt="Modes"/> **3 Stage Modes**: Switch instantly between **`Decode`**, **`Rhymes`**, and **`Flow`** without losing your beat.

<br/>

<div align="center">

![BARCODE 4-Language AI Bar Breakdown — Hinglish, English, Hindi, Marathi](./public/readme/ui-decode-languages.svg)

</div>

<br/>

![BARCODE Soundwave Divider](./public/readme/wave-divider.svg)

<div align="center">

<a id="rhyme-engine"></a>
![Rhyme & Flow Engine](./public/readme/header-engine.svg)

<br/>

![BARCODE Deterministic Phonetic & Rhyme Graph](./public/readme/rhyme-engine.svg)

</div>

<br/>

- **Instant Local Phonetics (`src/lib/analysis/`)**: English G2P, Hindi Devanagari Unicode, Romanized Hindi, and code-switched Hinglish — computing syllable counts, IPA rimes, internal rhymes, end-rhyme schemes, slant rhymes, multisyllabic chains, and homophones in **&lt;5ms with zero API calls**.
- **Smart OpenRouter Free-Model Router (`src/lib/analysis/openrouter-free.ts`)**: Live-discovers active `:free` text models and routes per task (`bar_decode` → Gemma 4 31B / Nemotron 3 Ultra 550B · `slang_lookup` → Gemma 4 26B / ERNIE Flash · `cypher_score` → Nemotron Ultra / Lightning) with server + `localStorage` caching and automatic cooldown failover.

<br/>

![BARCODE Soundwave Divider](./public/readme/wave-divider.svg)

<div align="center">

<a id="karaoke-bar-cards"></a>
![Karaoke & Bar Cards](./public/readme/header-karaoke.svg)

<br/>

![BARCODE Fullscreen Kinetic Karaoke Mode](./public/readme/ui-karaoke.svg)

<br/>

![BARCODE 1080×1920 Story Bar Card Studio — Neon, Sticker, Newspaper-Cut](./public/readme/ui-bar-cards.svg)

</div>

<br/>

- **Fullscreen Karaoke (`F` or Swipe Up)**: Huge word-by-word kinetic Acid Lime sweep over a beat-reactive aura with live **`±0.5s`** sync tuning.
- **1080×1920 Story Bar Cards (`S` or Long-Press)**: Render Instagram Story / WhatsApp Status PNGs in **Neon**, **Sticker**, or **Newspaper-Cut** styles auto-tinted from album art — Web Share API on mobile & 1-click PNG download on desktop.

<br/>

![BARCODE Soundwave Divider](./public/readme/wave-divider.svg)

<div align="center">

<a id="the-vault"></a>
![The Vault — Saved Bars](./public/readme/header-vault.svg)

<br/>

![BARCODE The Vault Masonry Wall & Double-Tap Heart Burst](./public/readme/ui-vault.svg)

</div>

<br/>

- <img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Smilies/Red%20Heart.png" width="20" height="20" align="absmiddle" alt="Heart"/> **Double-Tap or Press `L`** on any bar in Studio to trigger a neon Hyper Pink heart burst and save it to **`/vault`**, filterable by **Artist**, **Song**, or **Wordplay** with instant **Bar Card** export.

<br/>

![BARCODE Soundwave Divider](./public/readme/wave-divider.svg)

<div align="center">

<a id="guess-the-bar"></a>
![Guess the Bar — Daily Game](./public/readme/header-game.svg)

<br/>

![BARCODE Guess the Bar Daily 3-Round Hip-Hop Game](./public/readme/ui-game.svg)

</div>

<br/>

- **Daily 3-Round Challenge (`/game`)**: **Fill the Blank**, **Who Said It?**, and **Decode It** generated dynamically from your analyzed catalog — complete with daily **streak tracking** and a **Wordle-style copyable share grid**.

<br/>

![BARCODE Soundwave Divider](./public/readme/wave-divider.svg)

<div align="center">

<a id="artist-versus"></a>
![Artist Versus — Head-to-Head](./public/readme/header-versus.svg)

<br/>

![BARCODE Artist Versus Comparison & Skill Radar](./public/readme/ui-versus.svg)

</div>

<br/>

- **Deep-Linkable Intelligence (`/artists?artist=KR%24NA`)**: Head-to-head **Versus** showdowns comparing **Rhyme Density**, **Multisyllabics**, **Wordplay Score**, and **Syllables / Bar** with an interactive dual skill radar.

<br/>

![BARCODE Soundwave Divider](./public/readme/wave-divider.svg)

<div align="center">

<a id="cypher-mode"></a>
![Cypher Mode — Freestyle Studio](./public/readme/header-cypher.svg)

<br/>

![BARCODE Cypher Mode Freestyle Pad, Beat Sequencer & AI Punchline Score](./public/readme/ui-cypher.svg)

</div>

<br/>

- **Freestyle Over Built-In Loops (`/cypher`)**: Switch between **Boom Bap**, **Dark Trap**, and **Hard Drill**, get live bilingual rhyme highlighting + instant rhyme suggestions as you write, score your verse with the **AI Punchline Score**, and export it as a **Bar Card**.

<br/>

![BARCODE Soundwave Divider](./public/readme/wave-divider.svg)

<div align="center">

<a id="indian-rap-shows"></a>
![Indian Rap Shows — 3-Level Hub](./public/readme/header-shows.svg)

<br/>

![BARCODE Indian Rap Shows 3-Level Drill-Down Hub](./public/readme/ui-shows.svg)

</div>

<br/>

- **3-Level Drill-Down (`/shows`)**: **All Seasons → In-Season Roster & Anthems → Artist Season Albums + Live Discography** across **Legacy (Raftaar &amp; KR$NA · 2026)**, **MTV Hustle S1–S5 (2019–2026)**, and **Red Bull 64 Bars India S1–S4 (2022–2026)** — 1-tap play &amp; decode straight in Studio.

<br/>

![BARCODE Soundwave Divider](./public/readme/wave-divider.svg)

<div align="center">

<a id="slang-dictionary"></a>
![Slang Dictionary — Inline Pop-Over](./public/readme/header-slang.svg)

<br/>

![BARCODE Inline Slang Pop-Over & Cached Glossary](./public/readme/ui-slang.svg)

</div>

<br/>

- **Zero-Friction Glossary (`/slang`)**: Tap any **Laser Cyan dotted-underlined slang word** directly inside the lyric sheet for a live pop-over definition without leaving your bar — automatically saved to your local Desi &amp; Global hip-hop dictionary.

<br/>

![BARCODE Soundwave Divider](./public/readme/wave-divider.svg)

<div align="center">

<a id="theme-system"></a>
![Neon Theme & Auto-Vibe](./public/readme/header-theme.svg)

<br/>

![BARCODE Neon Theme Swatches & Auto-Theme Per Song Morph](./public/readme/palette.svg)

</div>

<br/>

- Late-night neon soundstage aesthetic pairing [`public/bg/barcode-studio-bg.jpg`](./public/bg/barcode-studio-bg.jpg), reactive canvas waves, and translucent **`.liquid-glass`** surfaces. Loading any song proxies its album art via **`/api/artwork`** to extract 3 dominant colours and morph the entire studio theme live.

<br/>

![BARCODE Soundwave Divider](./public/readme/wave-divider.svg)

<div align="center">

<a id="gestures-shortcuts"></a>
![Gestures & Keyboard Shortcuts](./public/readme/header-shortcuts.svg)

<br/>

![BARCODE Interactive Keyboard Shortcuts & Touch Gestures](./public/readme/shortcuts.svg)

</div>

<br/>

![BARCODE Soundwave Divider](./public/readme/wave-divider.svg)

<div align="center">

<a id="architecture"></a>
![System Architecture](./public/readme/header-architecture.svg)

<br/>

![BARCODE End-to-End Animated Architecture Pipeline](./public/readme/architecture-flow.svg)

</div>

<br/>

![BARCODE Soundwave Divider](./public/readme/wave-divider.svg)

<div align="center">

<a id="tech-stack"></a>
![Engineered Tech Stack](./public/readme/header-stack.svg)

<br/>

![BARCODE Full Animated Tech Stack Board](./public/readme/tech-stack.svg)

</div>

<br/>

<details>
<summary><strong>Explore Full Project Folder Structure (click to expand)</strong></summary>

```text
barcode/
├── public/
│   ├── bg/barcode-studio-bg.jpg        # Late-night neon soundstage backdrop
│   ├── readme/                         # 37 self-contained animated SVG mockups, icons & headers
│   ├── favicon.ico
│   ├── manifest.json                   # Installable PWA manifest
│   └── sw.js                           # Offline-resilient service worker
└── src/
    ├── app/
    │   ├── api/
    │   │   ├── analyze/bar/route.ts    # On-demand 4-language AI bar breakdown
    │   │   ├── artists/profile/route.ts# Multi-region artist stats & discography
    │   │   ├── artwork/route.ts        # Allowlisted CORS-safe album art proxy
    │   │   ├── cypher/score/route.ts   # AI Punchline scorer for Cypher Mode
    │   │   ├── health/route.ts         # Runtime engine capabilities check
    │   │   ├── slang/lookup/route.ts   # Contextual rap slang & reference lookup
    │   │   ├── songs/load/route.ts     # Duration-matched YouTube + LRC + phonetics
    │   │   └── songs/search/route.ts   # Multi-catalog song & artist search
    │   ├── artists/page.tsx            # Artist Profiles & Versus comparisons
    │   ├── cypher/page.tsx             # Freestyle pad + looping beats + AI score
    │   ├── game/page.tsx               # Guess the Bar daily 3-round game
    │   ├── shows/page.tsx              # Indian Rap Shows (Legacy · MTV Hustle · 64 Bars)
    │   ├── slang/page.tsx              # Slang & Reference Dictionary
    │   ├── vault/page.tsx              # Saved bars masonry wall
    │   ├── globals.css                 # Liquid glass, neon tokens & animations
    │   ├── icon.svg                    # App vector favicon
    │   ├── layout.tsx                  # Fonts (Syne, Bricolage Grotesque, DM Mono) & PWA
    │   └── page.tsx                    # BARCODE Studio Home & Active Song Stage
    ├── components/
    │   ├── brand/barcode-logo.tsx
    │   ├── navigation/floating-dock.tsx
    │   ├── pwa/pwa-register.tsx
    │   └── studio/                     # bar-card-modal · barcode-studio · flow-map-strip · karaoke-overlay · slang-popover · vibe-backdrop · youtube-audio-engine
    ├── lib/
    │   ├── analysis/                   # language.ts · phonetics.ts · rhymes.ts · llm.ts · openrouter-free.ts
    │   ├── shows/indian-rap-shows.ts   # Curated Legacy, MTV Hustle S1–S5 & Red Bull 64 Bars catalog
    │   ├── storage/barcode-store.ts    # Persistent cache, Vault, Game, Slang & offsets
    │   └── vibe/color-extractor.ts     # Album-art 3-color palette extraction
    └── types/                          # analysis.ts · yt-search.d.ts
```

</details>

<br/>

![BARCODE Soundwave Divider](./public/readme/wave-divider.svg)

<div align="center">

<a id="quick-start"></a>
![Quick Start](./public/readme/header-quickstart.svg)

<br/>

![BARCODE Animated Quick Start Terminal](./public/readme/quickstart-terminal.svg)

</div>

<br/>

```bash
# 1. Install dependencies
npm install

# 2. Optional: configure server-side AI key (phonetics, sync & full playback work without a key)
cp .env.example .env.local
# LLM_PROVIDER=openrouter
# LLM_API_KEY=your_openrouter_or_llm_key_here
# LLM_MODEL=nvidia/nemotron-3.5-lightning:free

# 3. Launch BARCODE Studio on http://localhost:3000
npm run dev

# Production build & start
npm run build && npx next start -p 3000
```

> <img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Travel%20and%20places/Rocket.png" width="20" height="20" align="absmiddle" alt="Rocket"/> API keys are read strictly inside Next.js server route handlers and are **never exposed to the browser**.

<br/>

<div align="center">

![BARCODE — Decode the bars. Understand the art.](./public/readme/equalizer-footer.svg)

</div>
