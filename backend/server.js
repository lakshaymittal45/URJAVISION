// const express = require("express");
// const cors = require("cors");
// const { spawn } = require("child_process");

// const app = express();
// app.use(cors());

// /* ======================================
//    MODEL REGISTRY (SINGLE SOURCE OF TRUTH)
// ====================================== */
// const MODEL_REGISTRY = {
//   "transformer-day-ahead": {
//     name: "Day-Ahead Load Forecast (Transformer)",
//     script: "predict_day_ahead.py",
//     horizon: 24,
//   },

//   "lstm-delta-1h": {
//     name: "LSTM Delta Load (1h)",
//     script: "predict_lstm_1h.py",
//     horizon: 1,
//   },

//   "causal-delta-1h": {
//     name: "Causal Transformer Delta (1h)",
//     script: "predict_causal_transformer_1h.py",
//     horizon: 1,
//   },

//   "lstm-absolute-1h": {
//     name: "LSTM Absolute Load (1h)",
//     script: "predict_lstm_absolute_1h.py",
//     horizon: 1,
//   },

//   "causal-absolute-1h": {
//     name: "Causal Transformer Absolute Load (1h)",
//     script: "predict_causal_transformer_absolute_1h.py",
//     horizon: 1,
//   },
// };

// /* ======================================
//    GENERIC PREDICTION ROUTE
// ====================================== */
// app.get("/api/predict/:modelId", (req, res) => {
//   const model = MODEL_REGISTRY[req.params.modelId];

//   if (!model) {
//     return res.status(404).json({
//       error: "Model not found",
//     });
//   }

//   const py = spawn("python", [model.script], {
//     cwd: "../ml",
//   });

//   let stdout = "";
//   let stderr = "";

//   py.stdout.on("data", (data) => {
//     stdout += data.toString();
//   });

//   py.stderr.on("data", (data) => {
//     stderr += data.toString();
//   });

//   py.on("close", (code) => {
//     if (code !== 0) {
//       return res.status(500).json({
//         error: "Python execution failed",
//         details: stderr,
//       });
//     }

//     let parsed;
//     try {
//       parsed = JSON.parse(stdout);
//     } catch (err) {
//       return res.status(500).json({
//         error: "Failed to parse Python output as JSON",
//         raw_output: stdout,
//         details: err.message,
//       });
//     }

//     /* ======================================
//        NORMALIZED RESPONSE (FRONTEND SAFE)
//     ====================================== */
//     const response = {
//       model: model.name,
//       horizon_hours: model.horizon,

//       /* ---------- SHARED ---------- */
//       last_observed_load_mw:
//         parsed.last_observed_load_mw ??
//         parsed.last_load ??
//         null,

//       /* ---------- 24-HOUR MODELS ---------- */
//       forecast_24h_mw:
//         parsed.forecast_24h_mw ??
//         parsed.predicted_24h ??
//         null,

//       actual_24h_mw:
//         parsed.actual_24h_mw ??
//         parsed.actual_24h ??
//         null,

//       /* ---------- 1-HOUR (ABSOLUTE + DELTA SAFE) ---------- */
//       forecast_1h_mw:
//         parsed.forecast_1h_mw ??
//         parsed.predicted_load_1h_mw ??
//         parsed.predicted_load ??
//         parsed.pred_load ??
//         parsed.pred ??
//         null,

//       actual_load_mw:
//         parsed.actual_load_mw ??
//         parsed.actual_load ??
//         parsed.actual ??
//         null,

//       predicted_delta_mw:
//         parsed.predicted_delta_mw ??
//         parsed.delta ??
//         parsed.load_delta ??
//         null,

//       /* ---------- RAW (FOR DEBUG / PDF) ---------- */
//       raw: parsed,
//     };

//     res.json(response);
//   });
// });

// /* ======================================
//    LIST MODELS (FOR FRONTEND)
// ====================================== */
// app.get("/api/models", (req, res) => {
//   const models = Object.entries(MODEL_REGISTRY).map(
//     ([id, m]) => ({
//       id,
//       name: m.name,
//       horizon: m.horizon,
//     })
//   );
//   res.json(models);
// });

