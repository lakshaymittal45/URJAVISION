# =====================================================
# LSTM — 1 HOUR AHEAD ABSOLUTE LOAD PREDICTION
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

TARGET_COL = "load_mw"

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
MODEL_PATH = "lstm_load_forecaster (1).pth"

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
# SCALERS
# -------------------------
scaler_X = StandardScaler()
scaler_y = StandardScaler()

scaler_X.fit(train_df[FEATURE_COLS])
scaler_y.fit(train_df[[TARGET_COL]])

X_all = scaler_X.transform(df[FEATURE_COLS])
last_true_load = df[TARGET_COL].iloc[-1]

# -------------------------
# MODEL
# -------------------------
class LoadLSTM(nn.Module):
    def __init__(self, num_features):
        super().__init__()
        self.lstm = nn.LSTM(
            input_size=num_features,
            hidden_size=64,
            num_layers=2,
            dropout=0.2,
            batch_first=True
        )
        self.fc = nn.Linear(64, 1)

    def forward(self, x):
        out, _ = self.lstm(x)
        return self.fc(out[:, -1, :])

model = LoadLSTM(len(FEATURE_COLS)).to(DEVICE)
checkpoint = torch.load(MODEL_PATH, map_location=DEVICE)
model.load_state_dict(checkpoint["model_state_dict"])
model.eval()

# -------------------------
# LAST SEQUENCE → 1H PRED
# -------------------------
Xp = torch.tensor(
    X_all[-SEQ_LEN:], dtype=torch.float32
).unsqueeze(0).to(DEVICE)

with torch.no_grad():
    pred_scaled = model(Xp).cpu().numpy()
    pred_load = scaler_y.inverse_transform(pred_scaled)[0][0]

# -------------------------
# JSON OUTPUT
# -------------------------
result = {
    "model": "LSTM Absolute Load (1-Hour Ahead)",
    "architecture": "LSTM",
    "horizon_hours": 1,
    "last_observed_load_mw": round(float(last_true_load), 3),
    "predicted_load_1h_mw": round(float(pred_load), 3)
}

print(json.dumps(result))
