# Omokai Tactical Drone Formation Simulator

This project implements a web-based, interactive 2D simulation of a multi-agent drone squad controlled autonomously via natural language processing. The user can issue high-level instructions (e.g. "Sweep this area in a wedge", "Split routes and search", "Regroup"), which are interpreted by an LLM (or a local rule-based fallback parser) into a sequence of structured JSON actions. A custom physics and formation controller then guides the squad dynamically.

## Features
- **Dual execution modes**: Automatically checks for Gemini API keys. Connects to `gemini-1.5-flash` or runs a robust local regex heuristic parser out-of-the-box.
- **Formation Control Layer**: Virtual Centroid structure calculation. Drones align to relative offsets (Wedge, Line, Column, Circle) rotated dynamically in the direction of squad travel.
- **Dynamic Physics Engine**: 2D Euler integration. Smooth Proportional-Derivative (PD) trajectory tracking with Artificial Potential Fields (APF) for automatic inter-agent collision avoidance.
- **Futuristic HUD Dashboard**: Telemetry grid reporting live positions, velocity vectors, battery levels, and actions alongside real-time command console logs.

---

## Installation & Setup

### Option 1: Running with Docker (Recommended for Portability)

Ensure Docker is installed on your Linux, macOS, or Windows environment.

1. **Build the Docker Image**:
   ```bash
   docker build -t drone-formation-sim .
   ```

2. **Run the Container**:
   - *Offline / Local Parser Mode*:
     ```bash
     docker run -it -p 3000:3000 drone-formation-sim
     ```
   - *Online / LLM Connected Mode (Pass your Gemini API Key)*:
     ```bash
     docker run -it -p 3000:3000 -e GEMINI_API_KEY="your_actual_gemini_api_key" drone-formation-sim
     ```

3. **Access the interface**:
   Open your browser and navigate to: [http://localhost:3000](http://localhost:3000)

---

### Option 2: Local Native Execution (Requires Node.js 18+)

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Environment Configuration**:
   Create a `.env` file in the root directory:
   ```bash
   cp .env.example .env
   ```
   Add your Gemini API Key to the `GEMINI_API_KEY` parameter. (If left blank, the app will run in local mock mode).

3. **Launch the Server**:
   ```bash
   npm start
   ```

4. **Access the interface**:
   Navigate to [http://localhost:3000](http://localhost:3000) in your web browser.

---

## Operating Instructions & Sample Commands

Once open, you will see the three drones (Alpha, Beta, Gamma) assemble in a wedge. 
You can control them using the **Command Transmitter** input text box:

### Sample Commands:
- **Formations**:
  - `Form a circle at the center of the radar`
  - `Line up in a column in the middle`
  - `Assemble in a horizontal line near the top`
- **Movement**:
  - `Go to the top left corner`
  - `Move the wedge to the bottom right`
- **Area Sweep (Lawnmower pathing)**:
  - `Sweep the screen in a line from top to bottom`
  - `Form a wedge and sweep the radar grid`
- **Split Paths**:
  - `Split routes and patrol independent sectors`
- **Regroup**:
  - `Regroup back into a V formation at the center`

*Note: You can also use the **Manual Task Overrides** buttons on the left panel to test pre-programmed actions immediately.*

---

## Technical Approach & Architecture

```
User Prompt (Text)
       │
       ▼
 ┌───────────┐         ┌───────────────────────────────┐
 │   Express │ ──────> │ Gemini LLM / Mock Engine      │
 │   Backend │ <────── │ (Translates text into JSON)   │
 └─────┬─────┘         └───────────────────────────────┘
       │
       ▼ (Command Array JSON)
 ┌───────────┐         ┌───────────────────────────────┐
 │  Command  │ ──────> │ Virtual Centroid (Position,   │
 │  Executor │         │ Heading & Lawnmower Pathing)  │
 └─────┬─────┘         └───────────────┬───────────────┘
       │                               │
       ▼ (Drone Offsets)               ▼ (Virtual Heading)
 ┌─────────────────────────────────────────────────────┐
 │               Formation Translation Layer           │
 └─────────────────────┬───────────────────────────────┘
                       │
                       ▼ (Rotated Target Coordinates)
 ┌─────────────────────────────────────────────────────┐
 │       Drones Physics Engine & PD Controller         │
 │     (PD force calculation + APF Collision Avoidance)│
 └─────────────────────────────────────────────────────┘
```

1. **Natural Language Parser**:
   The commander's prompt is sent to `/api/command` along with active coordinates. Gemini uses strict system instructions to map commands to JSON structures containing actions: `FORMATION`, `MOVE`, `SWEEP`, `SPLIT`, or `REGROUP`.
2. **Virtual Centroid Navigation**:
   Instead of moving individual drones directly, the squad targets a Virtual Centroid. This centroid has its own heading based on its velocity. Waypoints are generated for the centroid (e.g., lawnmower sweep patterns).
3. **Formation Translation Layer**:
   Calculates coordinates for each drone based on its position in the squad (Alpha=0, Beta=1, Gamma=2) by applying offsets relative to the centroid rotated by the centroid's active heading.
4. **Physics Steering Engine**:
   Updates the physical state of each drone using Euler integration. A Proportional-Derivative (PD) loop acts as virtual thrusters steering drones to their target offsets. Drones repel each other when within a safety boundary using Artificial Potential Fields (APF).

---

## Citations & Academic Sources

This project implements established multi-robot control algorithms:
1. **Leader-Follower / Virtual Structure Formation Control**: 
   - *Concepts*: R. Beard, J. Lawton, and M. Hadaegh. "A Coordination Multi-Agent Control Scheme". The Virtual Centroid structure is adapted from standard formation flight literature where agent offsets are defined relative to a moving frame.
2. **Artificial Potential Fields (APF) for Collision Avoidance**:
   - *Concepts*: Oussama Khatib. "Real-Time Obstacle Avoidance for Manipulators and Mobile Robots". Repulsive potential fields calculate steering forces to keep drones separated in real time.
3. **Google Generative AI SDK**:
   - *URL*: [https://github.com/google/generative-ai-js](https://github.com/google/generative-ai-js)
   - *License*: Apache-2.0. Used for text-to-JSON parsing interface in `server.js`.
