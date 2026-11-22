import numpy as np
from typing import Dict, Any, List
from scipy.ndimage import label, center_of_mass

class WindMechanismClassifier:
    """
    Deterministic rule-based classifier that categorizes local wind acceleration
    into three distinct aerodynamic mechanisms:
    1. Venturi / Confusor-like effect (channeling between converging buildings)
    2. Downwash (vortex shedding at base of tall isolated towers)
    3. Corner streams (separation bubble acceleration at windward building edges)
    """

    def __init__(self, mvr_threshold: float = 1.5, resolution_m: float = 1.56):
        self.mvr_threshold = mvr_threshold
        self.resolution_m = resolution_m

    def classify_hazards(
        self,
        mvr_grid: np.ndarray,
        height_map: np.ndarray,
        wind_angle_deg: float,
        geojson_buildings: Dict[str, Any]
    ) -> List[Dict[str, Any]]:
        """
        Detects connected components where MVR > threshold and classifies each zone.
        """
        hazard_mask = (mvr_grid > self.mvr_threshold) & (height_map == 0) # only open pedestrian zones
        labeled_array, num_features = label(hazard_mask)
        
        hazards = []
        if num_features == 0:
            return hazards

        centroids = center_of_mass(hazard_mask, labeled_array, range(1, num_features + 1))
        building_features = geojson_buildings.get("features", [])
        
        # Calculate mean building height
        heights = [f.get("properties", {}).get("height", 20.0) for f in building_features]
        avg_height = np.mean(heights) if heights else 30.0

        for idx in range(1, num_features + 1):
            zone_mask = (labeled_array == idx)
            area_m2 = float(np.sum(zone_mask) * (self.resolution_m ** 2))
            
            # Filter tiny numerical noise (< 10 m²)
            if area_m2 < 10.0:
                continue

            mvr_max = float(np.max(mvr_grid[zone_mask]))
            cy, cx = centroids[idx - 1]
            world_x = cx * self.resolution_m
            world_y = cy * self.resolution_m

            # Classify mechanism
            mechanism, reason, recommendation = self._determine_mechanism(
                world_x, world_y, zone_mask, height_map, building_features, avg_height, wind_angle_deg
            )

            hazards.append({
                "zone_id": idx,
                "center_m": [round(world_x, 1), round(world_y, 1)],
                "area_m2": round(area_m2, 1),
                "mvr_max": round(mvr_max, 2),
                "mechanism": mechanism,
                "description": reason,
                "recommendation": recommendation
            })

        return hazards

    def _determine_mechanism(
        self,
        cx: float, cy: float,
        zone_mask: np.ndarray,
        height_map: np.ndarray,
        buildings: List[Dict[str, Any]],
        avg_height: float,
        wind_angle_deg: float
    ) -> (str, str, str):
        """
        Applies geometric heuristics and building proximity rules.
        """
        # Find nearest building
        nearest_bldg = None
        min_dist = float("inf")
        
        for b in buildings:
            poly_coords = b.get("geometry", {}).get("coordinates", [[]])[0]
            if not poly_coords:
                continue
            # Approximate building center
            bx = np.mean([pt[0] for pt in poly_coords])
            by = np.mean([pt[1] for pt in poly_coords])
            dist = np.sqrt((cx - bx)**2 + (cy - by)**2)
            if dist < min_dist:
                min_dist = dist
                nearest_bldg = b

        bldg_height = nearest_bldg.get("properties", {}).get("height", 25.0) if nearest_bldg else 25.0

        # Heuristic 1: Downwash from significantly taller tower
        if bldg_height >= 1.6 * avg_height and min_dist < bldg_height * 0.8:
            return (
                "downwash",
                f"Нисходящий вихрь у подножия высотной башни (H={bldg_height}м против среднего {avg_height:.1f}м).",
                "Рекомендуется устройство массивного стилобата (подиума) 2-3 этажа или козырьков по периметру фасада."
            )

        # Heuristic 2: Venturi / Confusor between parallel buildings
        # If distance to multiple buildings is small (narrow corridor)
        close_bldgs = []
        for b in buildings:
            poly_coords = b.get("geometry", {}).get("coordinates", [[]])[0]
            if not poly_coords:
                continue
            bx = np.mean([pt[0] for pt in poly_coords])
            by = np.mean([pt[1] for pt in poly_coords])
            if np.sqrt((cx - bx)**2 + (cy - by)**2) < 45.0:
                close_bldgs.append(b)

        if len(close_bldgs) >= 2:
            return (
                "venturi",
                "Конфузорный сквозняк: разгон потока в сужающемся межбашенном проезде.",
                "Рекомендуется расхождение створа проезда (угол >15°), установка пергол или ступенчатая посадка деревьев."
            )

        # Default / Heuristic 3: Corner Stream
        return (
            "corner_stream",
            "Угловой срыв потока на наветренном ребре корпуса здания.",
            "Рекомендуется скругление наветренных углов здания (радиус R > 3м) или установка ветроотбойных экранов."
        )
