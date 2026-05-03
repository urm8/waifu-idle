# Waifu Idle

Desktop companion idle game for macOS. A waifu character lives on your desktop — her eyes track your cursor, she reacts to clicks, and accumulates affection over time.

## Setup

```bash
npm install
npm start
```

## Dev mode (hot reload)

```bash
npm run dev
```

## Features

- 👁️ Transparent always-on-top window, draggable
- 💜 Canvas-drawn anime character with eye tracking
- 🖱️ Click reactions: happy (^_^), surprised (O_O), shy + dialogue bubbles
- 🎵 Dances automatically while macOS system audio is playing
- 💬 Apfel-powered chat panel with Spanish, Japanese, Turkish, and German waifu personas
- 💕 Affection idle mechanic (1/sec passive, +10 per click)
- 🎉 Milestone reactions at 100 / 500 / 1000 affection
- 🔴 System tray with Show/Hide and Quit
- 💾 Affection persists across restarts (localStorage)

## Local chat

Start Apfel's local OpenAI-compatible server before chatting:

```bash
apfel --serve
```

The app calls `http://127.0.0.1:11434/v1/chat/completions` from Electron main using the `apple-foundationmodel` model.

For launchd autostart setup, see `apfell_setup.md`.
