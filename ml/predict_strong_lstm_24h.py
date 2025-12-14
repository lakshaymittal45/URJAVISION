# =====================================================
# STRONG LSTM — DIRECT 24H PREDICTION (BACKEND SAFE)
# =====================================================

import numpy as np
import pandas as pd
import torch
import torch.nn as nn
from torch.utils.data import Dataset, DataLoader
import json

# -------------------------
# CONFIG
# -------------------------
SEQ_LEN   = 168
HORIZON   = 24
BATCH_SIZE = 64
NUM_DATAPOINTS = 168  # Number of datapoints to return for visualization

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
# DATASET
# -------------------------
class MultiHorizonDataset(Dataset):
    def __init__(self, X, y, abs_load):
        self.X = X
        self.y = y
        self.abs_load = abs_load

    def __len__(self):
        return len(self.X) - SEQ_LEN - HORIZON

    def __getitem__(self, idx):
        return (
            torch.tensor(self.X[idx:idx+SEQ_LEN], dtype=torch.float32),
            torch.tensor(
                self.y[idx+SEQ_LEN:idx+SEQ_LEN+HORIZON].flatten(),
                dtype=torch.float32
            ),
            torch.tensor(self.abs_load[idx+SEQ_LEN-1], dtype=torch.float32)
        )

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

# -------------------------
# LOAD DATA
# -------------------------
df = pd.read_excel(DATA_PATH)
df = df.dropna().reset_index(drop=True)

# -------------------------
# SAME TIME SPLIT AS TRAIN
# -------------------------
n = len(df)
val_end = int(0.85 * n)
test_df = df.iloc[val_end:].reset_index(drop=True)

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
# SCALE TEST DATA
# -------------------------
X_test = scaler_X.transform(test_df[FEATURE_COLS])
y_test = scaler_y.transform(test_df[[TARGET_COL]])

# -------------------------
# DATALOADER
# -------------------------
test_loader = DataLoader(
    MultiHorizonDataset(X_test, y_test, test_df[ABS_LOAD_COL].values),
    batch_size=BATCH_SIZE,
    shuffle=False
)

# -------------------------
# LOAD MODEL
# -------------------------
model = StrongLoadLSTM(len(FEATURE_COLS), HORIZON).to(DEVICE)
model.load_state_dict(checkpoint["model_state_dict"])
model.eval()

# -------------------------
# TESTING (DIRECT 24H)
# -------------------------
preds_all = []
trues_all = []

with torch.no_grad():
    for Xb, yb, last_load in test_loader:
        Xb = Xb.to(DEVICE)

        # predict scaled deltas
        delta_scaled = model(Xb).cpu().numpy()
        delta = scaler_y.inverse_transform(delta_scaled)

        last_load = last_load.numpy().reshape(-1, 1)

        # reconstruct absolute load
        pred_load = last_load + np.cumsum(delta, axis=1)
        true_load = last_load + np.cumsum(
            scaler_y.inverse_transform(yb.numpy()), axis=1
        )

        preds_all.append(pred_load)
        trues_all.append(true_load)

preds_all = np.vstack(preds_all)
trues_all = np.vstack(trues_all)

# -------------------------
# METRICS
# -------------------------
mae  = float(np.mean(np.abs(preds_all - trues_all)))
mape = float(np.mean(np.abs((preds_all - trues_all) / trues_all)) * 100)
accuracy = max(0, 100 - mape)

# T+24 specific metrics
mae_24  = float(np.mean(np.abs(preds_all[:, -1] - trues_all[:, -1])))
mape_24 = float(np.mean(
    np.abs((preds_all[:, -1] - trues_all[:, -1]) / trues_all[:, -1])
) * 100)
accuracy_24 = max(0, 100 - mape_24)

# -------------------------
# PREPARE TIMESERIES DATA
# -------------------------
n_points = min(NUM_DATAPOINTS, len(preds_all))
# Use T+1 predictions for timeseries (first hour prediction - most accurate)
actual_list = [round(float(x), 3) for x in trues_all[-n_points:, 0]]
predicted_list = [round(float(x), 3) for x in preds_all[-n_points:, 0]]
errors_list = [round(float(p - a), 3) for p, a in zip(predicted_list, actual_list)]

# -------------------------
# LATEST PREDICTION
# -------------------------
X_all = scaler_X.transform(df[FEATURE_COLS])
abs_load = df[ABS_LOAD_COL].values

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
    "forecast_24h_mw": [round(v, 3) for v in forecast_24h],
    
    # Metrics
    "metrics": {
        # Daily average metrics (across all 24 hours)
        "mae_avg_mw": round(mae, 3),
        "mape_avg_percent": round(mape, 2),
        "accuracy_avg_percent": round(accuracy, 2),
        # T+24 specific metrics (24th hour only)
        "mae_t24_mw": round(mae_24, 3),
        "mape_t24_percent": round(mape_24, 2),
        "accuracy_t24_percent": round(accuracy_24, 2),
        "num_samples": len(preds_all)
    },
    
    # Time series data (T+1 predictions - next hour forecast accuracy)
    "timeseries": {
        "actual": actual_list,
        "predicted": predicted_list,
        "errors": errors_list
    }
}

print(json.dumps(result))
