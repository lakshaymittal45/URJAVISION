// import {
//   LineChart,
//   Line,
//   XAxis,
//   YAxis,
//   Tooltip,
//   Legend,
//   ResponsiveContainer,
// } from "recharts";

// export default function ModelComparison({ results, onReset }) {
//   if (!results || results.length < 2) return null;

//   /* ---------- GROUP BY HORIZON ---------- */
//   const groups = {
//     "1h": results.filter(r => r.horizon_hours === 1),
//     "24h": results.filter(r => r.horizon_hours === 24),
//   };

//   /* ---------- BUILD 24H DATA ---------- */
//   const build24hData = (models) =>
//     models[0]?.forecast_24h_mw?.map((_, i) => {
//       const row = { step: `H+${i + 1}` };
//       models.forEach(m => {
//         row[m.model] = m.forecast_24h_mw[i];
//       });
//       return row;
//     });

//   /* ---------- BUILD 1H DATA ---------- */
//   const build1hData = (models) => [
//     {
//       step: "Next Hour",
//       ...Object.fromEntries(
//         models.map(m => [
//           m.model,
//           m.forecast_1h_mw ?? m.predicted_load_1h_mw,
//         ])
//       ),
//     },
//   ];

//   return (
//     <div style={styles.panel}>
//       <div style={styles.header}>
//         <h3>📊 Model Comparison</h3>
//         <button onClick={onReset} style={styles.resetBtn}>
//           🔄 New Comparison
//         </button>
//       </div>

//       {/* ---------- MODEL SUMMARY ---------- */}
//       <div style={styles.cards}>
//         {results.map(r => (
//           <div key={r.model} style={styles.card}>
//             <h4>{r.model}</h4>
//             <p>⏱ Horizon: {r.horizon_hours} hr</p>

//             {r.predicted_load_1h_mw && (
//               <p>🔮 Predicted: {round(r.predicted_load_1h_mw)} MW</p>
//             )}

//             {r.predicted_delta_mw !== undefined && (
//               <p>
//                 {r.predicted_delta_mw >= 0 ? "📈" : "📉"}{" "}
//                 {round(r.predicted_delta_mw)} MW
//               </p>
//             )}
//           </div>
//         ))}
//       </div>

//       {/* ---------- 24H GRAPH ---------- */}
//       {groups["24h"].length >= 2 && (
//         <>
//           <h4 style={styles.graphTitle}>📈 24-Hour Forecast Comparison</h4>
//           <Chart
//             data={build24hData(groups["24h"])}
//             models={groups["24h"]}
//           />
//         </>
//       )}

//       {/* ---------- 1H GRAPH ---------- */}
//       {groups["1h"].length >= 2 && (
//         <>
//           <h4 style={styles.graphTitle}>⏱ 1-Hour Forecast Comparison</h4>
//           <Chart
//             data={build1hData(groups["1h"])}
//             models={groups["1h"]}
//           />
//         </>
//       )}

//       {/* ---------- WARNING ---------- */}
//       {groups["1h"].length > 0 &&
//         groups["24h"].length > 0 && (
//           <p style={styles.note}>
//             ⚠️ Mixed horizons detected — comparisons shown separately
//           </p>
//         )}
//     </div>
//   );
// }

// /* ---------- GRAPH ---------- */
// function Chart({ data, models }) {
//   return (
//     <div style={{ height: 320 }}>
//       <ResponsiveContainer width="100%" height="100%">
//         <LineChart data={data}>
//           <XAxis dataKey="step" stroke="#9fdfff" />
//           <YAxis stroke="#9fdfff" />
//           <Tooltip />
//           <Legend />

//           {models.map((m, i) => (
//             <Line
//               key={m.model}
//               type="monotone"
//               dataKey={m.model}
//               stroke={COLORS[i % COLORS.length]}
//               strokeWidth={3}
//               dot={false}
//             />
//           ))}
//         </LineChart>
//       </ResponsiveContainer>
//     </div>
//   );
// }

// /* ---------- HELPERS ---------- */
// const round = v => Math.round(v * 100) / 100;

// const COLORS = [
//   "#7CFFB2",
//   "#9fdfff",
//   "#ffb703",
//   "#ff6b6b",
//   "#b388ff",
// ];

