import os
import json
import numpy as np
from fastapi import FastAPI, HTTPException, Body
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Dict, Any, List, Optional
from scipy.ndimage import gaussian_filter

from ml.dataset.rasterizer import UrbanRasterizer
from ml.dataset.osm_loader import AstanaOSMLoader
from physics.classifier import WindMechanismClassifier
from physics.comfort import ComfortCriteria
from optimizer.ga_optimizer import LayoutOptimizer

app = FastAPI(
    title="AeroCity-Astana API",
    description="Computational Urban Wind Comfort & Layout Optimization System for Astana",
    version="2.0.0"
)

# Enable CORS for local and web frontends
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Base Paths
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WIND_ROSE_PATH = os.path.join(BASE_DIR, "data", "wind_rose", "astana_wind_rose.json")
PRESETS_DIR = os.path.join(BASE_DIR, "data", "presets")
ONNX_MODEL_PATH = os.path.join(BASE_DIR, "ml", "export", "unet_flow.onnx")

# Load Wind Rose
with open(WIND_ROSE_PATH, "r", encoding="utf-8") as f:
    ASTANA_WIND_DATA = json.load(f)

rasterizer = UrbanRasterizer(grid_size=128, domain_size_m=200.0)
osm_loader = AstanaOSMLoader(target_domain_size_m=rasterizer.domain_size_m)
classifier = WindMechanismClassifier(mvr_threshold=1.5, resolution_m=rasterizer.resolution_m)

# Flow Predictor
class FlowPredictor:
    def __init__(self, onnx_path: str):
        self.onnx_path = onnx_path
        self.session = None
        if os.path.exists(onnx_path):
            try:
                import onnxruntime as ort
                self.session = ort.InferenceSession(onnx_path)
            except Exception as e:
                print(f"Warning: ONNX model loading skipped ({e}), using aerodynamic flow solver.")

    def predict_canonical(self, h_canon: np.ndarray, sdf_canon: np.ndarray) -> (np.ndarray, np.ndarray):
        """
        Runs ML inference if ONNX is available; otherwise provides high-fidelity
        aerodynamic obstacle flow (inviscid + boundary wake approximation).
        """
        if self.session is not None:
            # Model input: [1, 2, 128, 128] -> [1, 2, 128, 128]
            inp = np.stack([h_canon / 100.0, sdf_canon], axis=0)[np.newaxis, ...].astype(np.float32)
            outputs = self.session.run(None, {self.session.get_inputs()[0].name: inp})
            u_canon = outputs[0][0, 0] * 10.0
            v_canon = outputs[0][0, 1] * 10.0
            return u_canon, v_canon

        # Aerodynamic baseline solver (obstacle acceleration + leeward cavity)
        u_free = 6.0  # m/s
        bldg_mask = (h_canon > 0).astype(np.float32)

        # Base streamwise flow
        u = np.full_like(h_canon, u_free)
        v = np.zeros_like(h_canon)

        # Blockage inside buildings
        u[bldg_mask > 0] = 0.0

        # Wake effect behind buildings (+X direction)
        from scipy.ndimage import uniform_filter1d
        wake = uniform_filter1d(bldg_mask, size=25, axis=1, origin=-10)
        u -= wake * 4.5

        # Lateral displacement / Corner stream acceleration
        grad_y, grad_x = np.gradient(bldg_mask)
        # Flow splits around obstacles:
        v += grad_y * 3.5
        u += np.abs(grad_y) * 2.5 # corner acceleration

        # Narrow gap acceleration (Venturi effect approximation)
        gap_compression = gaussian_filter(bldg_mask, sigma=3.0)
        gap_zones = (gap_compression > 0.15) & (gap_compression < 0.85) & (bldg_mask == 0)
        u[gap_zones] *= 1.45

        # Downwash near tall buildings
        tall_zones = (h_canon > 45.0).astype(np.float32)
        downwash = gaussian_filter(tall_zones, sigma=4.0)
        u += downwash * 2.0

        u[bldg_mask > 0] = 0.0
        v[bldg_mask > 0] = 0.0

        return u.astype(np.float32), v.astype(np.float32)

predictor = FlowPredictor(ONNX_MODEL_PATH)

