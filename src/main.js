import { Character } from './character.js';
import { IdleSystem } from './idle.js';
import { DialogueBubble, getGreeting, getClickLine, getMilestoneLine, getMilestoneThresholds } from './dialogue.js';
import { DEFAULT_PERSONA_ID, PERSONAS, getPersona } from './personas.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const personaSelect = document.getElementById('persona-select');
const messagesEl = document.getElementById('messages');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');
const sendButton = document.getElementById('send-button');
const chatStatus = document.getElementById('chat-status');
const W = canvas.width, H = canvas.height;
const CX = W / 2, CY = H / 2 + 40;

const character = new Character(CX, CY);
const idle = new IdleSystem();
const dialogue = new DialogueBubble();
const milestones = getMilestoneThresholds();
let systemAudioPlaying = false;
let hasSystemAudioState = false;
let currentPersona = getPersona(localStorage.getItem('waifu-idle-persona') || DEFAULT_PERSONA_ID);
let chatHistory = [];
const isElectronRuntime = Boolean(window.waifuAPI?.chatWaifu);

setupPersonaSelect();
applyPersona(currentPersona, false);
if (!isElectronRuntime) {
  setChatStatus('open app');
  addMessage('waifu', 'This browser preview cannot reach Apfel. Open the Electron waifu app, ne~');
}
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

chatForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const text = chatInput.value.trim();
  if (!text) return;

  addMessage('user', text);
  chatInput.value = '';
  await sendWaifuMessage(text);
});

function setupPersonaSelect() {
  for (const persona of PERSONAS) {
    const option = document.createElement('option');
    option.value = persona.id;
    option.textContent = persona.name;
    personaSelect.appendChild(option);
  }

  personaSelect.value = currentPersona.id;
  personaSelect.addEventListener('change', () => {
    applyPersona(getPersona(personaSelect.value), true);
  });
}

function applyPersona(persona, announce) {
  currentPersona = persona;
  localStorage.setItem('waifu-idle-persona', persona.id);
  character.setTheme(persona.theme);
  chatHistory = [];
  messagesEl.textContent = '';
  addMessage('waifu', persona.greeting);
  dialogue.show(announce ? persona.greeting : getGreeting());
}

function addMessage(role, text) {
  const message = document.createElement('div');
  message.className = `message ${role}`;
  message.textContent = text;
  messagesEl.appendChild(message);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

async function sendWaifuMessage(text) {
  chatHistory.push({ role: 'user', content: text });
  setChatBusy(true);

  try {
    const reply = await requestWaifuReply();
    chatHistory.push({ role: 'assistant', content: reply });
    chatHistory = chatHistory.slice(-10);
    addMessage('waifu', reply);
    dialogue.show(reply.length > 48 ? `${reply.slice(0, 45)}...` : reply);
    character.triggerReaction('happy');
  } catch (error) {
    const message = 'Apfel is not answering. Check apfel --model-info.';
    addMessage('waifu', message);
    dialogue.show('Apfel is asleep...');
    console.error(error);
  } finally {
    setChatBusy(false);
  }
}

async function requestWaifuReply() {
  const messages = [
    { role: 'system', content: currentPersona.systemPrompt },
    ...chatHistory.slice(-8),
  ];

  if (!window.waifuAPI?.chatWaifu) {
    throw new Error('Electron waifuAPI bridge is unavailable');
  }

  return window.waifuAPI.chatWaifu({
    model: 'apple-foundationmodel',
    messages,
  });
}

function setChatBusy(isBusy) {
  sendButton.disabled = isBusy;
  chatInput.disabled = isBusy;
  personaSelect.disabled = isBusy;
  setChatStatus(isBusy ? 'thinking' : (isElectronRuntime ? 'apfel' : 'open app'));
}

function setChatStatus(text) {
  chatStatus.textContent = text;
}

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

function loop(now) {
  const dt = now - lastTime; lastTime = now;
  ctx.clearRect(0, 0, W, H);
  character.update(dt); idle.update(dt); dialogue.update(dt);
  const ms = idle.checkMilestone(milestones);
  if (ms) { character.triggerReaction('happy'); dialogue.show(getMilestoneLine(ms)); }
  character.draw(ctx);
  dialogue.draw(ctx, CX, CY - 120);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
