import numpy as np
from typing import Dict, Any, List, Tuple
from scipy.ndimage import distance_transform_edt, rotate

class UrbanRasterizer:
    """
    Transforms vector building footprints into raster channels for ML surrogate inference
    and applies canonical flow rotation.
    """
    def __init__(self, grid_size: int = 128, domain_size_m: float = 200.0):
        self.grid_size = grid_size
        self.domain_size_m = domain_size_m
        self.resolution_m = domain_size_m / grid_size

    def geojson_to_height_map(self, geojson_data: Dict[str, Any]) -> np.ndarray:
        """
        Converts GeoJSON polygon features into a 2D float32 height raster (grid_size, grid_size).
        """
        height_map = np.zeros((self.grid_size, self.grid_size), dtype=np.float32)
        features = geojson_data.get("features", [])

        # Coordinate scale factor (assuming features are within domain_size_m bounds)
        for feat in features:
            props = feat.get("properties", {})
            h = float(props.get("height", props.get("levels", 1) * 3.2))
            geom = feat.get("geometry", {})
            if geom.get("type") == "Polygon":
                coords = geom.get("coordinates", [[]])[0]
                if not coords:
                    continue
                # Simple polygon scanline rasterization on grid
                poly_pts = [(int(x / self.resolution_m), int(y / self.resolution_m)) for x, y in coords]
                self._fill_polygon(height_map, poly_pts, h)

        return height_map

    def _fill_polygon(self, grid: np.ndarray, poly: List[Tuple[int, int]], val: float):
        """Standard scanline rasterization for convex/simple concave polygons"""
        from shapely.geometry import Polygon, Point
        try:
            poly_geom = Polygon(poly)
            minx, miny, maxx, maxy = poly_geom.bounds
            minx, miny = max(0, int(minx)), max(0, int(miny))
            maxx, maxy = min(self.grid_size - 1, int(maxx)), min(self.grid_size - 1, int(maxy))

            for y in range(miny, maxy + 1):
                for x in range(minx, maxx + 1):
                    if poly_geom.contains(Point(x, y)):
                        grid[y, x] = max(grid[y, x], val)
        except Exception:
            pass

    def compute_sdf(self, height_map: np.ndarray) -> np.ndarray:
        """
        Computes normalized Signed Distance Field (SDF) from building walls.
        Negative inside buildings, positive in open air.
        """
        building_mask = height_map > 0
        dist_out = distance_transform_edt(~building_mask) * self.resolution_m
        dist_in = distance_transform_edt(building_mask) * self.resolution_m
        sdf = dist_out - dist_in
        # Normalize to domain size
        return (sdf / self.domain_size_m).astype(np.float32)

    def rotate_to_canonical_flow(self, height_map: np.ndarray, wind_angle_deg: float) -> Tuple[np.ndarray, np.ndarray]:
        """
        Rotates domain so wind travels strictly along the +X axis (left to right).
        wind_angle_deg: Meteorological angle (0 = North, 90 = East, 180 = South, 270 = West).
        """
        # Wind blowing from angle theta towards theta + 180
        # Canonical flow is along +X (towards East, 90 deg)
        rot_angle = -(wind_angle_deg - 270.0)
        rotated_h = rotate(height_map, rot_angle, reshape=False, order=1, mode='constant', cval=0.0)
        rotated_sdf = self.compute_sdf(rotated_h)
        return rotated_h.astype(np.float32), rotated_sdf.astype(np.float32)

    def rotate_flow_to_world(self, u_canon: np.ndarray, v_canon: np.ndarray, wind_angle_deg: float) -> Tuple[np.ndarray, np.ndarray]:
        """
        Transforms predicted velocity components (u, v) from canonical frame back to world frame.
        """
        rot_angle = -(wind_angle_deg - 270.0)
        rad = np.radians(rot_angle)
        cos_a = np.cos(rad)
        sin_a = np.sin(rad)

        # 1. Rotate spatial grid back
        u_unrot = rotate(u_canon, -rot_angle, reshape=False, order=1, mode='constant', cval=0.0)
        v_unrot = rotate(v_canon, -rot_angle, reshape=False, order=1, mode='constant', cval=0.0)

        # 2. Rotate vector components back
        u_world = u_unrot * cos_a - v_unrot * sin_a
        v_world = u_unrot * sin_a + v_unrot * cos_a

        return u_world.astype(np.float32), v_world.astype(np.float32)

    def calculate_mvr(self, u: np.ndarray, v: np.ndarray, u_ref: float = 5.0) -> np.ndarray:
        """
        Mean Velocity Ratio (MVR): ||U|| / U_ref
        """
        speed = np.sqrt(u**2 + v**2)
        return (speed / u_ref).astype(np.float32)
