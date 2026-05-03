import { Character } from './character.js';
import { IdleSystem } from './idle.js';
import { DialogueBubble, getGreeting, getClickLine, getMilestoneLine, getMilestoneThresholds } from './dialogue.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const CX = W / 2, CY = H / 2 + 40;

const character = new Character(CX, CY);
const idle = new IdleSystem();
const dialogue = new DialogueBubble();
const milestones = getMilestoneThresholds();
let systemAudioPlaying = false;
let hasSystemAudioState = false;

dialogue.show(getGreeting());
let lastTime = performance.now();

function hitTest(mx, my) {
  const dx = mx - CX, dy = my - (CY - 40);
  return dx*dx + dy*dy < 70*70;
}

canvas.addEventListener('click', (e) => {
  const r = canvas.getBoundingClientRect();
  if (!hitTest(e.clientX - r.left, e.clientY - r.top)) return;
  idle.click();
  character.triggerReaction(['happy','surprised','shy'][Math.floor(Math.random()*3)]);
  dialogue.show(getClickLine());
});

if (window.waifuAPI) {
  window.waifuAPI.onMouseMove(pos => character.setMouse(pos.x, pos.y));
  window.waifuAPI.getSystemAudioPlaying?.().then(isPlaying => {
    setSystemAudioPlaying(isPlaying, false);
  });
  window.waifuAPI.onSystemAudioPlayingChanged?.(isPlaying => {
    setSystemAudioPlaying(isPlaying, true);
  });
} else {
  canvas.addEventListener('mousemove', e => {
    const r = canvas.getBoundingClientRect();
    character.setMouse(e.clientX - r.left, e.clientY - r.top);
  });
}

window.setWaifuMusicPlaying = (isPlaying) => setSystemAudioPlaying(isPlaying, true);
window.setWaifuSystemAudioPlaying = (isPlaying) => setSystemAudioPlaying(isPlaying, true);

function setSystemAudioPlaying(isPlaying, announce) {
  const next = Boolean(isPlaying);
  const changed = !hasSystemAudioState || systemAudioPlaying !== next;
  hasSystemAudioState = true;
  systemAudioPlaying = next;
  character.setDancing(next);

  if (!announce || !changed) return;
  if (next) {
    character.triggerReaction('happy');
    dialogue.show("I hear the beat~!");
  } else {
    dialogue.show("It got quiet...");
  }
}

function drawAffection() {
  const text = `💕 ${idle.affection}`;
  ctx.save();
  ctx.font = 'bold 14px "Helvetica Neue", sans-serif';
  ctx.textAlign = 'center';
  const m = ctx.measureText(text);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.roundRect(W/2 - m.width/2 - 10, H-28, m.width+20, 22, 8);
  ctx.fill();
  ctx.fillStyle = '#d63384';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, W/2, H-17);
  ctx.restore();
}

function loop(now) {
  const dt = now - lastTime; lastTime = now;
  ctx.clearRect(0, 0, W, H);
  character.update(dt); idle.update(dt); dialogue.update(dt);
  const ms = idle.checkMilestone(milestones);
  if (ms) { character.triggerReaction('happy'); dialogue.show(getMilestoneLine(ms)); }
  character.draw(ctx);
  dialogue.draw(ctx, CX, CY - 120);
  drawAffection();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
