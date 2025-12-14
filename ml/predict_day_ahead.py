import numpy as np
import pandas as pd
import torch
import torch.nn as nn
from sklearn.preprocessing import StandardScaler
import json

# ================= CONFIG =================
SEQ_LEN = 168
HORIZON = 24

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

Xp = df[PAST_FEATURES].to_numpy(np.float32)
Xf = df[FUTURE_FEATURES].to_numpy(np.float32)
y  = df[TARGET_COL].to_numpy(np.float32)

sc_p = StandardScaler()
sc_f = StandardScaler()

Xp = sc_p.fit_transform(Xp)
Xf = sc_f.fit_transform(Xf)

# Last available window
Xp_seq = torch.tensor(Xp[-SEQ_LEN:], dtype=torch.float32).unsqueeze(0).to(DEVICE)
Xf_seq = torch.tensor(Xf[-HORIZON:], dtype=torch.float32).unsqueeze(0).to(DEVICE)
last_load = float(y[-1])

# ================= LOAD MODEL =================
model = DayAheadTransformer(len(PAST_FEATURES), len(FUTURE_FEATURES)).to(DEVICE)
model.load_state_dict(torch.load(MODEL_PATH, map_location=DEVICE))
model.eval()

# ================= PREDICT =================
with torch.no_grad():
    delta = model(Xp_seq, Xf_seq).cpu().numpy().flatten()
    forecast = (last_load + delta).tolist()

# ================= JSON OUTPUT =================
output = {
    "model": "Day-Ahead Load Forecast (Transformer)",
    "horizon_hours": 24,
    "last_observed_load_mw": last_load,
    "forecast_24h_mw": forecast
}

print(json.dumps(output))
