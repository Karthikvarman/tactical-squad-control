
document.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('sim-canvas');
  const ctx = canvas.getContext('2d');

  const connStatus = document.getElementById('connection-status');
  const txtCommandInput = document.getElementById('command-input');
  const btnTransmit = document.getElementById('btn-transmit');
  const btnAbort = document.getElementById('btn-abort');
  const txtExplanation = document.getElementById('tactical-explanation');
  const consoleLogs = document.getElementById('console-logs');
  const btnClearLogs = document.getElementById('btn-clear-logs');

  const chkTrails = document.getElementById('chk-trails');
  const chkGrid = document.getElementById('chk-grid');

  const drones = [
    new Drone('Alpha', 300, 300, '#00ffcc'),
    new Drone('Beta', 400, 200, '#3399ff'),
    new Drone('Gamma', 400, 400, '#cc66ff')
  ];

  const bounds = { width: canvas.width, height: canvas.height };

  const executor = new CommandExecutor(drones, bounds);

  executor.onStatusChange = (msg) => logToConsole(`[EXECUTOR] ${msg}`, 'system');
  executor.onCommandComplete = (cmd) => logToConsole(`[COMPLETED] ${cmd.action} operation completed.`, 'response');
  executor.onQueueEmpty = () => {
    logToConsole('[SQUAD] All queue actions finished. Standing by.', 'response');
    txtExplanation.innerText = "Squad operations completed. Awaiting next command.";
  };

  checkLLMConnection();

  executor.loadCommands([
    { action: 'REGROUP', type: 'wedge', target: [500, 300] }
  ]);

  function loop() {
    ctx.fillStyle = '#030407';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (chkGrid.checked) {
      drawTacticalGrid();
    }

    executor.update();

    drones.forEach(drone => {
      drone.update(drones, bounds);
    });

    executor.draw(ctx);
    drones.forEach(drone => {
      drone.draw(ctx, chkTrails.checked);
    });

    updateTelemetryHUD();

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  function drawTacticalGrid() {
    ctx.save();

    ctx.strokeStyle = 'rgba(0, 255, 204, 0.1)';
    ctx.lineWidth = 1;
    ctx.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);

    ctx.strokeStyle = 'rgba(0, 255, 204, 0.03)';
    ctx.lineWidth = 1;
    for (let x = 100; x < canvas.width; x += 100) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 100; y < canvas.height; y += 100) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    ctx.strokeStyle = 'rgba(0, 255, 204, 0.08)';
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.moveTo(cx - 30, cy); ctx.lineTo(cx + 30, cy);
    ctx.moveTo(cx, cy - 30); ctx.lineTo(cx, cy + 30);
    ctx.stroke();

    const radii = [100, 200, 300, 400];
    radii.forEach(r => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    const pad = 20;
    ctx.strokeStyle = 'rgba(0, 255, 204, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pad, pad + 15); ctx.lineTo(pad, pad); ctx.lineTo(pad + 15, pad);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(canvas.width - pad, pad + 15); ctx.lineTo(canvas.width - pad, pad); ctx.lineTo(canvas.width - pad - 15, pad);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(pad, canvas.height - pad - 15); ctx.lineTo(pad, canvas.height - pad); ctx.lineTo(pad + 15, canvas.height - pad);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(canvas.width - pad, canvas.height - pad - 15); ctx.lineTo(canvas.width - pad, canvas.height - pad); ctx.lineTo(canvas.width - pad - 15, canvas.height - pad);
    ctx.stroke();

    ctx.restore();
  }

  function updateTelemetryHUD() {
    drones.forEach(drone => {
      const rowId = `row-${drone.name.toLowerCase()}`;
      const row = document.getElementById(rowId);
      if (!row) return;

      row.querySelector('.pos-val').innerText = `[${drone.x.toFixed(1)}, ${drone.y.toFixed(1)}]`;
      row.querySelector('.vel-val').innerText = `[${drone.vx.toFixed(2)}, ${drone.vy.toFixed(2)}]`;
      row.querySelector('.bat-val').innerText = `${drone.battery.toFixed(1)}%`;
      row.querySelector('.stat-val').innerText = drone.status;

      const led = row.querySelector('.indicator-led');
      if (drone.battery < 20) {
        led.className = 'indicator-led warning';
        row.querySelector('.bat-val').style.color = 'var(--danger)';
      } else {
        led.className = 'indicator-led online';
        row.querySelector('.bat-val').style.color = '';
      }
    });
  }

  function logToConsole(message, type = 'system') {
    const entry = document.createElement('div');
    entry.className = `log-entry ${type}`;
    const timestamp = new Date().toLocaleTimeString();
    entry.innerText = `[${timestamp}] ${message}`;
    consoleLogs.appendChild(entry);
    consoleLogs.scrollTop = consoleLogs.scrollHeight;
  }

  btnClearLogs.addEventListener('click', () => {
    consoleLogs.innerHTML = '';
  });

  async function checkLLMConnection() {
    try {
      const res = await fetch('/api/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: 'ping', currentContext: getSimulationContext() })
      });
      const data = await res.json();
      if (data.mock) {
        setConnectionStatus(false);
      } else {
        setConnectionStatus(true);
      }
    } catch (err) {
      setConnectionStatus(false);
    }
  }

  function setConnectionStatus(connected) {
    if (connected) {
      connStatus.innerText = 'LLM CONNECTED';
      connStatus.className = 'value badge online';
      logToConsole('[SYSTEM] Gemini LLM engine verified and connected.', 'system');
    } else {
      connStatus.innerText = 'LOCAL MOCK MODE';
      connStatus.className = 'value badge warning';
      logToConsole('[SYSTEM] Gemini key not detected. Operating in local rules/heuristics mode.', 'warn');
    }
  }

  function getSimulationContext() {
    return {
      drones: {
        Alpha: [Math.round(drones[0].x), Math.round(drones[0].y)],
        Beta: [Math.round(drones[1].x), Math.round(drones[1].y)],
        Gamma: [Math.round(drones[2].x), Math.round(drones[2].y)]
      },
      formationType: executor.formationType,
      formationCenter: [Math.round(executor.virtualCenter.x), Math.round(executor.virtualCenter.y)]
    };
  }

  btnTransmit.addEventListener('click', async () => {
    const rawText = txtCommandInput.value.trim();
    if (!rawText) return;

    logToConsole(`[COMMAND SENT] "${rawText}"`, 'command');
    txtExplanation.innerText = "Transmitting to squad controller...";

    const context = getSimulationContext();

    try {
      const response = await fetch('/api/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: rawText, currentContext: context })
      });
      const result = await response.json();

      if (result.mock) {
        logToConsole('[SYSTEM] API returned mock trigger. Running local heuristic parser.', 'warn');
        runLocalMockParser(rawText);
      } else {
        logToConsole('[SYSTEM] Plan received from Gemini API.', 'response');
        executeTacticalPlan(result.data);
      }
    } catch (error) {
      logToConsole(`[ERROR] Command transmission failed: ${error.message}. Running fallback.`, 'error');
      runLocalMockParser(rawText);
    }
  });

  document.querySelectorAll('.preset-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const action = e.target.getAttribute('data-action');
      logToConsole(`[MANUAL OVERRIDE] Triggering command ${action}`, 'command');

      let cmdSeq = [];
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;

      switch (action) {
        case 'WEDGE':
          cmdSeq = [{ action: 'FORMATION', type: 'wedge', target: [cx, cy] }];
          break;
        case 'LINE':
          cmdSeq = [{ action: 'FORMATION', type: 'line', target: [cx, cy] }];
          break;
        case 'COLUMN':
          cmdSeq = [{ action: 'FORMATION', type: 'column', target: [cx - 100, cy] }];
          break;
        case 'CIRCLE':
          cmdSeq = [{ action: 'FORMATION', type: 'circle', target: [cx, cy] }];
          break;
        case 'SWEEP':
          cmdSeq = [
            { action: 'FORMATION', type: 'line', target: [150, 150] },
            { action: 'SWEEP', formation: 'line', area: [150, 150, 850, 450] }
          ];
          break;
        case 'SPLIT':
          cmdSeq = [{
            action: 'SPLIT',
            routes: [
              { drone: 'Alpha', waypoints: [[200, 150], [800, 150], [500, 150]] },
              { drone: 'Beta', waypoints: [[200, 300], [800, 300], [500, 300]] },
              { drone: 'Gamma', waypoints: [[200, 450], [800, 450], [500, 450]] }
            ]
          }];
          break;
        case 'REGROUP':
          cmdSeq = [{ action: 'REGROUP', type: 'wedge', target: [cx, cy] }];
          break;
      }

      executeTacticalPlan({
        explanation: `Manual override triggered command sequence for: ${action}`,
        commands: cmdSeq
      });
    });
  });

  btnAbort.addEventListener('click', () => {
    logToConsole('[ABORT] Emergency halt triggered. Stopping squad.', 'error');
    executor.stop();
  });

  function executeTacticalPlan(plan) {
    if (!plan || !plan.commands || plan.commands.length === 0) {
      logToConsole('[SYSTEM] Plan contains no executable commands.', 'warn');
      return;
    }

    txtExplanation.innerText = plan.explanation || "Executing tactical routing...";
    logToConsole(`[PLAN DETAILS] ${plan.explanation || 'No summary'}`, 'response');

    plan.commands.forEach((c, idx) => {
      logToConsole(`  -> Command ${idx + 1}: ${c.action} ${c.type || ''}`, 'response');
    });

    executor.loadCommands(plan.commands);
  }

  function runLocalMockParser(text) {
    const t = text.toLowerCase();
    let commands = [];
    let explanation = "";

    const cx = canvas.width / 2;
    const cy = canvas.height / 2;

    if (t.includes('wedge') || t.includes('v formation') || t.includes('v-shape') || t.includes('triangle')) {
      explanation = "Forming wedge/V configuration relative to center.";
      commands.push({ action: 'FORMATION', type: 'wedge', target: [cx, cy] });
    } else if (t.includes('column') || t.includes('file') || t.includes('queue') || t.includes('single line')) {
      explanation = "Forming a column profile to navigate narrow vectors.";
      commands.push({ action: 'FORMATION', type: 'column', target: [cx - 100, cy] });
    } else if (t.includes('circle') || t.includes('ring') || t.includes('perimeter')) {
      explanation = "Establishing circular defensive ring around target.";
      commands.push({ action: 'FORMATION', type: 'circle', target: [cx, cy] });
    } else if (t.includes('line') || t.includes('row') || t.includes('horizontal') || t.includes('vertical')) {
      explanation = "Assembling in horizontal line layout.";
      commands.push({ action: 'FORMATION', type: 'line', target: [cx, cy] });
    }

    if (t.includes('sweep') || t.includes('search') || t.includes('lawnmower') || t.includes('explore')) {
      explanation = "Initiating lawnmower search sweep over the designated grid sector.";
      if (commands.length === 0) {
        commands.push({ action: 'FORMATION', type: 'line', target: [150, 150] });
      }
      commands.push({ action: 'SWEEP', formation: commands[0]?.type || 'line', area: [150, 150, 850, 450] });
    } else if (t.includes('split') || t.includes('route') || t.includes('divide') || t.includes('separate')) {
      explanation = "Disbanding formation and dispatching drones to coordinate individual sector patrols.";
      commands.push({
        action: 'SPLIT',
        routes: [
          { drone: 'Alpha', waypoints: [[200, 150], [800, 150], [500, 150]] },
          { drone: 'Beta', waypoints: [[200, 300], [800, 300], [500, 300]] },
          { drone: 'Gamma', waypoints: [[200, 450], [800, 450], [500, 450]] }
        ]
      });
    } else if (t.includes('regroup') || t.includes('gather') || t.includes('assemble') || t.includes('together') || t.includes('merge')) {
      explanation = "Recalling squad to regroup into wedge shape at visual center.";
      commands.push({ action: 'REGROUP', type: 'wedge', target: [500, 300] });
    }

    if (commands.length === 0) {
      if (t.includes('top right')) {
        explanation = "Translating squad formation center to top right.";
        commands.push({ action: 'MOVE', target: [850, 150] });
      } else if (t.includes('bottom right')) {
        explanation = "Translating squad formation center to bottom right.";
        commands.push({ action: 'MOVE', target: [850, 450] });
      } else if (t.includes('bottom left')) {
        explanation = "Translating squad formation center to bottom left.";
        commands.push({ action: 'MOVE', target: [150, 450] });
      } else if (t.includes('top left')) {
        explanation = "Translating squad formation center to top left.";
        commands.push({ action: 'MOVE', target: [150, 150] });
      } else if (t.includes('center') || t.includes('middle')) {
        explanation = "Translating squad formation center to coordinate [500, 300].";
        commands.push({ action: 'MOVE', target: [500, 300] });
      } else {
        const coords = text.match(/\d+/g);
        if (coords && coords.length >= 2) {
          const tx = Math.min(canvas.width, Math.max(0, parseInt(coords[0])));
          const ty = Math.min(canvas.height, Math.max(0, parseInt(coords[1])));
          explanation = `Moving formation center to absolute coordinate [${tx}, ${ty}].`;
          commands.push({ action: 'MOVE', target: [tx, ty] });
        } else {
          explanation = "Could not parse intent. Moving to visual center in wedge formation.";
          commands.push({ action: 'REGROUP', type: 'wedge', target: [500, 300] });
        }
      }
    }

    executeTacticalPlan({
      explanation: `[MOCK ENGINE] ${explanation}`,
      commands: commands
    });
  }
});
