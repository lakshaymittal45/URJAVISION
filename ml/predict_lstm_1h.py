import numpy as np
import pandas as pd
import torch
import torch.nn as nn
from sklearn.preprocessing import StandardScaler
import json

# ================= CONFIG =================
SEQ_LEN = 168

TARGET_COL = "load_delta_1h"
ABS_LOAD_COL = "load_mw"

FEATURE_COLS = [
    "load_lag_24h","load_lag_168h",
    "load_roll_24h_mean","load_roll_168h_mean",
    "load_delta_1h",
    "hour_sin","hour_cos",
    "dow_sin","dow_cos",
    "month_sin","month_cos",
    "dom_sin","dom_cos",
    "year",
    "holiday_sch1","holiday_sch2",
    "T2M","T2MWET","RH2M","WS2M"
]

MODEL_PATH = "final_lstm_delta_peak.pth"
DATA_PATH  = "dataset_with_cyclic_encoding.xlsx"

DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")

# ================= MODEL =================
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
        return self.fc(out[:, -1])

# ================= LOAD DATA =================
df = pd.read_excel(DATA_PATH).dropna().reset_index(drop=True)

train_end = int(0.70 * len(df))
train_df = df.iloc[:train_end]

scaler_X = StandardScaler()
scaler_y = StandardScaler()

scaler_X.fit(train_df[FEATURE_COLS])
scaler_y.fit(train_df[[TARGET_COL]])

X_all = scaler_X.transform(df[FEATURE_COLS])
abs_load = df[ABS_LOAD_COL].values

# Last sequence
Xp = torch.tensor(X_all[-SEQ_LEN:], dtype=torch.float32).unsqueeze(0).to(DEVICE)
last_load = float(abs_load[-1])

# ================= LOAD MODEL =================
model = LoadLSTM(len(FEATURE_COLS)).to(DEVICE)
model.load_state_dict(
    torch.load(MODEL_PATH, map_location=DEVICE)["model_state_dict"]
)
model.eval()

# ================= PREDICT =================
with torch.no_grad():
    delta_scaled = model(Xp).cpu().numpy()
    delta = scaler_y.inverse_transform(delta_scaled)[0][0]
    forecast_1h = last_load + delta

# ================= JSON OUTPUT =================
output = {
    "model": "Short-Term Load Forecast (LSTM)",
    "horizon_hours": 1,
    "last_observed_load_mw": last_load,
    "predicted_delta_mw": float(delta),
    "forecast_1h_mw": float(forecast_1h)
}

print(json.dumps(output))
