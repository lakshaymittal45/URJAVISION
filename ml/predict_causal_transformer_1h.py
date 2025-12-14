# =====================================================
# CAUSAL TRANSFORMER — 1 HOUR AHEAD PREDICTION (DELTA)
# =====================================================

import numpy as np
import pandas as pd
import torch
import torch.nn as nn
from torch.utils.data import Dataset, DataLoader
from sklearn.preprocessing import StandardScaler
import json

# -------------------------
# CONFIG
# -------------------------
SEQ_LEN = 168
BATCH_SIZE = 64
NUM_DATAPOINTS = 168  # Number of datapoints to return for visualization

TARGET_COL = "load_delta_1h"
ABS_LOAD_COL = "load_mw"

FEATURE_COLS = [
    "load_lag_24h",
    "load_lag_168h",
    "load_roll_24h_mean",
    "load_roll_168h_mean",
    "load_delta_1h",
    "hour_sin", "hour_cos",
    "dow_sin", "dow_cos",
    "month_sin", "month_cos",
    "dom_sin", "dom_cos",
    "year",
    "holiday_sch1", "holiday_sch2",
    "T2M", "T2MWET", "RH2M", "WS2M"
]

DATA_PATH  = "dataset_with_cyclic_encoding.xlsx"
MODEL_PATH = "causal_transformer_delta.pth"

DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")

# -------------------------
# DATASET
# -------------------------
class LoadDataset(Dataset):
    def __init__(self, X, y, abs_load, seq_len):
        self.X = X
        self.y = y
        self.abs_load = abs_load
        self.seq_len = seq_len

    def __len__(self):
        return len(self.X) - self.seq_len

    def __getitem__(self, idx):
        return (
            torch.tensor(self.X[idx:idx+self.seq_len], dtype=torch.float32),
            torch.tensor(self.y[idx+self.seq_len], dtype=torch.float32),
            torch.tensor(self.abs_load[idx+self.seq_len-1], dtype=torch.float32)
        )

# -------------------------
# MODEL
# -------------------------
class CausalTransformer(nn.Module):
    def __init__(self, num_features, d_model=64, nhead=4, num_layers=2):
        super().__init__()
        self.input_proj = nn.Linear(num_features, d_model)

        encoder_layer = nn.TransformerEncoderLayer(
            d_model=d_model,
            nhead=nhead,
            dim_feedforward=128,
            dropout=0.1,
            batch_first=True
        )
        self.encoder = nn.TransformerEncoder(encoder_layer, num_layers)

        self.head = nn.Sequential(
            nn.Linear(d_model, 32),
            nn.ReLU(),
            nn.Linear(32, 1)
        )

    def forward(self, x):
        x = self.input_proj(x)
        T = x.size(1)
        mask = torch.triu(
            torch.ones(T, T, device=x.device), diagonal=1
        ).bool()
        x = self.encoder(x, mask=mask)
        return self.head(x[:, -1, :])

# -------------------------
# LOAD DATA
# -------------------------
df = pd.read_excel(DATA_PATH)
df = df.dropna().reset_index(drop=True)

# -------------------------
# TIME SPLIT (SAME AS TRAIN)
# -------------------------
n = len(df)
train_end = int(0.70 * n)
val_end   = int(0.85 * n)

train_df = df.iloc[:train_end]
test_df  = df.iloc[val_end:]

# -------------------------
# SCALERS (FIT TRAIN ONLY)
# -------------------------
scaler_X = StandardScaler()
scaler_y = StandardScaler()

scaler_X.fit(train_df[FEATURE_COLS])
scaler_y.fit(train_df[[TARGET_COL]])

X_test = scaler_X.transform(test_df[FEATURE_COLS])
y_test = scaler_y.transform(test_df[[TARGET_COL]])

# -------------------------
# DATALOADER
# -------------------------
test_loader = DataLoader(
    LoadDataset(
        X_test,
        y_test,
        test_df[ABS_LOAD_COL].values,
        SEQ_LEN
    ),
    batch_size=BATCH_SIZE,
    shuffle=False
)

# -------------------------
# LOAD MODEL
# -------------------------
model = CausalTransformer(len(FEATURE_COLS)).to(DEVICE)
model.load_state_dict(torch.load(MODEL_PATH, map_location=DEVICE))
model.eval()

# -------------------------
# 1-HOUR TESTING
# -------------------------
preds_all = []
true_all  = []

with torch.no_grad():
    for Xb, yb, last_load in test_loader:
        Xb = Xb.to(DEVICE)

        # Predict scaled delta
        delta_scaled = model(Xb).cpu().numpy()

        # Inverse-scale delta
        delta = scaler_y.inverse_transform(delta_scaled)

        # Reconstruct absolute load
        last_load = last_load.numpy().reshape(-1, 1)
        pred_load = last_load + delta

        true_delta = scaler_y.inverse_transform(yb.numpy())
        true_load  = last_load + true_delta

        preds_all.append(pred_load)
        true_all.append(true_load)

preds_all = np.vstack(preds_all).flatten()
true_all  = np.vstack(true_all).flatten()

# -------------------------
# CALCULATE METRICS
# -------------------------
mae  = float(np.mean(np.abs(preds_all - true_all)))
mape = float(np.mean(np.abs((preds_all - true_all) / true_all)) * 100)
accuracy = 100 - mape

# -------------------------
# PREPARE TIMESERIES DATA
# -------------------------
n_points = min(NUM_DATAPOINTS, len(preds_all))
actual_list = [round(float(x), 3) for x in true_all[-n_points:]]
predicted_list = [round(float(x), 3) for x in preds_all[-n_points:]]
errors_list = [round(float(p - a), 3) for p, a in zip(predicted_list, actual_list)]

# -------------------------
# SINGLE PREDICTION (LATEST)
# -------------------------
X_all = scaler_X.transform(df[FEATURE_COLS])
abs_load = df[ABS_LOAD_COL].values

last_load = float(abs_load[-1])
Xp = torch.tensor(X_all[-SEQ_LEN:], dtype=torch.float32).unsqueeze(0).to(DEVICE)

with torch.no_grad():
    delta_scaled = model(Xp).cpu().numpy()
    delta = scaler_y.inverse_transform(delta_scaled)[0][0]
    pred_load = last_load + delta

# -------------------------
# JSON OUTPUT
# -------------------------
result = {
    "model": "Causal Transformer (1-Hour Ahead)",
    "architecture": "Causal Transformer",
    "horizon_hours": 1,
    "last_observed_load_mw": round(float(last_load), 3),
    "predicted_load_1h_mw": round(float(pred_load), 3),
    "predicted_delta_mw": round(float(delta), 3),
    
    # Metrics
    "metrics": {
        "mae_mw": round(mae, 3),
        "mape_percent": round(mape, 2),
        "accuracy_percent": round(accuracy, 2),
        "num_samples": len(preds_all)
    },
    
    # Time series data
    "timeseries": {
        "actual": actual_list,
        "predicted": predicted_list,
        "errors": errors_list
    }
}

print(json.dumps(result))
