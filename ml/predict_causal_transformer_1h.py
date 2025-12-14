# =====================================================
# CAUSAL TRANSFORMER — 1 HOUR AHEAD PREDICTION (DELTA)
# =====================================================

import numpy as np
import pandas as pd
import torch
import torch.nn as nn
from sklearn.preprocessing import StandardScaler
import json

# -------------------------
# CONFIG
# -------------------------
SEQ_LEN = 168
BATCH_SIZE = 64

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
# LOAD DATA
# -------------------------
df = pd.read_excel(DATA_PATH)
df = df.dropna().reset_index(drop=True)

n = len(df)
train_end = int(0.70 * n)
train_df = df.iloc[:train_end]

# -------------------------
# SCALERS (FIT TRAIN ONLY)
# -------------------------
scaler_X = StandardScaler()
scaler_y = StandardScaler()

scaler_X.fit(train_df[FEATURE_COLS])
scaler_y.fit(train_df[[TARGET_COL]])

X_all = scaler_X.transform(df[FEATURE_COLS])
abs_load = df[ABS_LOAD_COL].values

# -------------------------
# MODEL
# -------------------------
class CausalTransformer(nn.Module):
    def __init__(self, num_features, d_model=64, nhead=4, num_layers=2):
        super().__init__()
        self.input_proj = nn.Linear(num_features, d_model)

        enc_layer = nn.TransformerEncoderLayer(
            d_model=d_model,
            nhead=nhead,
            dim_feedforward=128,
            dropout=0.1,
            batch_first=True
        )
        self.encoder = nn.TransformerEncoder(enc_layer, num_layers)

        self.head = nn.Sequential(
            nn.Linear(d_model, 32),
            nn.ReLU(),
            nn.Linear(32, 1)
        )

    def forward(self, x):
        x = self.input_proj(x)
        T = x.size(1)
        mask = torch.triu(torch.ones(T, T, device=x.device), 1).bool()
        x = self.encoder(x, mask)
        return self.head(x[:, -1, :])

model = CausalTransformer(len(FEATURE_COLS)).to(DEVICE)
model.load_state_dict(torch.load(MODEL_PATH, map_location=DEVICE))
model.eval()

# -------------------------
# LAST SEQUENCE → 1H PRED
# -------------------------
Xp = torch.tensor(
    X_all[-SEQ_LEN:], dtype=torch.float32
).unsqueeze(0).to(DEVICE)

last_load = abs_load[-1]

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
    "predicted_load_1h_mw": round(float(pred_load), 3)
}

print(json.dumps(result))
