# =====================================================
# STRONG LSTM — DIRECT 24H PREDICTION (BACKEND SAFE)
# =====================================================

import numpy as np
import pandas as pd
import torch
import torch.nn as nn
import json

# -------------------------
# CONFIG
# -------------------------
SEQ_LEN   = 168
HORIZON   = 24

TARGET_COL   = "load_delta_1h"
ABS_LOAD_COL = "load_mw"

FEATURE_COLS = [
    "load_lag_24h",
    "load_lag_168h",
    "load_roll_24h_mean",
    "load_roll_168h_mean",

    "hour_sin","hour_cos",
    "dow_sin","dow_cos",
    "month_sin","month_cos",
    "dom_sin","dom_cos",

    "holiday_sch1","holiday_sch2",
    "T2M","T2MWET","RH2M","WS2M"
]

DATA_PATH  = "dataset_with_cyclic_encoding.xlsx"
MODEL_PATH = "strong_lstm_24h_direct.pth"

DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")

# -------------------------
# LOAD DATA
# -------------------------
df = pd.read_excel(DATA_PATH)
df = df.dropna().reset_index(drop=True)

# -------------------------
# LOAD CHECKPOINT
# -------------------------
checkpoint = torch.load(
    MODEL_PATH,
    map_location=DEVICE,
    weights_only=False   # REQUIRED for PyTorch 2.6+
)

scaler_X = checkpoint["scaler_X"]
scaler_y = checkpoint["scaler_y"]

# -------------------------
# SCALE FULL DATA
# -------------------------
X_all = scaler_X.transform(df[FEATURE_COLS])
abs_load = df[ABS_LOAD_COL].values

# -------------------------
# MODEL DEFINITION
# -------------------------
class StrongLoadLSTM(nn.Module):
    def __init__(self, num_features, horizon):
        super().__init__()

        self.lstm = nn.LSTM(
            input_size=num_features,
            hidden_size=128,
            num_layers=3,
            dropout=0.3,
            bidirectional=True,
            batch_first=True
        )

        self.norm = nn.LayerNorm(256)

        self.head = nn.Sequential(
            nn.Linear(256, 128),
            nn.ReLU(),
            nn.Dropout(0.3),
            nn.Linear(128, horizon)
        )

    def forward(self, x):
        out, _ = self.lstm(x)
        h = self.norm(out[:, -1, :])
        return self.head(h)

model = StrongLoadLSTM(len(FEATURE_COLS), HORIZON).to(DEVICE)
model.load_state_dict(checkpoint["model_state_dict"])
model.eval()

# -------------------------
# LAST SEQUENCE → 24H PRED
# -------------------------
Xp = torch.tensor(
    X_all[-SEQ_LEN:], dtype=torch.float32
).unsqueeze(0).to(DEVICE)

last_load = float(abs_load[-1])

with torch.no_grad():
    delta_scaled = model(Xp).cpu().numpy()
    delta = scaler_y.inverse_transform(delta_scaled)

# reconstruct absolute load
forecast_24h = (last_load + np.cumsum(delta[0])).tolist()

# -------------------------
# JSON OUTPUT (FRONTEND SAFE)
# -------------------------
result = {
    "model": "Strong LSTM Direct (24h)",
    "architecture": "BiLSTM (Direct Multi-Horizon)",
    "horizon_hours": 24,
    "last_observed_load_mw": round(last_load, 3),
    "forecast_24h_mw": [round(v, 3) for v in forecast_24h]
}

print(json.dumps(result))
