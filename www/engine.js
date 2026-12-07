export const targets = [60, 100, 402.336];

function distance(a, b) {
  const r = Math.PI / 180;
  const chord = Math.sin((b.latitude - a.latitude) * r / 2) ** 2 +
    Math.cos(a.latitude * r) * Math.cos(b.latitude * r) *
    Math.sin((b.longitude - a.longitude) * r / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, chord)));
}

export class Drive {
  constructor() {
    this.previous = null;
    this.speed = null;
    this.top = 0;
    this.distance = 0;
    this.seconds = 0;
    this.history = [];
    this.arm(false);
  }
  arm(enabled = true) {
    this.phase = enabled ? 'waiting' : 'idle';
    this.results = [null, null, null];
    this.runDistance = 0;
    if (enabled && this.previous?.speed != null && this.previous.speed <= 1) this.phase = 'ready';
  }
  interrupt() {
    this.previous = null;
    this.speed = null;
    if (['running', 'ready'].includes(this.phase)) this.arm();
  }
  sample({coords, timestamp}, now = Date.now()) {
    if (!Number.isFinite(timestamp) || now - timestamp > 5000 || timestamp > now + 1000 ||
        ![coords.latitude, coords.longitude, coords.accuracy].every(Number.isFinite) ||
        coords.accuracy > 25) return false;
    let p = this.previous;
    if (p && timestamp <= p.time) return false;
    if (p && timestamp - p.time > 4000) {
      this.interrupt();
      p = null;
    }
    const dt = p ? (timestamp - p.time) / 1000 : 0;
    const meters = p ? distance(p, coords) : 0;
    let speed = coords.speed;
    if (!Number.isFinite(speed) || speed < 0) {
      speed = p ? (meters > Math.max(1.5, coords.accuracy / 2) ? meters / dt : 0) : null;
    }
    const kmh = speed === null ? null : speed * 3.6;
    const travel = (kmh > 1 || p?.speed > 1) ? meters : 0;
    this.speed = kmh;
    this.distance += travel;
    this.seconds += dt;
    this.top = Math.max(this.top, kmh ?? 0);
    this.previous = {...coords, latitude: coords.latitude, longitude: coords.longitude, time: timestamp, speed: kmh};
    this.history.push({time: timestamp, speed: kmh});
    this.history = this.history.filter(s => timestamp - s.time <= 60000);
    if (kmh === null) return true;
    if (this.phase === 'waiting' && kmh <= 1) this.phase = 'ready';
    if (this.phase === 'ready' && kmh > 1 && p?.speed != null) {
      this.phase = 'running';
      this.launch = p.time;
    }
    if (this.phase === 'running' && p) {
      const from = [p.speed, p.speed, this.runDistance];
      this.runDistance += travel;
      const to = [kmh, kmh, this.runDistance];
      targets.forEach((target, i) => {
        if (this.results[i] === null && from[i] < target && to[i] >= target) {
          const fraction = (target - from[i]) / (to[i] - from[i]);
          this.results[i] = (p.time - this.launch) / 1000 + fraction * dt;
        }
      });
      if (this.results.every(v => v !== null)) this.phase = 'done';
      else if (kmh <= 1) this.phase = 'ended';
    }
    return true;
  }
}
