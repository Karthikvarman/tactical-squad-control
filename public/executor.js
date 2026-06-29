
class CommandExecutor {
  constructor(drones, bounds) {
    this.drones = drones;
    this.bounds = bounds;

    this.queue = [];
    this.currentCommand = null;
    this.isExecuting = false;

    this.virtualCenter = {
      x: 500,
      y: 300,
      targetX: 500,
      targetY: 300,
      heading: 0,
      speed: 3.5,
      waypoints: [],
      waypointIndex: 0
    };

    this.formationType = 'wedge';
    this.spacing = 80;
    this.isSplitMode = false;

    this.onStatusChange = null;
    this.onCommandComplete = null;
    this.onQueueEmpty = null;
  }

  loadCommands(commands) {
    this.queue = [...commands];
    this.currentCommand = null;
    this.isExecuting = true;
    this.executeNext();
  }

  stop() {
    this.queue = [];
    this.currentCommand = null;
    this.isExecuting = false;
    this.virtualCenter.waypoints = [];
    this.virtualCenter.waypointIndex = 0;
    this.virtualCenter.targetX = this.virtualCenter.x;
    this.virtualCenter.targetY = this.virtualCenter.y;
    this.drones.forEach(d => d.clearPath());
    this.logStatus('All operations aborted. Holding positions.');
  }

  executeNext() {
    if (this.queue.length === 0) {
      this.currentCommand = null;
      this.isExecuting = false;
      this.logStatus('Squad idle. Awaiting orders.');
      if (this.onQueueEmpty) this.onQueueEmpty();
      return;
    }

    this.currentCommand = this.queue.shift();
    this.logStatus(`Executing: ${this.currentCommand.action} - ${JSON.stringify(this.currentCommand)}`);

    switch (this.currentCommand.action) {
      case 'FORMATION':
        this.startFormationCommand(this.currentCommand);
        break;
      case 'MOVE':
        this.startMoveCommand(this.currentCommand);
        break;
      case 'SWEEP':
        this.startSweepCommand(this.currentCommand);
        break;
      case 'SPLIT':
        this.startSplitCommand(this.currentCommand);
        break;
      case 'REGROUP':
        this.startRegroupCommand(this.currentCommand);
        break;
      default:
        console.error('Unknown action type:', this.currentCommand.action);
        this.executeNext();
    }
  }

  startFormationCommand(cmd) {
    this.isSplitMode = false;
    if (cmd.type) this.formationType = cmd.type;
    if (cmd.spacing) this.spacing = cmd.spacing;

    if (cmd.target) {
      this.virtualCenter.waypoints = [cmd.target];
      this.virtualCenter.waypointIndex = 0;
      this.virtualCenter.targetX = cmd.target[0];
      this.virtualCenter.targetY = cmd.target[1];
    } else {
      this.virtualCenter.waypoints = [];
      this.virtualCenter.waypointIndex = 0;
    }

    if (cmd.heading !== undefined) {
      this.virtualCenter.heading = cmd.heading;
    }
  }

  startMoveCommand(cmd) {
    this.isSplitMode = false;
    if (cmd.target) {
      this.virtualCenter.waypoints = [cmd.target];
      this.virtualCenter.waypointIndex = 0;
      this.virtualCenter.targetX = cmd.target[0];
      this.virtualCenter.targetY = cmd.target[1];
    }
  }

  startSweepCommand(cmd) {
    this.isSplitMode = false;
    if (cmd.formation) this.formationType = cmd.formation;

    const area = cmd.area || [100, 100, 900, 500];
    const minX = area[0];
    const minY = area[1];
    const maxX = area[2];
    const maxY = area[3];

    const waypoints = [];
    const stepY = 120;
    let currentY = minY + 50;
    let movingRight = true;

    while (currentY <= maxY) {
      if (movingRight) {
        waypoints.push([minX, currentY]);
        waypoints.push([maxX, currentY]);
      } else {
        waypoints.push([maxX, currentY]);
        waypoints.push([minX, currentY]);
      }
      currentY += stepY;
      movingRight = !movingRight;
    }

    this.virtualCenter.waypoints = waypoints;
    this.virtualCenter.waypointIndex = 0;
    this.virtualCenter.targetX = waypoints[0][0];
    this.virtualCenter.targetY = waypoints[0][1];

    this.logStatus(`Sweep path generated with ${waypoints.length} waypoints.`);
  }

  startSplitCommand(cmd) {
    this.isSplitMode = true;
    this.drones.forEach(drone => drone.clearPath());

    if (cmd.routes && Array.isArray(cmd.routes)) {
      cmd.routes.forEach(route => {
        const drone = this.drones.find(d => d.name === route.drone);
        if (drone && route.waypoints) {
          drone.setPath(route.waypoints);
        }
      });
    } else {
      const ySplit = [150, 300, 450];
      this.drones.forEach((drone, idx) => {
        drone.setPath([
          [200, ySplit[idx]],
          [800, ySplit[idx]]
        ]);
      });
    }
  }

