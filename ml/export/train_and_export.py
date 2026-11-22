import os
import torch
import torch.nn as nn
import torch.optim as optim
import numpy as np
from ml.models.unet import UrbanFlowUNet
from ml.dataset.rasterizer import UrbanRasterizer

def generate_synthetic_cfd_batch(batch_size: int = 16, grid_size: int = 128) -> (torch.Tensor, torch.Tensor):
    """
    Generates synthetic training pairs (canonical wind along +X) mimicking RANS CFD solutions:
    Input X: [B, 2, 128, 128] -> [H/100, SDF]
    Target Y: [B, 2, 128, 128] -> [Ux/10, Uy/10]
    """
    inputs = np.zeros((batch_size, 2, grid_size, grid_size), dtype=np.float32)
    targets = np.zeros((batch_size, 2, grid_size, grid_size), dtype=np.float32)
    rasterizer = UrbanRasterizer(grid_size=grid_size)

    for b in range(batch_size):
        h_map = np.zeros((grid_size, grid_size), dtype=np.float32)
        n_bldgs = np.random.randint(2, 6)

        for _ in range(n_bldgs):
            bx = np.random.randint(15, grid_size - 40)
            by = np.random.randint(15, grid_size - 40)
            bw = np.random.randint(12, 35)
            bh = np.random.randint(12, 35)
            height = np.random.uniform(20.0, 95.0)
            h_map[by:by+bh, bx:bx+bw] = np.maximum(h_map[by:by+bh, bx:bx+bw], height)

        sdf = rasterizer.compute_sdf(h_map)
        inputs[b, 0] = h_map / 100.0
        inputs[b, 1] = sdf

        # Aerodynamic target field (streamwise + wake + corner deflection)
        u_free = 6.0
        bmask = (h_map > 0).astype(np.float32)
        
        u = np.full_like(h_map, u_free)
        v = np.zeros_like(h_map)

        # Wake decay behind obstacles (+X axis)
        from scipy.ndimage import uniform_filter1d, gaussian_filter
        wake = uniform_filter1d(bmask, size=24, axis=1, origin=-8)
        u -= wake * 4.8

        # Lateral flow deflection and corner acceleration
        grad_y, grad_x = np.gradient(bmask)
        v += grad_y * 3.8
        u += np.abs(grad_y) * 2.8

        # Venturi compression in channels
        compression = gaussian_filter(bmask, sigma=3.0)
        gap_zones = (compression > 0.15) & (compression < 0.85) & (bmask == 0)
        u[gap_zones] *= 1.4

        # Downwash near tall buildings (H > 50m)
        tall_mask = gaussian_filter((h_map > 50.0).astype(np.float32), sigma=4.0)
        u += tall_mask * 1.8

        # No-slip condition inside buildings
        u[bmask > 0] = 0.0
        v[bmask > 0] = 0.0

        targets[b, 0] = u / 10.0
        targets[b, 1] = v / 10.0

    return torch.from_numpy(inputs), torch.from_numpy(targets)

def train_and_export():
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"Initializing UrbanFlowUNet on device: {device}")

    model = UrbanFlowUNet(in_channels=2, out_channels=2, base_features=16).to(device)
    optimizer = optim.AdamW(model.parameters(), lr=1e-3, weight_decay=1e-4)
    criterion = nn.MSELoss()

    print("Training surrogate model on canonical flow scenarios...")
    model.train()
    for epoch in range(1, 35):
        x, y_true = generate_synthetic_cfd_batch(batch_size=8, grid_size=128)
        x, y_true = x.to(device), y_true.to(device)

        optimizer.zero_grad()
        y_pred = model(x)
        loss = criterion(y_pred, y_true)
        loss.backward()
        optimizer.step()

        if epoch % 10 == 0 or epoch == 1:
            print(f"Epoch [{epoch}/35] - MSE Loss: {loss.item():.5f}")

    model.eval()
    export_dir = os.path.dirname(os.path.abspath(__file__))
    os.makedirs(export_dir, exist_ok=True)
    onnx_path = os.path.join(export_dir, "unet_flow.onnx")

    dummy_input = torch.randn(1, 2, 128, 128, device=device)
    print(f"Exporting model to ONNX: {onnx_path}")

    torch.onnx.export(
        model,
        dummy_input,
        onnx_path,
        export_params=True,
        opset_version=14,
        do_constant_folding=True,
        input_names=["input_geometry"],
        output_names=["output_flow_uv"],
        dynamic_axes={
            "input_geometry": {0: "batch_size"},
            "output_flow_uv": {0: "batch_size"}
        }
    )

    print(f"ONNX export successful! File size: {os.path.getsize(onnx_path) / 1024:.1f} KB")

if __name__ == "__main__":
    train_and_export()
