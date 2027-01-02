# FleetGrid

Four mobile robots move boxes between pickup and delivery stations in a simulated warehouse. Block an aisle or disconnect one robot and watch how the fleet responds.

**Run it offline** — Choose **Code → Download ZIP**, extract the folder and open **index.html** in Chrome or Edge with WebGL 2 enabled. Keep the JavaScript files beside it. No hardware, packages or server are needed for the browser demo.

![Four mobile robots navigating six banks of storage racks](warehouse.png)

## Try a one-minute fault test

1. Select **R01** and click **Follow R01**. Switch on **LiDAR** to see where the sensor rays stop.
2. While the robot is moving, click **Block route**. An orange obstacle appears in a free cell ahead. Watch the route change. Use **Clear obstacles** if you close an aisle completely.
3. Click **Cut link**. After five missed heartbeats (250 ms of simulation time), the robot stops and keeps its reserved space. The other robots can continue.
4. Click **Restore link**. The robot stays on hold until you click **Release hold**. This prevents a brief reconnection from restarting motion.
5. Try **Emergency stop** to halt the whole fleet. **Release stop** clears the fleet stop. Any individual link holds still apply.

## Explore the warehouse

![Close-up of the mobile robot, gripper and loading aisle](detail.png)

Select a robot in the fleet list or click its label on the floor. **Follow** zooms to 460% and temporarily hides racks in the way. Their footprints stay on the floor and the planner still avoids them. The speed chart shows the last 30 simulated seconds.

Drag to orbit, Shift-drag the overview to pan, and scroll to zoom up to 800%. Use the expand button beside the zoom controls for full screen and press Esc to return. **Fit view** restores the wide view. Click **Event log** to inspect recent events.

**Export CSV** saves up to ten simulated minutes of readings at two samples per second per robot. **Reset** starts a fresh run and clears the log.

## What the robots see

| LiDAR on the selected robot | Shared occupancy map |
| --- | --- |
| ![Sensor rays between racks](scan.png) | ![Estimated robot positions with observed and unknown cells](mapping.png) |

Each robot takes 120 distance readings around a full circle every 200 ms. The maximum range is 8 m. White cells are free, dark cells are occupied and gray cells are unknown. **Mapped** measures how many cells have evidence, not the accuracy of that evidence.

## How it works

| Part | Implementation |
| --- | --- |
| Navigation | A* searches a 21 × 15 grid of one-metre cells. Each robot reserves its current and next cell. If no path is available, it waits and tries again. |
| Motion | A 50 ms simulation step limits acceleration, braking and turning speed. Each robot has a fixed pickup station, delivery station and charging dock. |
| Mapping | A simple grid SLAM exercise combines biased wheel travel with scan matching. The robots start at known poses and use exact heading. Range hits correct the estimated position and update the shared grid. |
| Charging | A robot below 28% after delivery heads to its dock. It resumes collection at 99%. Consumption depends on distance. |
| Loading | Inverse kinematics sets the elbow position of a two-link lift. The box changes hands halfway through the loading cycle. |

The route planner uses the known warehouse layout and injected obstacles. The estimated map is displayed separately so you can compare it with the scene. This is a kinematic simulation with simplified sensing. It does not model contact forces, wheel slip, radio traffic or a safety-rated stop. Cell reservations do not guarantee recovery from every possible deadlock.

## Reproduce the benchmark

Run `node --test test.js` with Node.js 20 or later. No npm install is needed.

| Default run | Result |
| --- | ---: |
| Simulated time | 200 s |
| Control steps | 4,000 |
| Completed deliveries | 24 |
| Overlapping cell reservations | 0 |
| Largest estimated position error | 0.049 m |

The benchmark starts with two robots already carrying loads. It checks the simulation without drawing frames. The error is measured against simulated positions under the built-in odometry bias. It is not a prediction of real sensor accuracy. The other tests cover route length, LiDAR intersections, lift geometry, obstacle avoidance, heartbeat loss and emergency stops.

## Optional ROS 2 telemetry

In a sourced ROS 2 environment with Python, rclpy, geometry_msgs, nav_msgs, sensor_msgs and tf2_ros, run `python3 ros_bridge.py`. Open [the local dashboard](http://127.0.0.1:8765/?ros) in one browser tab. In another sourced terminal, try `ros2 topic echo /r01/scan --once`.

The bridge publishes the occupancy grid on `/fleetgrid/map`, along with estimated odometry, scans and transforms for R01 through R04. Set the RViz fixed frame to `map`. A disconnected robot stops publishing. Messages use host timestamps and frames may be skipped under load. Navigation runs in JavaScript. The bridge is one-way and has not been validated on a live ROS 2 installation.

## Graphics and source

- **fleet.js** contains the planner, movement, watchdog, scan matching and battery logic.
- **warehouse.js** builds the scene with procedural geometry. It also drives the lift and the particle simulation for loading, charging and faults.
- **render.js** uses WebGL 2 GPU instancing, GGX PBR materials, planar reflections and per-object motion blur from a velocity buffer. Subsurface scattering on light diffusers and volumetric lighting use lightweight approximations. A fitted ACES color grading curve finishes the frame.
- **index.html** and **app.js** provide the controls, camera, live telemetry, map and CSV export.

**Ray tracing** casts two shadow rays per floor pixel against simplified boxes for racks, robots and up to four obstacles. This is a hybrid WebGL renderer. The floor reflection uses a separate mirrored pass. Full-scene path tracing and dedicated ray-tracing hardware are not required.

If rendering slows down, switch off **Ray tracing** or **Reflections** or use **SLAM map**. The simulation clock can run slower than wall time on a busy laptop.
