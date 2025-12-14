import { useState } from "react";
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
  ReferenceLine,
} from "recharts";

import { generateForecastPDF } from "../utils/generateForecastPDF";

/* =====================================================
   OUTPUT PANEL — SINGLE MODEL WITH METRICS & INTERACTIVE CHARTS
===================================================== */

export default function OutputPanel({ output, loading }) {
  const [selectedPoint, setSelectedPoint] = useState(null);

  if (loading) {
    return <p>⏳ Running model…</p>;
  }

  if (!output) {
    return null;
  }

  /* ---------- NORMALIZE VALUES ---------- */
  // Data might be at top level or nested in 'raw' from backend
  const raw = output.raw || output;
  
  const lastLoad = output.last_observed_load_mw;
  const predicted1h =
    output.forecast_1h_mw ?? output.predicted_load_1h_mw;

  const hasForecast24h = Array.isArray(output.forecast_24h_mw);
  const hasActual24h = Array.isArray(output.actual_24h_mw);
  const hasDelta = typeof output.predicted_delta_mw === "number";
  
  // Check for metrics and timeseries in both places
  const metrics = output.metrics || raw.metrics;
  const timeseries = output.timeseries || raw.timeseries;
  const hasMetrics = !!metrics;
  const hasTimeseries = !!timeseries;
  
  // Check if this is a 24h model with both average and T+24 metrics
  const is24hModel = output.horizon_hours === 24 || raw.horizon_hours === 24;
  const hasAvgMetrics = hasMetrics && metrics.mae_avg_mw !== undefined;
  const hasT24Metrics = hasMetrics && metrics.mae_t24_mw !== undefined;
  
  // Architecture info (for 24h models)
  const architecture = output.architecture || raw.architecture;

  /* ---------- GRAPH DATA ---------- */

  // 24-HOUR → LINE DATA (with actual values if available)
  const data24h =
    hasForecast24h &&
    output.forecast_24h_mw.map((v, i) => ({
      step: `H+${i + 1}`,
      predicted: v,
      actual: hasActual24h && output.actual_24h_mw[i] ? output.actual_24h_mw[i] : null,
    }));

  // TIMESERIES DATA (168 points for 1h models)
  const timeseriesData = hasTimeseries
    ? timeseries.actual.map((actual, i) => ({
        hour: i + 1,
        actual,
        predicted: timeseries.predicted[i],
        error: timeseries.errors[i],
      }))
    : null;

  // Handle click on line chart point
  const handleChartClick = (data) => {
    if (data && data.activePayload && data.activePayload.length > 0) {
      const point = data.activePayload[0].payload;
      setSelectedPoint(point);
    }
  };

  return (
    <>
      {/* ---------- PDF ---------- */}
      <button
        onClick={() => generateForecastPDF(output)}
        style={styles.pdfBtn}
      >
        📄 Download PDF Report
      </button>

      <h3>📊 Model Output</h3>

      {/* ---------- BASIC METRICS ---------- */}
      <div style={styles.grid}>
        <Metric label="⚙️ Model" value={output.model} />
        <Metric label="⏱ Horizon (hrs)" value={output.horizon_hours} />

        {lastLoad && (
          <Metric
            label="📊 Last Load (MW)"
            value={round(lastLoad)}
            color="#9fdfff"
          />
        )}

        {predicted1h && (
          <Metric
            label="🔮 Predicted Load (MW)"
            value={round(predicted1h)}
            highlight
          />
        )}

        {hasDelta && (
          <Metric
            label={
              output.predicted_delta_mw >= 0
                ? "📈 Load Increase (MW)"
                : "📉 Load Decrease (MW)"
            }
            value={round(output.predicted_delta_mw)}
            color={
              output.predicted_delta_mw >= 0
                ? "#7CFFB2"
                : "#ff6b6b"
            }
          />
        )}
      </div>

      {/* ---------- SUCCESS METRICS ---------- */}
      {hasMetrics && (
        <>
          {/* 24h Models - Show both Average and T+24 metrics */}
          {hasAvgMetrics ? (
            <>
              {/* Architecture Info for 24h models */}
              {architecture && (
                <div style={styles.architectureBadge}>
                  <span style={styles.architectureIcon}>🏗️</span>
                  <span>{architecture}</span>
                </div>
              )}
              
              <h4 style={styles.sectionTitle}>📈 Daily Average Performance (All 24 Hours)</h4>
              <div style={styles.metricsGrid}>
                <MetricCard
                  icon="📏"
                  label="Avg MAE"
                  value={`${metrics.mae_avg_mw} MW`}
                  description="Mean Absolute Error"
                  color="#9fdfff"
                />
                <MetricCard
                  icon="📊"
                  label="Avg MAPE"
                  value={`${metrics.mape_avg_percent}%`}
                  description="Mean Abs % Error"
                  color="#ffb703"
                />
                <MetricCard
                  icon="🎯"
                  label="Avg Accuracy"
                  value={`${metrics.accuracy_avg_percent}%`}
                  description="Daily Avg Accuracy"
                  color="#7CFFB2"
                  highlight
                />
                <MetricCard
                  icon="📝"
                  label="Samples"
                  value={metrics.num_samples}
                  description="Test Data Points"
                  color="#b388ff"
                />
              </div>

              {/* T+24 Specific Metrics */}
              {hasT24Metrics && (
                <>
                  <h4 style={styles.sectionTitle}>⏱️ T+24 Performance (24th Hour Prediction)</h4>
                  <div style={styles.metricsGrid}>
                    <MetricCard
                      icon="📏"
                      label="T+24 MAE"
                      value={`${metrics.mae_t24_mw} MW`}
                      description="24th Hour MAE"
                      color="#9fdfff"
                    />
                    <MetricCard
                      icon="📊"
                      label="T+24 MAPE"
                      value={`${metrics.mape_t24_percent}%`}
                      description="24th Hour MAPE"
                      color="#ffb703"
                    />
                    <MetricCard
                      icon="🎯"
                      label="T+24 Accuracy"
                      value={`${metrics.accuracy_t24_percent}%`}
                      description="24th Hour Accuracy"
                      color="#7CFFB2"
                      highlight
                    />
                  </div>
                </>
              )}
            </>
          ) : (
            /* 1h Models - Original metrics format */
            <>
              <h4 style={styles.sectionTitle}>📈 Model Performance Metrics</h4>
              <div style={styles.metricsGrid}>
                <MetricCard
                  icon="📏"
                  label="MAE"
                  value={`${metrics.mae_mw} MW`}
                  description="Mean Absolute Error"
                  color="#9fdfff"
                />
                <MetricCard
                  icon="📊"
                  label="MAPE"
                  value={`${metrics.mape_percent}%`}
                  description="Mean Abs % Error"
                  color="#ffb703"
                />
                <MetricCard
                  icon="🎯"
                  label="Accuracy"
                  value={`${metrics.accuracy_percent}%`}
                  description="Prediction Accuracy"
                  color="#7CFFB2"
                  highlight
                />
                <MetricCard
                  icon="📝"
                  label="Samples"
                  value={metrics.num_samples}
                  description="Test Data Points"
                  color="#b388ff"
                />
              </div>
            </>
          )}
        </>
      )}

      {/* ---------- TIMESERIES CHART (168 POINTS) ---------- */}
      {hasTimeseries && timeseriesData && (
        <>
          <h4 style={styles.sectionTitle}>
            📈 {is24hModel ? "T+1 Predictions Over Time (Next Hour Accuracy)" : "Actual vs Predicted Load"} ({timeseriesData.length} Hours)
          </h4>
          {is24hModel && (
            <p style={styles.chartDescription}>
              Each point shows the 1-hour-ahead prediction vs actual load, evaluated across {timeseriesData.length} consecutive forecasts.
            </p>
          )}
          <p style={styles.chartHint}>
            👆 Click on any point to see detailed error analysis
          </p>

          <div style={{ height: 350 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={timeseriesData}
                onClick={handleChartClick}
                style={{ cursor: "pointer" }}
              >
                <XAxis
                  dataKey="hour"
                  stroke="#9fdfff"
                  label={{ value: "Hours", position: "bottom", fill: "#9fdfff" }}
                  tick={{ fontSize: 10 }}
                  interval={23}
                />
                <YAxis
                  stroke="#9fdfff"
                  label={{
                    value: "Load (MW)",
                    angle: -90,
                    position: "insideLeft",
                    fill: "#9fdfff",
                  }}
                />

                <Tooltip
                  contentStyle={tooltipStyle}
                  labelStyle={{ color: "#9fdfff", fontWeight: 600 }}
                  formatter={(v, n) => [
                    `${round(v)} MW`,
                    n === "actual" ? "Actual Load" : "Predicted Load",
                  ]}
                  labelFormatter={(label) => `Hour ${label}`}
                />

                <Legend
                  wrapperStyle={{ color: "#9fdfff" }}
                  formatter={(value) =>
                    value === "actual" ? "Actual Load" : "Predicted Load"
                  }
                />

                {/* Actual Load Line */}
                <Line
                  type="linear"
                  dataKey="actual"
                  name="actual"
                  stroke="#ffb703"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 6, fill: "#ffb703", stroke: "#fff" }}
                />

                {/* Predicted Load Line */}
                <Line
                  type="linear"
                  dataKey="predicted"
                  name="predicted"
                  stroke="#7CFFB2"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 6, fill: "#7CFFB2", stroke: "#fff" }}
                />

                {/* Reference line for selected point */}
                {selectedPoint && (
                  <ReferenceLine
                    x={selectedPoint.hour}
                    stroke="#ff6b6b"
                    strokeDasharray="5 5"
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* ---------- ERROR BAR FOR SELECTED POINT ---------- */}
          {selectedPoint && (
            <SelectedPointError point={selectedPoint} onClose={() => setSelectedPoint(null)} />
          )}
        </>
      )}

      {/* ---------- 24-HOUR FORECAST CHART ---------- */}
      {hasForecast24h && (
        <LineForecast
          title={is24hModel 
            ? "🔮 Next 24-Hour Load Forecast (Starting from Last Observed)" 
            : "📈 24-Hour Load Forecast"}
          data={data24h}
          showActual={hasActual24h}
          lastLoad={lastLoad}
          is24hModel={is24hModel}
        />
      )}

      {/* ---------- RAW JSON ---------- */}
      <details style={{ marginTop: 20 }}>
        <summary style={{ cursor: "pointer" }}>
          🧾 View raw output
        </summary>
        <pre style={styles.json}>
          {JSON.stringify(output, null, 2)}
        </pre>
      </details>
    </>
  );
}

