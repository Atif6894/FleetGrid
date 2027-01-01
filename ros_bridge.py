"""Optional localhost telemetry publisher. Run in a sourced ROS 2 environment."""
import json
import math
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
FILES = {"index.html", "fleet.js", "warehouse.js", "render.js", "app.js"}
HOST = "127.0.0.1:8765"


def occupancy(values):
    if len(values) != 315:
        raise ValueError("Expected 21 by 15 cells")
    return [100 if v > 0 else 0 if v < 0 else -1 for v in values]


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        name = urlsplit(self.path).path[1:] or "index.html"
        if name not in FILES:
            return self.send_error(404)
        data = (ROOT / name).read_bytes()
        self.send_response(200)
        mime = "text/javascript" if name.endswith(".js") else "text/html"
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        if self.path != "/telemetry" or self.headers.get("Origin") != "http://" + HOST:
            return self.send_error(403)
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size < 65536:
                return self.send_error(413)
            data = json.loads(self.rfile.read(size))
            self.server.publish(data)
        except (ValueError, KeyError, TypeError, AssertionError, OverflowError):
            return self.send_error(400)
        self.send_response(204)
        self.end_headers()

    def log_message(self, *args):
        pass


def main():
    import rclpy
    from nav_msgs.msg import Odometry, OccupancyGrid
    from sensor_msgs.msg import LaserScan
    from geometry_msgs.msg import TransformStamped
    from tf2_ros import TransformBroadcaster

    rclpy.init()
    node = rclpy.create_node("fleetgrid")
    tf = TransformBroadcaster(node)
    grid = node.create_publisher(OccupancyGrid, "/fleetgrid/map", 2)
    pubs = {i: (node.create_publisher(Odometry, f"/r0{i}/odom", 5),
                node.create_publisher(LaserScan, f"/r0{i}/scan", 5)) for i in range(1, 5)}

    def publish(data):
        stamp = node.get_clock().now().to_msg()
        msg = OccupancyGrid()
        msg.header.stamp, msg.header.frame_id = stamp, "map"
        msg.info.width, msg.info.height, msg.info.resolution = 21, 15, 1.0
        msg.info.origin.position.x = msg.info.origin.position.y = -0.5
        msg.info.origin.orientation.w = 1.0
        msg.data = occupancy(data["map"])
        grid.publish(msg)
        for r in data["robots"]:
            odom_pub, scan_pub = pubs[r["id"]]
            odom = Odometry()
            odom.header = msg.header
            odom.child_frame_id = f'r0{r["id"]}/base_link'
            pose = odom.pose.pose
            pose.position.x, pose.position.y = float(r["px"]), float(r["py"])
            pose.orientation.z = math.sin(r["a"] / 2)
            pose.orientation.w = math.cos(r["a"] / 2)
            odom.twist.twist.linear.x = float(r["v"])
            odom_pub.publish(odom)
            transform = TransformStamped()
            transform.header, transform.child_frame_id = msg.header, odom.child_frame_id
            transform.transform.translation.x = pose.position.x
            transform.transform.translation.y = pose.position.y
            transform.transform.rotation = pose.orientation
            tf.sendTransform(transform)
            scan = LaserScan()
            scan.header.stamp, scan.header.frame_id = stamp, odom.child_frame_id
            scan.angle_increment = math.tau / 120
            scan.angle_max = 119 * scan.angle_increment
            scan.range_min, scan.range_max, scan.scan_time = 0.01, 8.0, 0.2
            scan.ranges = [float(v) if v < 8 else math.inf for v in r["scan"]]
            scan_pub.publish(scan)

    try:
        with HTTPServer(("127.0.0.1", 8765), Handler) as server:
            server.publish = publish
            server.timeout = 0.1
            print("Open http://" + HOST + "/?ros")
            while rclpy.ok():
                server.handle_request()
                rclpy.spin_once(node, timeout_sec=0)
    finally:
        node.destroy_node()
        if rclpy.ok():
            rclpy.shutdown()


if __name__ == "__main__":
    main()