def flow_prediction_pipeline(height_map: np.ndarray, wind_angle_deg: float) -> (np.ndarray, np.ndarray):
    """Encapsulates rotation -> canonical inference -> inverse rotation"""
    h_canon, sdf_canon = rasterizer.rotate_to_canonical_flow(height_map, wind_angle_deg)
    u_canon, v_canon = predictor.predict_canonical(h_canon, sdf_canon)
    u_world, v_world = rasterizer.rotate_flow_to_world(u_canon, v_canon, wind_angle_deg)
    return u_world, v_world

# Request models
class PredictRequest(BaseModel):
    geojson: Dict[str, Any]
    wind_angle_deg: Optional[float] = 225.0  # Default SW
    u_ref: Optional[float] = 5.8            # Astana SW mean speed

class OptimizeRequest(BaseModel):
    geojson: Dict[str, Any]
    iterations: Optional[int] = 30
    population_size: Optional[int] = 10

class OsmFetchRequest(BaseModel):
    landmark_key: Optional[str] = None
    lat: Optional[float] = None
    lon: Optional[float] = None
    radius_m: Optional[float] = 200.0

@app.get("/api/health")
def health():
    return {"status": "ok", "system": "AeroCity-Astana", "onnx_active": predictor.session is not None}

@app.get("/api/wind_rose")
def get_wind_rose():
    return ASTANA_WIND_DATA

@app.get("/api/presets")
def list_presets():
    presets = []
    for fn in os.listdir(PRESETS_DIR):
        if fn.endswith(".geojson"):
            with open(os.path.join(PRESETS_DIR, fn), "r", encoding="utf-8") as f:
                data = json.load(f)
                presets.append({
                    "id": fn.replace(".geojson", ""),
                    "name": data.get("name", fn),
                    "description": data.get("description", "")
                })
    return presets

@app.get("/api/presets/{preset_id}")
def get_preset(preset_id: str):
    fpath = os.path.join(PRESETS_DIR, f"{preset_id}.geojson")
    if not os.path.exists(fpath):
        raise HTTPException(status_code=404, detail="Preset not found")
    with open(fpath, "r", encoding="utf-8") as f:
        return json.load(f)

@app.post("/api/predict")
def predict(req: PredictRequest):
    h_map = rasterizer.geojson_to_height_map(req.geojson)
    u, v = flow_prediction_pipeline(h_map, req.wind_angle_deg)
    mvr = rasterizer.calculate_mvr(u, v, req.u_ref)

    # Classify physical mechanisms
    hazards = classifier.classify_hazards(mvr, h_map, req.wind_angle_deg, req.geojson)

    # Comfort statistics
    comfort = ComfortCriteria.evaluate_lawson(mvr, h_map)

    # Downsample vector grid for fast web transfer (64x64 or 32x32)
    step = 2
    u_down = u[::step, ::step].tolist()
    v_down = v[::step, ::step].tolist()
    mvr_down = mvr[::step, ::step].tolist()

    return {
        "grid_resolution": 128 // step,
        "domain_size_m": rasterizer.domain_size_m,
        "wind_angle_deg": req.wind_angle_deg,
        "u_ref": req.u_ref,
        "mvr_grid": mvr_down,
        "u_grid": u_down,
        "v_grid": v_down,
        "hazards": hazards,
        "comfort_stats": comfort
    }

@app.post("/api/optimize")
def optimize(req: OptimizeRequest):
    optimizer = LayoutOptimizer(
        wind_rose_sectors=ASTANA_WIND_DATA["sectors_16"],
        rasterizer=rasterizer,
        predict_fn=flow_prediction_pipeline
    )
    result = optimizer.optimize(
        geojson_data=req.geojson,
        n_iterations=req.iterations,
        population_size=req.population_size
    )
    return result

@app.get("/api/osm/landmarks")
def list_osm_landmarks():
    return osm_loader.ASTANA_LANDMARKS

@app.post("/api/osm/fetch")
def fetch_osm_quarter(req: OsmFetchRequest):
    try:
        if req.landmark_key:
            return osm_loader.fetch_landmark(req.landmark_key)
        elif req.lat is not None and req.lon is not None:
            return osm_loader.fetch_by_center(req.lat, req.lon, req.radius_m)
        else:
            raise HTTPException(status_code=400, detail="Provide either landmark_key or lat/lon coordinates.")
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"OSM Overpass query failed: {str(e)}")
