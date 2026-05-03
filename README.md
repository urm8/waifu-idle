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
- 💕 Affection idle mechanic (1/sec passive, +10 per click)
- 🎉 Milestone reactions at 100 / 500 / 1000 affection
- 🔴 System tray with Show/Hide and Quit
- 💾 Affection persists across restarts (localStorage)
