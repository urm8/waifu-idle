const TWO_PI = Math.PI * 2;

export class Character {
  constructor(cx, cy) {
    this.cx = cx; this.cy = cy; this.time = 0;
    this.blinkTimer = this.nextBlink(); this.blinking = false; this.blinkDuration = 150;
    this.reaction = null; this.reactionTimer = 0;
    this.particles = [];
    this.mouseX = cx; this.mouseY = cy - 100;
    this.dancing = false;
    this.noteTimer = 0;
    this.theme = {
      hair: '#4a2d6b',
      hairLight: '#5c3a8a',
      dressTop: '#ff6b9d',
      dressBottom: '#c44dff',
      eye: '#7c3aed',
    };
  }
  nextBlink() { return 3000 + Math.random() * 4000; }
  setMouse(x, y) { this.mouseX = x; this.mouseY = y; }
  setTheme(theme) {
    this.theme = { ...this.theme, ...theme };
  }
  setDancing(isDancing) {
    this.dancing = Boolean(isDancing);
  }
  triggerReaction(type) {
    this.reaction = type; this.reactionTimer = 1500;
    if (type === 'happy') for (let i = 0; i < 3; i++)
      this.particles.push({ x: this.cx+(Math.random()-.5)*40, y: this.cy-60,
        vx: (Math.random()-.5)*1.5, vy: -1.5-Math.random(), life: 1200, maxLife: 1200, type: 'heart' });
  }
  update(dt) {
    this.time += dt;
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinking = !this.blinking;
      this.blinkTimer = this.blinking ? this.blinkDuration : this.nextBlink();
    }
    if (this.reactionTimer > 0 && (this.reactionTimer -= dt) <= 0) this.reaction = null;
    if (this.dancing) {
      this.noteTimer -= dt;
      if (this.noteTimer <= 0) {
        this.noteTimer = 280;
        this.particles.push({
          x: this.cx + (Math.random() < 0.5 ? -58 : 58) + (Math.random() - 0.5) * 14,
          y: this.cy - 84 + (Math.random() - 0.5) * 20,
          vx: (Math.random() - 0.5) * 0.6,
          vy: -0.9 - Math.random() * 0.5,
          life: 900,
          maxLife: 900,
          type: 'note',
        });
      }
    }
    for (const p of this.particles) { p.x += p.vx; p.y += p.vy; p.life -= dt; }
    this.particles = this.particles.filter(p => p.life > 0);
  }
  draw(ctx) {
    const bob = Math.sin(this.time / 1000 * Math.PI) * 2;
    const dance = this.getDanceMotion();
    const x = this.cx + dance.side;
    const y = this.cy + bob + dance.bounce;
    this.drawBody(ctx, x, y, dance);
    this.drawHead(ctx, x + dance.headSide, y - 70 + dance.headBounce);
    this.drawParticles(ctx);
  }
  getDanceMotion() {
    if (!this.dancing) return { side: 0, bounce: 0, headSide: 0, headBounce: 0, lean: 0, arm: 0 };
    return {
      side: Math.sin(this.time / 190) * 8,
      bounce: -Math.abs(Math.sin(this.time / 150)) * 6,
      headSide: Math.sin(this.time / 150 + 0.8) * 4,
      headBounce: -Math.abs(Math.sin(this.time / 170 + 0.4)) * 3,
      lean: Math.sin(this.time / 220) * 0.1,
      arm: Math.sin(this.time / 130),
    };
  }
  drawBody(ctx, x, y, dance) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(dance.lean);
    ctx.translate(-x, -y);
    ctx.fillStyle = '#ffe0d0'; ctx.fillRect(x-8, y-35, 16, 20);
    ctx.strokeStyle = '#ffe0d0'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    const armLift = this.dancing ? dance.arm * 18 : 0;
    ctx.beginPath(); ctx.moveTo(x-26, y-8); ctx.quadraticCurveTo(x-48, y+2-armLift, x-54, y+26-armLift); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x+26, y-8); ctx.quadraticCurveTo(x+48, y+2+armLift, x+54, y+26+armLift); ctx.stroke();
    const g = ctx.createLinearGradient(x, y-15, x, y+55);
    g.addColorStop(0, this.theme.dressTop); g.addColorStop(1, this.theme.dressBottom);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x-28,y-15); ctx.quadraticCurveTo(x-35,y+30,x-40,y+55);
    ctx.lineTo(x+40,y+55); ctx.quadraticCurveTo(x+35,y+30,x+28,y-15); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#fff'; ctx.beginPath(); ctx.moveTo(x,y-10); ctx.lineTo(x-10,y);
    ctx.lineTo(x,y+5); ctx.lineTo(x+10,y); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  drawHead(ctx, x, y) {
    ctx.save();
    const off = this.reaction==='shy' ? 5 : 0;
    const X = x+off;
    ctx.fillStyle=this.theme.hair; ctx.beginPath(); ctx.ellipse(X,y+2,46,48,0,0,TWO_PI); ctx.fill();
    ctx.fillStyle='#ffe0d0'; ctx.beginPath(); ctx.ellipse(X,y+4,36,38,0,0,TWO_PI); ctx.fill();
    ctx.fillStyle=this.theme.hairLight; ctx.beginPath(); ctx.ellipse(X,y-18,42,24,0,Math.PI,TWO_PI); ctx.fill();
    ctx.fillStyle=this.theme.hair;
    ctx.beginPath(); ctx.ellipse(X-38,y+10,12,40,-0.15,0,TWO_PI); ctx.fill();
    ctx.beginPath(); ctx.ellipse(X+38,y+10,12,40,0.15,0,TWO_PI); ctx.fill();
    ctx.strokeStyle=this.theme.hairLight; ctx.lineWidth=3; ctx.lineCap='round';
    const wave = Math.sin(this.time/(this.dancing ? 190 : 600))*3;
    ctx.beginPath(); ctx.moveTo(X,y-40); ctx.quadraticCurveTo(X+10+wave,y-60,X+5,y-55); ctx.stroke();
    this.drawEyes(ctx, X, y+4);
    if (this.reaction==='happy') {
      ctx.strokeStyle='#d63384'; ctx.lineWidth=2;
      ctx.beginPath(); ctx.arc(X,y+16,6,0,Math.PI); ctx.stroke();
    } else if (this.reaction==='surprised') {
      ctx.fillStyle='#d63384'; ctx.beginPath(); ctx.ellipse(X,y+18,4,6,0,0,TWO_PI); ctx.fill();
    } else {
      ctx.strokeStyle='#d6849e'; ctx.lineWidth=1.5;
      ctx.beginPath(); ctx.arc(X,y+15,4,0.1,Math.PI-0.1); ctx.stroke();
    }
    const ba = this.reaction==='shy' ? 0.45 : 0.18;
    ctx.fillStyle=`rgba(255,100,130,${ba})`;
    ctx.beginPath(); ctx.ellipse(X-22,y+10,10,6,0,0,TWO_PI); ctx.fill();
    ctx.beginPath(); ctx.ellipse(X+22,y+10,10,6,0,0,TWO_PI); ctx.fill();
    ctx.restore();
  }
  drawEyes(ctx, hx, hy) {
    const ey = hy+2, lx = hx-14, rx = hx+14;
    if (this.reaction==='happy') {
      ctx.strokeStyle='#4a2d6b'; ctx.lineWidth=2.5; ctx.lineCap='round';
      for (const ex of [lx,rx]) { ctx.beginPath(); ctx.arc(ex,ey+2,7,Math.PI+0.3,-0.3); ctx.stroke(); } return;
    }
    if (this.reaction==='surprised') {
      for (const ex of [lx,rx]) {
        ctx.fillStyle='#fff'; ctx.beginPath(); ctx.ellipse(ex,ey,11,13,0,0,TWO_PI); ctx.fill();
        ctx.strokeStyle='#4a2d6b'; ctx.lineWidth=1.5; ctx.stroke();
        ctx.fillStyle='#4a2d6b'; ctx.beginPath(); ctx.arc(ex,ey,5,0,TWO_PI); ctx.fill();
        ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(ex+2,ey-3,2,0,TWO_PI); ctx.fill();
      } return;
    }
    if (this.blinking) {
      ctx.strokeStyle='#4a2d6b'; ctx.lineWidth=2;
      for (const ex of [lx,rx]) { ctx.beginPath(); ctx.moveTo(ex-7,ey); ctx.lineTo(ex+7,ey); ctx.stroke(); } return;
    }
    const dx=this.mouseX-hx, dy=this.mouseY-hy, d=Math.sqrt(dx*dx+dy*dy)||1;
    const ox=(dx/d)*Math.min(4,d*0.02), oy=(dy/d)*Math.min(4,d*0.02);
    for (const ex of [lx,rx]) {
      ctx.fillStyle='#fff'; ctx.beginPath(); ctx.ellipse(ex,ey,9,11,0,0,TWO_PI); ctx.fill();
      ctx.strokeStyle='#4a2d6b'; ctx.lineWidth=1.5; ctx.stroke();
      ctx.fillStyle=this.theme.eye; ctx.beginPath(); ctx.arc(ex+ox,ey+oy,5.5,0,TWO_PI); ctx.fill();
      ctx.fillStyle='#2d1050'; ctx.beginPath(); ctx.arc(ex+ox,ey+oy,2.5,0,TWO_PI); ctx.fill();
      ctx.fillStyle='rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.arc(ex+ox+2,ey+oy-3,2,0,TWO_PI); ctx.fill();
      ctx.beginPath(); ctx.arc(ex+ox-1.5,ey+oy+2,1,0,TWO_PI); ctx.fill();
      ctx.strokeStyle='#3b1a5e'; ctx.lineWidth=2;
      ctx.beginPath(); ctx.ellipse(ex,ey-1,9,11,0,Math.PI+0.4,-0.4); ctx.stroke();
    }
  }
  drawParticles(ctx) {
    for (const p of this.particles) {
      ctx.save(); ctx.globalAlpha=Math.max(0,p.life/p.maxLife);
      ctx.fillStyle = p.type === 'note' ? '#7c3aed' : '#ff4d8d';
      ctx.font=`${12+(1-p.life/p.maxLife)*6}px serif`;
      ctx.textAlign='center'; ctx.fillText(p.type === 'note' ? '♪' : '❤',p.x,p.y); ctx.restore();
    }
  }
}
