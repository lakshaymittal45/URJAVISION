import numpy as np
import pandas as pd
import torch
import torch.nn as nn
from torch.utils.data import Dataset, DataLoader
from sklearn.preprocessing import StandardScaler
import json

# ================= CONFIG =================
SEQ_LEN = 168
HORIZON = 24
BATCH_SIZE = 256
NUM_DATAPOINTS = 168  # Number of datapoints to return for visualization

TARGET_COL = "load_mw"

PAST_FEATURES = [
    "load_mw","load_lag_24h","load_lag_168h",
    "load_roll_24h_mean","load_roll_168h_mean",
    "hour_sin","hour_cos","dow_sin","dow_cos",
    "month_sin","month_cos",
    "holiday_sch1","holiday_sch2",
    "T2M","RH2M","WS2M","T2MWET"
]

FUTURE_FEATURES = [
    "hour_sin","hour_cos","dow_sin","dow_cos",
    "month_sin","month_cos",
    "holiday_sch1","holiday_sch2",
    "T2M","RH2M","WS2M","T2MWET"
]

MODEL_PATH = "best_delta_transformer.pth"
DATA_PATH  = "dataset_with_cyclic_encoding.xlsx"

DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")

# ================= DATASET =================
class DayAheadDataset(Dataset):
    def __init__(self, Xp, Xf, y):
        self.Xp = Xp
        self.Xf = Xf
        self.y  = y

    def __len__(self):
        return len(self.y) - SEQ_LEN - HORIZON

    def __getitem__(self, i):
        last = self.y[i + SEQ_LEN - 1]
        future = self.y[i + SEQ_LEN : i + SEQ_LEN + HORIZON]
        delta = future - last

        return (
            torch.from_numpy(self.Xp[i:i+SEQ_LEN]),
            torch.from_numpy(self.Xf[i+SEQ_LEN:i+SEQ_LEN+HORIZON]),
            torch.tensor(delta, dtype=torch.float32),
            torch.tensor(last, dtype=torch.float32)
        )

# ================= MODEL =================
class DayAheadTransformer(nn.Module):
    def __init__(self, pdim, fdim):
        super().__init__()
        d = 64
        self.past_proj = nn.Linear(pdim, d)
        self.future_proj = nn.Linear(fdim, d)

        enc = nn.TransformerEncoderLayer(
            d_model=d,
            nhead=4,
            dim_feedforward=128,
            batch_first=True
        )
        self.encoder = nn.TransformerEncoder(enc, 2)
        self.cross = nn.MultiheadAttention(d, 4, batch_first=True)
        self.head = nn.Linear(d, 1)

    def forward(self, xp, xf):
        xp = self.past_proj(xp)
        T = xp.size(1)
        mask = torch.triu(torch.ones(T, T, device=xp.device), 1).bool()
        xp = self.encoder(xp, mask)

        xf = self.future_proj(xf)
        ctx, _ = self.cross(xf, xp, xp)
        return self.head(ctx).squeeze(-1)

# ================= LOAD DATA =================
df = pd.read_excel(DATA_PATH).dropna().reset_index(drop=True)

# ================= SPLIT (70 / 15 / 15) =================
n = len(df)
tr_end = int(0.70 * n)
va_end = int(0.85 * n)

train_df = df.iloc[:tr_end]
test_df  = df.iloc[va_end:]

# ================= NUMPY =================
Xp_tr = train_df[PAST_FEATURES].to_numpy(np.float32)
Xf_tr = train_df[FUTURE_FEATURES].to_numpy(np.float32)
y_tr  = train_df[TARGET_COL].to_numpy(np.float32)

Xp_te = test_df[PAST_FEATURES].to_numpy(np.float32)
Xf_te = test_df[FUTURE_FEATURES].to_numpy(np.float32)
y_te  = test_df[TARGET_COL].to_numpy(np.float32)

# ================= SCALING (FIT TRAIN ONLY) =================
sc_p = StandardScaler()
sc_f = StandardScaler()

Xp_tr = sc_p.fit_transform(Xp_tr)
Xf_tr = sc_f.fit_transform(Xf_tr)

Xp_te = sc_p.transform(Xp_te)
Xf_te = sc_f.transform(Xf_te)

# ================= DATALOADER =================
test_loader = DataLoader(
    DayAheadDataset(Xp_te, Xf_te, y_te),
    batch_size=BATCH_SIZE,
    shuffle=False
)

# ================= LOAD MODEL =================
model = DayAheadTransformer(len(PAST_FEATURES), len(FUTURE_FEATURES)).to(DEVICE)
model.load_state_dict(torch.load(MODEL_PATH, map_location=DEVICE))
model.eval()

# ================= EVALUATION =================
preds_all = []
trues_all = []

with torch.no_grad():
    for Xp, Xf, d, last in test_loader:
        Xp, Xf = Xp.to(DEVICE), Xf.to(DEVICE)
        delta = model(Xp, Xf).cpu().numpy()
        last = last.numpy().reshape(-1, 1)

        preds_all.append(last + delta)
        trues_all.append(last + d.numpy())

preds_all = np.vstack(preds_all)
trues_all = np.vstack(trues_all)

# ================= METRICS =================
mae  = float(np.mean(np.abs(preds_all - trues_all)))
mape = float(np.mean(np.abs((preds_all - trues_all) / trues_all)) * 100)
accuracy = max(0, 100 - mape)

# T+24 specific metrics
mae_24  = float(np.mean(np.abs(preds_all[:, -1] - trues_all[:, -1])))
mape_24 = float(np.mean(np.abs((preds_all[:, -1] - trues_all[:, -1]) / trues_all[:, -1])) * 100)
accuracy_24 = max(0, 100 - mape_24)

# ================= PREPARE TIMESERIES DATA =================
n_points = min(NUM_DATAPOINTS, len(preds_all))
# Use T+1 predictions for timeseries (first hour prediction - most accurate)
actual_list = [round(float(x), 3) for x in trues_all[-n_points:, 0]]
predicted_list = [round(float(x), 3) for x in preds_all[-n_points:, 0]]
errors_list = [round(float(p - a), 3) for p, a in zip(predicted_list, actual_list)]

# ================= LATEST PREDICTION =================
# Scale full data for latest prediction
Xp_full = sc_p.transform(df[PAST_FEATURES].to_numpy(np.float32))
Xf_full = sc_f.transform(df[FUTURE_FEATURES].to_numpy(np.float32))
y_full = df[TARGET_COL].to_numpy(np.float32)

Xp_seq = torch.tensor(Xp_full[-SEQ_LEN:], dtype=torch.float32).unsqueeze(0).to(DEVICE)
Xf_seq = torch.tensor(Xf_full[-HORIZON:], dtype=torch.float32).unsqueeze(0).to(DEVICE)
last_load = float(y_full[-1])

with torch.no_grad():
    delta = model(Xp_seq, Xf_seq).cpu().numpy().flatten()
    forecast = (last_load + delta).tolist()

# ================= JSON OUTPUT =================
output = {
    "model": "Day-Ahead Load Forecast (Transformer)",
    "architecture": "Transformer (Encoder + Cross-Attention)",
    "horizon_hours": 24,
    "last_observed_load_mw": round(last_load, 3),
    "forecast_24h_mw": [round(v, 3) for v in forecast],
    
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

print(json.dumps(output))
