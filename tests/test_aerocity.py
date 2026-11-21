import pytest
import os
import json
import numpy as np

from ml.dataset.rasterizer import UrbanRasterizer
from ml.dataset.osm_loader import AstanaOSMLoader
from physics.classifier import WindMechanismClassifier
from physics.comfort import ComfortCriteria
from optimizer.ga_optimizer import LayoutOptimizer
from server.app import FlowPredictor, flow_prediction_pipeline, ONNX_MODEL_PATH

@pytest.fixture
def sample_geojson():
    with open("data/presets/astana_left_bank_towers.geojson", "r", encoding="utf-8") as f:
        return json.load(f)

def test_rasterizer(sample_geojson):
    rasterizer = UrbanRasterizer(grid_size=128, domain_size_m=200.0)
    h_map = rasterizer.geojson_to_height_map(sample_geojson)
    assert h_map.shape == (128, 128)
    assert h_map.max() >= 90.0

    sdf = rasterizer.compute_sdf(h_map)
    assert sdf.shape == (128, 128)
    assert sdf.min() < 0.0 # inside buildings
    assert sdf.max() > 0.0 # open air

    # Test canonical rotation
    h_rot, sdf_rot = rasterizer.rotate_to_canonical_flow(h_map, 225.0)
    assert h_rot.shape == (128, 128)

def test_onnx_model():
    assert os.path.exists(ONNX_MODEL_PATH), "ONNX model file must exist"
    predictor = FlowPredictor(ONNX_MODEL_PATH)
    assert predictor.session is not None, "ONNX session must load properly"

    dummy_h = np.zeros((128, 128), dtype=np.float32)
    dummy_sdf = np.ones((128, 128), dtype=np.float32)
    u, v = predictor.predict_canonical(dummy_h, dummy_sdf)
    assert u.shape == (128, 128)
    assert v.shape == (128, 128)

def test_physics_classifier(sample_geojson):
    rasterizer = UrbanRasterizer()
    h_map = rasterizer.geojson_to_height_map(sample_geojson)
    u, v = flow_prediction_pipeline(h_map, 225.0)
    mvr = rasterizer.calculate_mvr(u, v, 5.0)

    classifier = WindMechanismClassifier(mvr_threshold=1.5)
    hazards = classifier.classify_hazards(mvr, h_map, 225.0, sample_geojson)
    assert isinstance(hazards, list)
    for h in hazards:
        assert h["mechanism"] in ["downwash", "venturi", "corner_stream"]
        assert "recommendation" in h

def test_comfort_criteria(sample_geojson):
    rasterizer = UrbanRasterizer()
    h_map = rasterizer.geojson_to_height_map(sample_geojson)
    u, v = flow_prediction_pipeline(h_map, 225.0)
    mvr = rasterizer.calculate_mvr(u, v, 5.0)

    stats = ComfortCriteria.evaluate_lawson(mvr, h_map)
    assert "sitting_comfortable_pct" in stats
    assert "dangerous_pct" in stats
    total_pct = sum([stats[k] for k in ["sitting_comfortable_pct", "strolling_pct", "business_walking_pct", "uncomfortable_pct", "dangerous_pct"]])
    assert abs(total_pct - 100.0) < 1.0

def test_osm_loader():
    loader = AstanaOSMLoader()
    landmarks = loader.ASTANA_LANDMARKS
    assert "baiterek" in landmarks
    assert "abu_dhabi_plaza" in landmarks

    # Test loading landmark
    geo = loader.fetch_landmark("baiterek")
    assert geo["type"] == "FeatureCollection"
    assert len(geo["features"]) > 0

def test_optimizer(sample_geojson):
    with open("data/wind_rose/astana_wind_rose.json", "r", encoding="utf-8") as f:
        wind_rose = json.load(f)["sectors_16"]

    rasterizer = UrbanRasterizer()
    opt = LayoutOptimizer(
        wind_rose_sectors=wind_rose,
        rasterizer=rasterizer,
        predict_fn=flow_prediction_pipeline
    )
    result = opt.optimize(sample_geojson, n_iterations=3, population_size=4)
    assert "optimized_geojson" in result
    assert "hazard_reduction_pct" in result
