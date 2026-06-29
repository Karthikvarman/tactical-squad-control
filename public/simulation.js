
class Drone {
  constructor(name, x, y, color) {
    this.name = name;

    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.ax = 0;
    this.ay = 0;

    this.targetX = x;
    this.targetY = y;
    this.waypoints = [];
    this.waypointIndex = 0;

    this.mass = 1.0;
    this.maxSpeed = 5.0;
    this.maxForce = 0.3;
    this.radius = 18;
    this.color = color || '#00ffcc';

    this.trail = [];
    this.maxTrailLength = 50;

    this.Kp = 0.08;
    this.Kd = 0.25;

    this.safetyRadius = 70;
    this.repulsionStrength = 15.0;

    this.battery = 100.0;
    this.status = 'Ready';
  }

  update(otherDrones, bounds) {
    let fx = 0;
    let fy = 0;

    if (this.waypoints.length > 0 && this.waypointIndex < this.waypoints.length) {
      const wp = this.waypoints[this.waypointIndex];
      this.targetX = wp[0];
      this.targetY = wp[1];

      const distToWp = Math.hypot(this.x - wp[0], this.y - wp[1]);
      if (distToWp < 25) {
        this.waypointIndex++;
        if (this.waypointIndex >= this.waypoints.length) {
          this.waypoints = [];
          this.waypointIndex = 0;
          this.status = 'Target Reached';
        } else {
          this.status = `Navigating to WP ${this.waypointIndex + 1}`;
        }
      }
    }

    const errX = this.targetX - this.x;
    const errY = this.targetY - this.y;

    let steerX = this.Kp * errX - this.Kd * this.vx;
    let steerY = this.Kp * errY - this.Kd * this.vy;

    const steerForce = Math.hypot(steerX, steerY);
    if (steerForce > this.maxForce) {
      steerX = (steerX / steerForce) * this.maxForce;
      steerY = (steerY / steerForce) * this.maxForce;
    }

    fx += steerX;
    fy += steerY;

    otherDrones.forEach(other => {
      if (other.name === this.name) return;
      const dx = this.x - other.x;
      const dy = this.y - other.y;
      const dist = Math.hypot(dx, dy);

      if (dist < this.safetyRadius && dist > 0.1) {
        const forceMagnitude = this.repulsionStrength * (1.0 / dist - 1.0 / this.safetyRadius);
        fx += (dx / dist) * forceMagnitude;
        fy += (dy / dist) * forceMagnitude;
      }
    });

    const padding = 40;
    if (this.x < padding) fx += this.maxForce * 1.5;
    if (this.x > bounds.width - padding) fx -= this.maxForce * 1.5;
    if (this.y < padding) fy += this.maxForce * 1.5;
    if (this.y > bounds.height - padding) fy -= this.maxForce * 1.5;

    this.ax = fx / this.mass;
    this.ay = fy / this.mass;

    this.vx += this.ax;
    this.vy += this.ay;

    const speed = Math.hypot(this.vx, this.vy);
    if (speed > this.maxSpeed) {
      this.vx = (this.vx / speed) * this.maxSpeed;
      this.vy = (this.vy / speed) * this.maxSpeed;
    }

    this.x += this.vx;
    this.y += this.vy;

    if (speed > 0.1) {
      this.battery = Math.max(0, this.battery - 0.005 * speed);
    }

    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > this.maxTrailLength) {
      this.trail.shift();
    }
  }

  setPath(waypoints) {
    this.waypoints = waypoints;
    this.waypointIndex = 0;
    this.status = 'Executing Path';
  }

  clearPath() {
    this.waypoints = [];
    this.waypointIndex = 0;
    this.targetX = this.x;
    this.targetY = this.y;
    this.status = 'Holding';
  }

  draw(ctx, showTrails) {
    if (showTrails && this.trail.length > 1) {
      ctx.beginPath();
      ctx.strokeStyle = this.color;
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.15;
      ctx.moveTo(this.trail[0].x, this.trail[0].y);
      for (let i = 1; i < this.trail.length; i++) {
        ctx.lineTo(this.trail[i].x, this.trail[i].y);
      }
      ctx.stroke();
      ctx.globalAlpha = 1.0;
    }

    if (Math.hypot(this.x - this.targetX, this.y - this.targetY) > 5) {
      ctx.beginPath();
      ctx.arc(this.targetX, this.targetY, 4, 0, Math.PI * 2);
      ctx.strokeStyle = this.color;
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.moveTo(this.x, this.y);
      ctx.lineTo(this.targetX, this.targetY);
      ctx.strokeStyle = this.color;
      ctx.lineWidth = 0.5;
      ctx.globalAlpha = 0.3;
      ctx.stroke();
      ctx.globalAlpha = 1.0;
    }

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(1.5, 1.5);

    const angle = Math.atan2(this.vy, this.vx);
    ctx.rotate(angle);

    ctx.strokeStyle = '#555566';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-15, -15);
    ctx.lineTo(15, 15);
    ctx.moveTo(15, -15);
    ctx.lineTo(-15, 15);
    ctx.stroke();

    const rotorOffsets = [
      [-15, -15], [15, -15], [15, 15], [-15, 15]
    ];

    rotorOffsets.forEach(([rx, ry], idx) => {
      ctx.beginPath();
      ctx.arc(rx, ry, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#22222a';
      ctx.fill();
      ctx.strokeStyle = this.color;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.save();
      ctx.translate(rx, ry);
      const spinAngle = (Date.now() / 40) + idx * Math.PI/2;
      ctx.rotate(spinAngle);
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(6, 0);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    });

    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(6, 0, 2, 0, Math.PI * 2);
    ctx.fillStyle = '#ff3333';
    ctx.fill();

    ctx.restore();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(this.name, this.x, this.y - 32);

    const barW = 26;
    const barH = 4;
    const bx = this.x - barW / 2;
    const by = this.y - 25;
    ctx.fillStyle = '#333344';
    ctx.fillRect(bx, by, barW, barH);
    ctx.fillStyle = this.battery > 30 ? '#00ff66' : '#ff3333';
    ctx.fillRect(bx, by, barW * (this.battery / 100.0), barH);
  }
}

window.Drone = Drone;