// /* ======================================
//    SERVER START
// ====================================== */
// app.listen(5000, () => {
//   console.log("⚡ UrjaVision backend running at http://localhost:5000");
// });
const express = require("express");
const cors = require("cors");
const { spawn } = require("child_process");

const app = express();
app.use(cors());

/* ======================================
   MODEL REGISTRY (SINGLE SOURCE OF TRUTH)
====================================== */
const MODEL_REGISTRY = {
  "transformer-day-ahead": {
    name: "Day-Ahead Load Forecast (Transformer)",
    script: "predict_day_ahead.py",
    horizon: 24,
  },

  "lstm-delta-1h": {
    name: "LSTM Delta Load (1h)",
    script: "predict_lstm_1h.py",
    horizon: 1,
  },

  "causal-delta-1h": {
    name: "Causal Transformer Delta (1h)",
    script: "predict_causal_transformer_1h.py",
    horizon: 1,
  },

  "lstm-absolute-1h": {
    name: "LSTM Absolute Load (1h)",
    script: "predict_lstm_absolute_1h.py",
    horizon: 1,
  },

  "causal-absolute-1h": {
    name: "Causal Transformer Absolute Load (1h)",
    script: "predict_causal_transformer_absolute_1h.py",
    horizon: 1,
  },

  /* ============================
     ✅ NEW STRONG LSTM (24H)
  ============================ */
  "strong-lstm-24h": {
    name: "Strong LSTM Direct (24h)",
    script: "predict_strong_lstm_24h.py",
    horizon: 24,
  },
};

/* ======================================
   GENERIC PREDICTION ROUTE
====================================== */
app.get("/api/predict/:modelId", (req, res) => {
  const model = MODEL_REGISTRY[req.params.modelId];

  if (!model) {
    return res.status(404).json({
      error: "Model not found",
    });
  }

  const py = spawn("python", [model.script], {
    cwd: "../ml",
  });

  let stdout = "";
  let stderr = "";

  py.stdout.on("data", (data) => {
    stdout += data.toString();
  });

  py.stderr.on("data", (data) => {
    stderr += data.toString();
  });

  py.on("close", (code) => {
    if (code !== 0) {
      return res.status(500).json({
        error: "Python execution failed",
        details: stderr,
      });
    }

    let parsed;
    try {
      parsed = JSON.parse(stdout);
    } catch (err) {
      return res.status(500).json({
        error: "Failed to parse Python output as JSON",
        raw_output: stdout,
        details: err.message,
      });
    }

    /* ======================================
       NORMALIZED RESPONSE (FRONTEND SAFE)
    ====================================== */
    const response = {
      model: model.name,
      horizon_hours: model.horizon,

      /* ---------- SHARED ---------- */
      last_observed_load_mw:
        parsed.last_observed_load_mw ??
        parsed.last_load ??
        null,

      /* ---------- 24-HOUR MODELS ---------- */
      forecast_24h_mw:
        parsed.forecast_24h_mw ??
        parsed.predicted_24h ??
        parsed.predicted_load_24h ??
        null,

      actual_24h_mw:
        parsed.actual_24h_mw ??
        parsed.actual_24h ??
        null,

      /* ---------- 1-HOUR (ABS + DELTA SAFE) ---------- */
      forecast_1h_mw:
        parsed.forecast_1h_mw ??
        parsed.predicted_load_1h_mw ??
        parsed.predicted_load ??
        parsed.pred_load ??
        parsed.pred ??
        null,

      actual_load_mw:
        parsed.actual_load_mw ??
        parsed.actual_load ??
        parsed.actual ??
        null,

      predicted_delta_mw:
        parsed.predicted_delta_mw ??
        parsed.delta ??
        parsed.load_delta ??
        null,

      /* ---------- RAW (DEBUG / PDF) ---------- */
      raw: parsed,
    };

    res.json(response);
  });
});

/* ======================================
   LIST MODELS (FOR FRONTEND)
====================================== */
app.get("/api/models", (req, res) => {
  const models = Object.entries(MODEL_REGISTRY).map(
    ([id, m]) => ({
      id,
      name: m.name,
      horizon: m.horizon,
    })
  );
  res.json(models);
});

/* ======================================
   SERVER START
====================================== */
app.listen(5000, () => {
  console.log("⚡ UrjaVision backend running at http://localhost:5000");
});
