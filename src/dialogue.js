const GREETINGS = ['Ohayou~!', "You're back~", 'I missed you!', 'Konnichiwa!', 'Hehe, hi~!'];
const CLICK_LINES = ['Kyaa!', 'Ehehe~', 'You noticed me!', "D-don't tease me!", 'Uwaaa~!', 'H-hey!', 'That tickles~!', 'Baka!', 'Mou~!'];
const MILESTONES = { 100: 'You really like me... right? 💕', 500: "I-I'm so happy I could cry~!", 1000: "We'll be together forever... won't we? 🌸" };

export const getGreeting = () => GREETINGS[Math.floor(Math.random()*GREETINGS.length)];
export const getClickLine = () => CLICK_LINES[Math.floor(Math.random()*CLICK_LINES.length)];
export const getMilestoneLine = (n) => MILESTONES[n] || null;
export const getMilestoneThresholds = () => Object.keys(MILESTONES).map(Number);

export class DialogueBubble {
  constructor() { this.text=''; this.opacity=0; this.timer=0; }
  show(text) { this.text=text; this.opacity=1; this.timer=2500; }
  update(dt) { if (this.timer>0) { this.timer-=dt; if (this.timer<500) this.opacity=Math.max(0,this.timer/500); } }
  draw(ctx, x, y) {
    if (this.opacity<=0||!this.text) return;
    ctx.save(); ctx.globalAlpha=this.opacity;
    ctx.font='bold 13px "Helvetica Neue",sans-serif';
    const pw=ctx.measureText(this.text).width+20, ph=28, bx=x-pw/2, by=y-ph;
    ctx.fillStyle='rgba(255,255,255,0.92)';
    ctx.beginPath(); ctx.roundRect(bx,by,pw,ph,10); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x-6,by+ph); ctx.lineTo(x,by+ph+8); ctx.lineTo(x+6,by+ph); ctx.fill();
    ctx.fillStyle='#d63384'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(this.text,x,by+ph/2); ctx.restore();
  }
}
