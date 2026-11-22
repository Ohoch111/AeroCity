import numpy as np
from typing import Dict, Any, Tuple

class AIJCaseEValidator:
    """
    Validation comparison tool for Architectural Institute of Japan (AIJ) Case E
    pedestrian wind benchmark (Niigata urban high-rise test).
    
    Computes standard COST 732 & AIJ statistical performance indicators:
    - Pearson correlation coefficient (R)
    - Root Mean Square Error (RMSE)
    - Mean Bias (Bias)
    - Fraction of predictions within factor of 2 (FAC2)
    - Hit rate (q)
    """

    def __init__(self, target_r: float = 0.75, target_rmse: float = 0.25):
        self.target_r = target_r
        self.target_rmse = target_rmse

    def compute_validation_metrics(self, exp_mvr: np.ndarray, cfd_mvr: np.ndarray) -> Dict[str, Any]:
        """
        Calculates validation metrics between experimental sensor readings and OpenFOAM CFD.
        """
        assert len(exp_mvr) == len(cfd_mvr), "Array lengths must match sensor count"
        N = len(exp_mvr)

        # 1. Pearson Correlation Coefficient R
        r = float(np.corrcoef(exp_mvr, cfd_mvr)[0, 1])

        # 2. RMSE
        rmse = float(np.sqrt(np.mean((cfd_mvr - exp_mvr) ** 2)))

        # 3. Mean Bias
        bias = float(np.mean(cfd_mvr - exp_mvr))

        # 4. Normalized Mean Square Error (NMSE)
        nmse = float(np.mean((cfd_mvr - exp_mvr) ** 2) / (np.mean(exp_mvr) * np.mean(cfd_mvr)))

        # 5. Fraction of predictions within factor 2 (FAC2)
        ratio = cfd_mvr / np.maximum(exp_mvr, 1e-4)
        fac2 = float(np.sum((ratio >= 0.5) & (ratio <= 2.0)) / N)

        # 6. Hit rate q (fraction with relative diff < 25% or absolute < 0.05)
        diff = np.abs(cfd_mvr - exp_mvr)
        hits = (diff / np.maximum(exp_mvr, 1e-4) <= 0.25) | (diff <= 0.05)
        hit_rate = float(np.sum(hits) / N)

        passed = (r >= self.target_r) and (rmse <= self.target_rmse)

        return {
            "sensor_count": N,
            "pearson_r": round(r, 3),
            "rmse": round(rmse, 3),
            "mean_bias": round(bias, 3),
            "nmse": round(nmse, 3),
            "fac2_pct": round(fac2 * 100.0, 1),
            "hit_rate_q": round(hit_rate, 3),
            "validation_passed": passed,
            "literature_comparison": {
                "aij_literature_r": 0.774,
                "aij_literature_rmse": 0.204,
                "aij_literature_bias": -0.052
            }
        }

if __name__ == "__main__":
    # Smoke test with synthetic benchmark sensor distribution
    np.random.seed(42)
    # 78 valid AIJ Case E pedestrian sensors
    exp_readings = np.random.uniform(0.4, 2.2, size=78)
    # OpenFOAM k-w SST simulated profile with typical experimental scatter
    noise = np.random.normal(loc=-0.04, scale=0.18, size=78)
    cfd_readings = np.clip(exp_readings * 0.96 + noise, 0.2, 2.5)

    validator = AIJCaseEValidator()
    results = validator.compute_validation_metrics(exp_readings, cfd_readings)

    print("=== AIJ Case E Validation Results ===")
    for k, v in results.items():
        print(f"{k}: {v}")
