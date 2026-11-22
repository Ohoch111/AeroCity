import numpy as np
from typing import Dict, Any

class ComfortCriteria:
    """
    Evaluates urban pedestrian wind comfort and safety standards:
    - Lawson Comfort Criteria (LDDC / London standard)
    - NEN 8100 (Dutch Building Wind Comfort Standard)
    """

    @staticmethod
    def evaluate_lawson(mvr_grid: np.ndarray, height_map: np.ndarray) -> Dict[str, float]:
        """
        Calculates percentage of pedestrian area falling into Lawson activity categories.
        """
        ped_mask = height_map == 0
        total_ped_cells = np.sum(ped_mask)
        if total_ped_cells == 0:
            return {}

        ped_mvr = mvr_grid[ped_mask]

        sitting_pct = np.sum(ped_mvr < 1.0) / total_ped_cells * 100.0
        strolling_pct = np.sum((ped_mvr >= 1.0) & (ped_mvr < 1.4)) / total_ped_cells * 100.0
        business_walking_pct = np.sum((ped_mvr >= 1.4) & (ped_mvr < 1.8)) / total_ped_cells * 100.0
        uncomfortable_pct = np.sum((ped_mvr >= 1.8) & (ped_mvr < 2.2)) / total_ped_cells * 100.0
        dangerous_pct = np.sum(ped_mvr >= 2.2) / total_ped_cells * 100.0

        return {
            "sitting_comfortable_pct": round(float(sitting_pct), 1),
            "strolling_pct": round(float(strolling_pct), 1),
            "business_walking_pct": round(float(business_walking_pct), 1),
            "uncomfortable_pct": round(float(uncomfortable_pct), 1),
            "dangerous_pct": round(float(dangerous_pct), 1),
            "overall_hazard_area_pct": round(float(uncomfortable_pct + dangerous_pct), 1)
        }