/* =====================================================
   SUB COMPONENTS
===================================================== */

function Metric({ label, value, highlight, color }) {
  return (
    <div style={styles.metric}>
      <span style={styles.label}>{label}</span>
      <span
        style={{
          ...styles.value,
          color: color || (highlight ? "#7CFFB2" : "#ffffff"),
        }}
      >
        {value}
      </span>
    </div>
  );
}

function MetricCard({ icon, label, value, description, color, highlight }) {
  return (
    <div style={{
      ...styles.metricCard,
      borderColor: highlight ? "#7CFFB2" : "#6fffe9",
      boxShadow: highlight ? "0 0 20px rgba(124,255,178,0.3)" : "none",
    }}>
      <div style={styles.metricIcon}>{icon}</div>
      <div style={styles.metricLabel}>{label}</div>
      <div style={{ ...styles.metricValue, color }}>{value}</div>
      <div style={styles.metricDesc}>{description}</div>
    </div>
  );
}

/* ---------- SELECTED POINT ERROR DISPLAY ---------- */
function SelectedPointError({ point, onClose }) {
  const error = point.error;
  const absError = Math.abs(error);
  const percentError = ((absError / point.actual) * 100).toFixed(2);
  const isOverPredict = error > 0;

  const barData = [
    { name: "Actual", value: point.actual, fill: "#ffb703" },
    { name: "Predicted", value: point.predicted, fill: "#7CFFB2" },
  ];

  return (
    <div style={styles.selectedPointPanel}>
      <div style={styles.selectedPointHeader}>
        <h4>🔍 Hour {point.hour} - Detailed Analysis</h4>
        <button onClick={onClose} style={styles.closeBtn}>✕</button>
      </div>

      <div style={styles.errorGrid}>
        {/* Load Comparison Bar */}
        <div style={styles.errorSection}>
          <h5 style={styles.errorSectionTitle}>Load Comparison</h5>
          <div style={{ height: 180 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData} layout="vertical">
                <XAxis type="number" stroke="#9fdfff" />
                <YAxis type="category" dataKey="name" stroke="#9fdfff" width={80} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v) => [`${round(v)} MW`]}
                />
                <Bar dataKey="value" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Error Analysis */}
        <div style={styles.errorSection}>
          <h5 style={styles.errorSectionTitle}>Error Analysis</h5>
          <div style={styles.errorDetails}>
            <div style={styles.errorItem}>
              <span style={styles.errorLabel}>⏱ Time</span>
              <span style={styles.errorValue}>Hour {point.hour}</span>
            </div>
            <div style={styles.errorItem}>
              <span style={styles.errorLabel}>📊 Actual</span>
              <span style={{ ...styles.errorValue, color: "#ffb703" }}>
                {round(point.actual)} MW
              </span>
            </div>
            <div style={styles.errorItem}>
              <span style={styles.errorLabel}>🔮 Predicted</span>
              <span style={{ ...styles.errorValue, color: "#7CFFB2" }}>
                {round(point.predicted)} MW
              </span>
            </div>
            <div style={styles.errorItem}>
              <span style={styles.errorLabel}>
                {isOverPredict ? "📈 Over-Prediction" : "📉 Under-Prediction"}
              </span>
              <span style={{
                ...styles.errorValue,
                color: isOverPredict ? "#ff6b6b" : "#9fdfff",
              }}>
                {isOverPredict ? "+" : ""}{round(error)} MW
              </span>
            </div>
            <div style={styles.errorItem}>
              <span style={styles.errorLabel}>📏 Absolute Error</span>
              <span style={styles.errorValue}>{round(absError)} MW</span>
            </div>
            <div style={styles.errorItem}>
              <span style={styles.errorLabel}>📊 Percent Error</span>
              <span style={styles.errorValue}>{percentError}%</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- LINE FORECAST (24H) ---------- */