// const styles = {
//   panel: {
//     marginTop: 50,
//     padding: 28,
//     borderRadius: 22,
//     background: "linear-gradient(180deg, #0b1324, #070d1a)",
//     border: "1px solid #6fffe9",
//   },
//   header: {
//     display: "flex",
//     justifyContent: "space-between",
//     alignItems: "center",
//   },
//   resetBtn: {
//     background: "#050b14",
//     border: "1px solid #6fffe9",
//     borderRadius: 10,
//     padding: "8px 14px",
//     color: "#7CFFB2",
//     cursor: "pointer",
//   },
//   cards: {
//     display: "grid",
//     gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
//     gap: 18,
//     marginTop: 20,
//   },
//   card: {
//     background: "#050b14",
//     padding: 16,
//     borderRadius: 14,
//   },
//   graphTitle: {
//     marginTop: 36,
//   },
//   note: {
//     marginTop: 16,
//     color: "#9fdfff",
//     fontSize: "0.9rem",
//   },
// };
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

/* =====================================================
   MODEL COMPARISON — DATA-DRIVEN & HORIZON-AWARE
===================================================== */

export default function ModelComparison({ results, onReset }) {
  if (!results || results.length < 2) return null;

  /* ---------- SPLIT BY HORIZON ---------- */
  const oneHourModels = results.filter(r => r.horizon_hours === 1);
  const dayAheadModels = results.filter(r => r.horizon_hours === 24);

  /* ---------- BUILD 24H DATA (with actual line) ---------- */
  const build24hData = (models) => {
    // Get actual values from first model that has them
    const actualValues = models.find(m => Array.isArray(m.actual_24h_mw))?.actual_24h_mw || [];
    
    return models[0]?.forecast_24h_mw?.map((_, i) => {
      const row = { step: `H+${i + 1}` };
      
      // Add actual value if available
      if (actualValues[i] !== undefined) {
        row["Actual"] = actualValues[i];
      }
      
      // Add each model's prediction
      models.forEach(m => {
        row[m.model] = m.forecast_24h_mw[i];
      });
      
      return row;
    });
  };

  /* ---------- BUILD 1H DATA (with actual) ---------- */
  const build1hData = (models) => {
    // Find actual value from models that have it
    const actualValue = models.find(m => m.actual_load_mw)?.actual_load_mw;
    
    const data = {
      step: "Next Hour",
      ...Object.fromEntries(
        models.map(m => [
          m.model,
          m.forecast_1h_mw ?? m.predicted_load_1h_mw,
        ])
      ),
    };
    
    // Add actual value if available
    if (actualValue) {
      data["Actual"] = actualValue;
    }
    
    return [data];
  };

  // Check if any 24h model has actual values
  const hasActual24h = dayAheadModels.some(m => Array.isArray(m.actual_24h_mw) && m.actual_24h_mw.length > 0);
  // Check if any 1h model has actual value
  const hasActual1h = oneHourModels.some(m => m.actual_load_mw);

  return (
    <div style={styles.panel}>
      {/* HEADER */}
      <div style={styles.header}>
        <h3>📊 Model Comparison</h3>
        <button onClick={onReset} style={styles.resetBtn}>
          🔄 New Comparison
        </button>
      </div>

      {/* SUMMARY CARDS */}
      <div style={styles.cards}>
        {results.map(r => {
          // Get metrics from raw or direct
          const metrics = r.metrics || r.raw?.metrics;
          const hasAvgMetrics = metrics?.mae_avg_mw !== undefined;
          
          return (
            <div key={r.model} style={styles.card}>
              <h4>{r.model}</h4>
              <p>⏱ Horizon: {r.horizon_hours} hr</p>

              {r.last_observed_load_mw && (
                <p>📊 Last Load: {round(r.last_observed_load_mw)} MW</p>
              )}

              {(r.forecast_1h_mw || r.predicted_load_1h_mw) && (
                <p>🔮 Predicted: {round(r.forecast_1h_mw ?? r.predicted_load_1h_mw)} MW</p>
              )}

              {r.actual_load_mw && (
                <p style={{ color: "#ffb703" }}>✅ Actual: {round(r.actual_load_mw)} MW</p>
              )}

              {r.predicted_delta_mw !== undefined && (
                <p>
                  {r.predicted_delta_mw >= 0 ? "📈" : "📉"}{" "}
                  Delta: {round(r.predicted_delta_mw)} MW
                </p>
              )}

              {/* Show metrics for 24h models */}
              {metrics && (
                <div style={styles.cardMetrics}>
                  {hasAvgMetrics ? (
                    <>
                      <p style={styles.metricItem}>
                        <span>🎯 Accuracy:</span>
                        <span style={{ color: "#7CFFB2" }}>{metrics.accuracy_avg_percent}%</span>
                      </p>
                      <p style={styles.metricItem}>
                        <span>📏 MAE:</span>
                        <span>{metrics.mae_avg_mw} MW</span>
                      </p>
                    </>
                  ) : (
                    <>
                      <p style={styles.metricItem}>
                        <span>🎯 Accuracy:</span>
                        <span style={{ color: "#7CFFB2" }}>{metrics.accuracy_percent}%</span>
                      </p>
                      <p style={styles.metricItem}>
                        <span>📏 MAE:</span>
                        <span>{metrics.mae_mw} MW</span>
                      </p>
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* ---------- 24-HOUR COMPARISON ---------- */}
      {dayAheadModels.length >= 2 && (
        <>
          <h4 style={styles.graphTitle}>📈 24-Hour Forecast Comparison (Actual vs Predicted)</h4>

          <div style={{ height: 340 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={build24hData(dayAheadModels)}>
                <XAxis dataKey="step" stroke="#9fdfff" />
                <YAxis stroke="#9fdfff" />
                <Tooltip {...tooltipStyle} />
                <Legend />

                {/* Actual Line (if available) */}
                {hasActual24h && (
                  <Line
                    key="Actual"
                    type="linear"
                    dataKey="Actual"
                    stroke="#ffb703"
                    strokeWidth={3}
                    strokeDasharray="5 5"
                    dot={{ r: 3, fill: "#ffb703" }}
                    name="Actual Load"
                  />
                )}

                {/* Model Prediction Lines */}
                {dayAheadModels.map((m, i) => (
                  <Line
                    key={m.model}
                    type="linear"
                    dataKey={m.model}
                    stroke={COLORS[i % COLORS.length]}
                    strokeWidth={2}
                    dot={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </>
      )}

      {/* ---------- 1-HOUR COMPARISON ---------- */}
      {oneHourModels.length >= 2 && (
        <>
          <h4 style={styles.graphTitle}>⏱ 1-Hour Forecast Comparison (Actual vs Predicted)</h4>

          <div style={{ height: 320 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={build1hData(oneHourModels)}>
                <XAxis dataKey="step" stroke="#9fdfff" />
                <YAxis
                  stroke="#9fdfff"
                  domain={["dataMin - 20", "dataMax + 20"]}
                />
                <Tooltip
                  {...tooltipStyle}
                  formatter={(v, name) => [`${round(v)} MW`, name === "Actual" ? "Actual Load" : name]}
                />
                <Legend />

                {/* Actual Bar (if available) */}
                {hasActual1h && (
                  <Bar
                    key="Actual"
                    dataKey="Actual"
                    fill="#ffb703"
                    radius={[8, 8, 0, 0]}
                    name="Actual Load"
                  />
                )}

                {/* Model Prediction Bars */}
                {oneHourModels.map((m, i) => (
                  <Bar
                    key={m.model}
                    dataKey={m.model}
                    fill={COLORS[i % COLORS.length]}
                    radius={[8, 8, 0, 0]}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      )}

      {/* ---------- INFO NOTE ---------- */}
      {oneHourModels.length > 0 && dayAheadModels.length > 0 && (
        <p style={styles.note}>
          ℹ️ Models with different forecast horizons are compared separately.
        </p>
      )}
    </div>
  );
}

/* =====================================================
   TOOLTIP THEME (URJAVISION)
===================================================== */

const tooltipStyle = {
  contentStyle: {
    backgroundColor: "#050b14",
    border: "1px solid #6fffe9",
    borderRadius: "12px",
    boxShadow: "0 0 18px rgba(111,255,233,0.45)",
    color: "#ffffff",
    padding: "12px 14px",
  },
  labelStyle: {
    color: "#9fdfff",
    fontWeight: "600",
    marginBottom: "6px",
  },
};

/* =====================================================
   HELPERS & STYLES
===================================================== */

const round = (v) => Math.round(v * 100) / 100;

const COLORS = [
  "#7CFFB2",
  "#9fdfff",
  "#ffb703",
  "#ff6b6b",
  "#b388ff",
];

const styles = {
  panel: {
    marginTop: 50,
    padding: 28,
    borderRadius: 22,
    background: "linear-gradient(180deg, #0b1324, #070d1a)",
    border: "1px solid #6fffe9",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  resetBtn: {
    background: "#050b14",
    border: "1px solid #6fffe9",
    borderRadius: 10,
    padding: "8px 14px",
    color: "#7CFFB2",
    cursor: "pointer",
    fontWeight: 600,
  },
  cards: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 18,
    marginTop: 20,
  },
  card: {
    background: "#050b14",
    padding: 16,
    borderRadius: 14,
  },
  cardMetrics: {
    marginTop: 12,
    paddingTop: 12,
    borderTop: "1px solid #1a2a3a",
  },
  metricItem: {
    display: "flex",
    justifyContent: "space-between",
    fontSize: "0.85rem",
    marginBottom: 4,
    color: "#9fdfff",
  },
  graphTitle: {
    marginTop: 36,
  },
  note: {
    marginTop: 18,
    color: "#9fdfff",
    fontSize: "0.9rem",
  },
};