  startRegroupCommand(cmd) {
    this.isSplitMode = false;
    if (cmd.type) this.formationType = cmd.type;

    const target = cmd.target || [500, 300];
    this.virtualCenter.x = target[0];
    this.virtualCenter.y = target[1];
    this.virtualCenter.targetX = target[0];
    this.virtualCenter.targetY = target[1];
    this.virtualCenter.waypoints = [];
    this.virtualCenter.waypointIndex = 0;

    this.drones.forEach(d => d.clearPath());
  }

  update() {
    if (!this.isExecuting || !this.currentCommand) return;

    if (this.isSplitMode) {
      const allFinished = this.drones.every(d => d.waypoints.length === 0);
      if (allFinished) {
        this.logStatus(`Split command completed.`);
        if (this.onCommandComplete) this.onCommandComplete(this.currentCommand);
        this.executeNext();
      }
    } else {
      let targetCenter = [this.virtualCenter.targetX, this.virtualCenter.targetY];

      if (this.virtualCenter.waypoints.length > 0) {
        const wp = this.virtualCenter.waypoints[this.virtualCenter.waypointIndex];
        this.virtualCenter.targetX = wp[0];
        this.virtualCenter.targetY = wp[1];
        targetCenter = wp;

        const dx = targetCenter[0] - this.virtualCenter.x;
        const dy = targetCenter[1] - this.virtualCenter.y;
        const dist = Math.hypot(dx, dy);

        if (dist > 5) {
          this.virtualCenter.heading = Math.atan2(dy, dx);
          const step = Math.min(this.virtualCenter.speed, dist);
          this.virtualCenter.x += (dx / dist) * step;
          this.virtualCenter.y += (dy / dist) * step;
        } else {
          this.virtualCenter.x = targetCenter[0];
          this.virtualCenter.y = targetCenter[1];
          this.virtualCenter.waypointIndex++;

          if (this.virtualCenter.waypointIndex >= this.virtualCenter.waypoints.length) {
            this.virtualCenter.waypoints = [];
            this.virtualCenter.waypointIndex = 0;
          }
        }
      }

      const targets = window.Formations.computePositions(
        this.formationType,
        [this.virtualCenter.x, this.virtualCenter.y],
        this.virtualCenter.heading,
        this.spacing
      );

      this.drones.forEach((drone, idx) => {
        drone.targetX = targets[idx][0];
        drone.targetY = targets[idx][1];
      });

      const centerArrived = this.virtualCenter.waypoints.length === 0 &&
                            Math.hypot(this.virtualCenter.x - this.virtualCenter.targetX, this.virtualCenter.y - this.virtualCenter.targetY) < 10;

      const dronesArrived = this.drones.every(drone =>
        Math.hypot(drone.x - drone.targetX, drone.y - drone.targetY) < 25
      );

      if (centerArrived && dronesArrived) {
        this.logStatus(`Command completed: ${this.currentCommand.action}`);
        if (this.onCommandComplete) this.onCommandComplete(this.currentCommand);
        this.executeNext();
      }
    }
  }

  draw(ctx) {
    if (this.isSplitMode) return;

    ctx.beginPath();
    ctx.arc(this.virtualCenter.x, this.virtualCenter.y, 6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(this.virtualCenter.x, this.virtualCenter.y);
    ctx.lineTo(
      this.virtualCenter.x + Math.cos(this.virtualCenter.heading) * 15,
      this.virtualCenter.y + Math.sin(this.virtualCenter.heading) * 15
    );
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    if (this.virtualCenter.waypoints.length > 0) {
      ctx.beginPath();
      ctx.moveTo(this.virtualCenter.x, this.virtualCenter.y);
      for (let i = this.virtualCenter.waypointIndex; i < this.virtualCenter.waypoints.length; i++) {
        ctx.lineTo(this.virtualCenter.waypoints[i][0], this.virtualCenter.waypoints[i][1]);
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.stroke();
      ctx.setLineDash([]);

      const dest = this.virtualCenter.waypoints[this.virtualCenter.waypoints.length - 1];
      ctx.beginPath();
      ctx.arc(dest[0], dest[1], 8, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffcc00';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.moveTo(this.drones[0].x, this.drones[0].y);
    for (let i = 1; i < this.drones.length; i++) {
      ctx.lineTo(this.drones[i].x, this.drones[i].y);
    }
    if (this.formationType === 'circle') {
      ctx.closePath();
    }
    ctx.strokeStyle = 'rgba(0, 255, 204, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  logStatus(msg) {
    if (this.onStatusChange) {
      this.onStatusChange(msg);
    }
  }
}

window.CommandExecutor = CommandExecutor;
