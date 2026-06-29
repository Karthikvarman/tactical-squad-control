# Technical Write-Up: Multi-Agent Drone Formation Control

## A. Approach and Architecture
Our system bridges the gap between high-level natural language intent and low-level physical agent controls through a structured, multi-tier pipeline:

```
[User Text Command] 
       │
       ▼ (Express API Endpoint)
[Gemini LLM Parser (gemini-1.5-flash) / Local Fallback Heuristics]
       │
       ▼ (Structured Plan JSON)
[Command Executor (Sequential Queue Manager)]
       │
       ▼ (Centroid Path Planner & Waypoints Generator)
[Virtual Centroid (Calculates global position, velocity, and orientation)]
       │
       ▼ (Rotated Target Coordinates)
[Formation Offset Translators (Wedge, Line, Column, Circle)]
       │
       ▼ (Individual Target Locations)
[Proportional-Derivative (PD) Steer Controllers] + [Artificial Potential Fields (APF)]
       │
       ▼ (Forces applied)
[2D Physics Engine (Euler Integration)] ──> Canvas Rendering
```

1. **LLM Translation Layer**: The frontend sends the natural language prompt and current drone coordinates to the Node.js Express backend. The server queries Gemini using strict system instructions to output a command queue in JSON.
2. **Virtual Centroid Navigation**: To coordinate squad behavior, we utilize a *Virtual Structure* approach. Drones track waypoints calculated relative to an imaginary squad leader (the Virtual Centroid) moving along waypoints.
3. **Dynamic Rotational Offsets**: When the squad center moves, the centroid's heading is computed from its velocity vector. The target positions of the drones are dynamically rotated using standard rotational matrices relative to this heading. This creates realistic banked turns where the formation rotates to face the direction of flight.
4. **Physical Steering (PD & APF)**: Individual drones translate target points into virtual thruster forces using a Proportional-Derivative (PD) loop. To ensure absolute safety, we overlay an Artificial Potential Field (APF) layer, creating repulsive fields between drones to prevent inter-agent collisions in real time.

---

## B. Challenges Solved
1. **Dynamic Formation Rotation**: Maintaining offsets in static global coordinates looks unnatural during movement. We solved this by rotating the relative local formation vectors using the Virtual Centroid's velocity angle before translating them to global coordinates.
2. **Inter-agent Collision Avoidance**: During rapid transitions (e.g., going from a wide circle to a tight column), paths can cross. We integrated an Artificial Potential Field (APF) algorithm. When drones enter a safety boundary (70px), a repulsive force vector is added to the PD steering force, steering them away from each other without losing tracking stability.
3. **Portability and Fallback Reliability**: If an API key is not configured, API endpoints fail. We implemented an automatic detection protocol on startup: if the backend Gemini key is missing, the frontend switches to a robust local regex-based heuristic parser. This guarantees the dashboard works immediately in any environment without external keys.

---

## C. Scaling to Harder, Real-World Problems
To deploy this architecture on real hardware (e.g., PX4-based drones running ROS2) in 3D environments:
1. **State Estimation & Noise**: Real-world drones do not have perfect state information. We would replace Euler physics with Kalman Filters (EKF) to fuse IMU, GPS, and optical flow data.
2. **ROS2/DDS Communication Layer**: The JSON executor would translate instructions into ROS2 topics (e.g., `/mavros/setpoint_position/local` or path messages), feeding waypoints directly to the flight controllers.
3. **Dynamic Obstacle Avoidance (3D)**: Replace 2D potential fields with 3D Voxel Maps (using OctoMap) and implement trajectory generators like Minimum Snap Trajectory Planning or Model Predictive Control (MPC) to safely navigate complex, unstructured environments.
4. **Decentralized Coordination**: In large squads (e.g., 20+ drones), a central controller is a single point of failure. We would migrate to a decentralized consensus protocol (e.g., consensus-based bundle algorithm) where drones negotiate coordinates peer-to-peer.

---

## D. Cited Sources
- **Virtual Structure Formation Control**: 
  - *Reference*: Beard, R., Lawton, J., & Hadaegh, M. (2001). "A Coordination Multi-Agent Control Scheme". Underpins the concept of defining coordinates relative to a virtual moving center.
- **Artificial Potential Fields (APF)**:
  - *Reference*: Khatib, O. (1986). "Real-Time Obstacle Avoidance for Manipulators and Mobile Robots". Serves as the basis for calculating inter-agent repulsive forces.
- **Google Generative AI SDK**:
  - *Repository*: [https://github.com/google/generative-ai-js](https://github.com/google/generative-ai-js)
  - *License*: Apache-2.0
  - *Usage*: Used to establish the backend LLM text-to-JSON translator.