function LineForecast({ title, data, showActual = false, lastLoad, is24hModel = false }) {
  // Prepend lastLoad as H+0 (starting point) for 24h models
  const chartData = is24hModel && lastLoad
    ? [{ step: "H+0", predicted: lastLoad, actual: null }, ...data]
    : data;

  return (
    <>
      <h4 style={{ marginTop: 32 }}>{title}</h4>
      {is24hModel && lastLoad && (
        <p style={forecastDescription}>
          Starting from last observed load of <strong>{round(lastLoad)} MW</strong>, 
          showing predicted load for the next 24 hours.
        </p>
      )}

      <div style={{ height: 300 }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData}>
            <XAxis dataKey="step" stroke="#9fdfff" />
            <YAxis 
              stroke="#9fdfff"
              domain={['auto', 'auto']}
              label={{
                value: "Load (MW)",
                angle: -90,
                position: "insideLeft",
                fill: "#9fdfff",
              }}
            />

            <Tooltip
              contentStyle={tooltipStyle}
              labelStyle={{ color: "#9fdfff", fontWeight: 600 }}
              itemStyle={{ color: "#7CFFB2" }}
              formatter={(v, n) => [
                `${round(v)} MW`,
                n === "predicted" ? "Predicted Load" : "Actual Load",
              ]}
            />

            <Legend
              wrapperStyle={{ color: "#9fdfff" }}
              formatter={(value) =>
                value === "predicted" ? "Predicted Load" : "Actual Load"
              }
            />

            {/* Starting point reference line for 24h models */}
            {is24hModel && lastLoad && (
              <ReferenceLine
                x="H+0"
                stroke="#9fdfff"
                strokeDasharray="5 5"
                label={{ value: "Now", fill: "#9fdfff", position: "top" }}
              />
            )}

            {/* Actual Load Line */}
            {showActual && (
              <Line
                type="linear"
                dataKey="actual"
                name="actual"
                stroke="#ffb703"
                strokeWidth={2}
                dot={{ r: 3, fill: "#ffb703" }}
                activeDot={{ r: 5 }}
                connectNulls={false}
              />
            )}

            {/* Predicted Load Line */}
            <Line
              type="linear"
              dataKey="predicted"
              name="predicted"
              stroke="#7CFFB2"
              strokeWidth={3}
              dot={{ r: 4, fill: "#7CFFB2" }}
              activeDot={{ r: 6 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}

const forecastDescription = {
  fontSize: "0.85rem",
  color: "#9fdfff",
  marginTop: 8,
  marginBottom: 12,
};

/* =====================================================
   TOOLTIP STYLE
===================================================== */
const tooltipStyle = {
  background: "linear-gradient(180deg,#050b14,#020814)",
  border: "1px solid #6fffe9",
  borderRadius: 14,
  boxShadow: "0 0 25px rgba(111,255,233,0.35)",
  color: "#ffffff",
};

/* =====================================================
   HELPERS + STYLES
===================================================== */

const round = (v) => Math.round(v * 100) / 100;

const styles = {
  pdfBtn: {
    marginBottom: 16,
    padding: "10px 18px",
    borderRadius: 10,
    border: "1px solid #6fffe9",
    background: "#050b14",
    color: "#7CFFB2",
    cursor: "pointer",
    fontWeight: 500,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 16,
    marginTop: 20,
  },
  metric: {
    background: "#050b14",
    padding: 14,
    borderRadius: 12,
  },
  label: {
    fontSize: "0.8rem",
    color: "#9fdfff",
  },
  value: {
    display: "block",
    marginTop: 6,
    fontSize: "1.25rem",
    fontWeight: 600,
  },
  sectionTitle: {
    marginTop: 32,
    marginBottom: 16,
    color: "#9fdfff",
  },
  chartHint: {
    fontSize: "0.85rem",
    color: "#6fffe9",
    marginBottom: 12,
    fontStyle: "italic",
  },
  metricsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
    gap: 16,
  },
  metricCard: {
    background: "linear-gradient(180deg, #0b1324, #050b14)",
    padding: 16,
    borderRadius: 14,
    border: "1px solid #6fffe9",
    textAlign: "center",
  },
  metricIcon: {
    fontSize: "1.5rem",
    marginBottom: 8,
  },
  metricLabel: {
    fontSize: "0.75rem",
    color: "#9fdfff",
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  metricValue: {
    fontSize: "1.5rem",
    fontWeight: 700,
    marginTop: 4,
  },
  metricDesc: {
    fontSize: "0.7rem",
    color: "#6b7c93",
    marginTop: 4,
  },
  selectedPointPanel: {
    marginTop: 24,
    padding: 20,
    borderRadius: 16,
    background: "linear-gradient(180deg, #0b1324, #050b14)",
    border: "1px solid #ff6b6b",
    boxShadow: "0 0 20px rgba(255,107,107,0.2)",
  },
  selectedPointHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  closeBtn: {
    background: "transparent",
    border: "1px solid #ff6b6b",
    borderRadius: 8,
    color: "#ff6b6b",
    padding: "4px 10px",
    cursor: "pointer",
    fontSize: "1rem",
  },
  errorGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 20,
  },
  errorSection: {
    background: "#050b14",
    padding: 16,
    borderRadius: 12,
  },
  errorSectionTitle: {
    color: "#9fdfff",
    marginBottom: 12,
    fontSize: "0.9rem",
  },
  errorDetails: {
    display: "flex",
    flexDirection: "column",
    gap: 10,
  },
  errorItem: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "8px 0",
    borderBottom: "1px solid #1a2a3a",
  },
  errorLabel: {
    fontSize: "0.8rem",
    color: "#9fdfff",
  },
  errorValue: {
    fontSize: "0.95rem",
    fontWeight: 600,
    color: "#ffffff",
  },
  json: {
    marginTop: 12,
    background: "#050b14",
    padding: 16,
    borderRadius: 10,
    fontSize: "0.85rem",
    overflowX: "auto",
  },
  architectureBadge: {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    marginBottom: 16,
    padding: "8px 16px",
    borderRadius: 20,
    background: "linear-gradient(135deg, #0b1324, #050b14)",
    border: "1px solid #6fffe9",
    color: "#9fdfff",
    fontSize: "0.85rem",
    fontWeight: 500,
  },
  architectureIcon: {
    fontSize: "1rem",
  },
  chartDescription: {
    fontSize: "0.85rem",
    color: "#6b7c93",
    marginTop: 4,
    marginBottom: 12,
    fontStyle: "italic",
  },
};
