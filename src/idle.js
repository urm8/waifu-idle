export class IdleSystem {
  constructor() {
    this.affection = parseInt(localStorage.getItem('waifu-idle-affection')||'0',10);
    this.accumulator = 0;
    this.triggeredMilestones = new Set(JSON.parse(localStorage.getItem('waifu-idle-milestones')||'[]'));
  }
  save() {
    localStorage.setItem('waifu-idle-affection', String(this.affection));
    localStorage.setItem('waifu-idle-milestones', JSON.stringify([...this.triggeredMilestones]));
  }
  update(dt) {
    this.accumulator += dt;
    if (this.accumulator >= 1000) {
      this.affection += Math.floor(this.accumulator/1000);
      this.accumulator %= 1000;
      this.save();
    }
  }
  click() { this.affection += 10; this.save(); }
  checkMilestone(thresholds) {
    for (const t of thresholds)
      if (this.affection >= t && !this.triggeredMilestones.has(t)) {
        this.triggeredMilestones.add(t); this.save(); return t;
      }
    return null;
  }
}
