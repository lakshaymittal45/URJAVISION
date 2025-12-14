import { jsPDF } from "jspdf";
import Chart from "chart.js/auto";

/* =====================================================
   URJAVISION — PROFESSIONAL PDF REPORT (FIXED)
===================================================== */

export async function generateForecastPDF(output) {
  try {
    const pdf = new jsPDF("p", "mm", "a4");

    /* ---------- FILE NAME ---------- */
    const now = new Date();
    const date = now.toISOString().slice(0, 10);
    const time = now
      .toTimeString()
      .slice(0, 8)
      .replace(/:/g, "-");

    const fileName = `UrjaVision_Report_${date}_${time}.pdf`;

    /* ---------- HEADER ---------- */
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(18);
    pdf.text("UrjaVision — Load Forecast Report", 105, 18, {
      align: "center",
    });

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(11);
    pdf.text(
      `Generated on: ${now.toLocaleString()}`,
      105,
      26,
      { align: "center" }
    );

    pdf.line(15, 30, 195, 30);

    let y = 40;

    /* ---------- MODEL SUMMARY ---------- */
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(14);
    pdf.text("Model Summary", 15, y);
    y += 8;

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(11);

    const predicted1h =
      output.forecast_1h_mw ??
      output.predicted_load_1h_mw;

    // Get metrics from output or raw
    const raw = output.raw || output;
    const metrics = output.metrics || raw.metrics;
    const architecture = output.architecture || raw.architecture;

    const rows = [
      ["Model", output.model],
      architecture ? ["Architecture", architecture] : null,
      ["Forecast Horizon (hrs)", output.horizon_hours],
      [
        "Last Observed Load (MW)",
        output.last_observed_load_mw?.toFixed(2),
      ],
      predicted1h != null
        ? ["Predicted Load (MW)", predicted1h.toFixed(2)]
        : null,
      output.predicted_delta_mw != null
        ? [
            "Predicted Delta (MW)",
            output.predicted_delta_mw.toFixed(2),
          ]
        : null,
    ].filter(Boolean);

    rows.forEach(([k, v]) => {
      pdf.text(`${k}: ${v}`, 18, y);
      y += 6;
    });

    /* ---------- METRICS SECTION (24h models) ---------- */
    if (metrics) {
      y += 6;
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(14);
      pdf.text("Model Performance Metrics", 15, y);
      y += 8;

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(11);

      // Check if this is a 24h model (has avg metrics)
      const is24hModel = metrics.mae_avg_mw !== undefined;

      if (is24hModel) {
        pdf.text("Daily Average Performance (All 24 Hours):", 18, y);
        y += 6;
        pdf.text(`  MAE: ${metrics.mae_avg_mw} MW`, 18, y);
        y += 5;
        pdf.text(`  MAPE: ${metrics.mape_avg_percent}%`, 18, y);
        y += 5;
        pdf.text(`  Accuracy: ${metrics.accuracy_avg_percent}%`, 18, y);
        y += 8;

        if (metrics.mae_t24_mw !== undefined) {
          pdf.text("T+24 Performance (24th Hour Only):", 18, y);
          y += 6;
          pdf.text(`  MAE: ${metrics.mae_t24_mw} MW`, 18, y);
          y += 5;
          pdf.text(`  MAPE: ${metrics.mape_t24_percent}%`, 18, y);
          y += 5;
          pdf.text(`  Accuracy: ${metrics.accuracy_t24_percent}%`, 18, y);
          y += 6;
        }
      } else {
        // 1h model metrics
        pdf.text(`MAE: ${metrics.mae_mw} MW`, 18, y);
        y += 5;
        pdf.text(`MAPE: ${metrics.mape_percent}%`, 18, y);
        y += 5;
        pdf.text(`Accuracy: ${metrics.accuracy_percent}%`, 18, y);
        y += 6;
      }

      pdf.text(`Test Samples: ${metrics.num_samples}`, 18, y);
      y += 6;
    }

    /* ---------- 24-HOUR FORECAST CHART (FIXED) ---------- */
    if (Array.isArray(output.forecast_24h_mw)) {
      y += 8;
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(14);
      pdf.text("24-Hour Load Forecast Curve", 15, y);
      y += 6;

      /* Create offscreen canvas */
      const canvas = document.createElement("canvas");
      canvas.width = 800;
      canvas.height = 400;

      const ctx = canvas.getContext("2d");

      /* White background for PDF */
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      /* Create chart */
      const chart = new Chart(ctx, {
        type: "line",
        data: {
          labels: output.forecast_24h_mw.map(
            (_, i) => `H+${i + 1}`
          ),
          datasets: [
            {
              label: "Predicted Load (MW)",
              data: output.forecast_24h_mw,
              borderColor: "#0077ff",
              backgroundColor: "transparent",
              borderWidth: 2.5,
              tension: 0,
              pointRadius: 0,
            },
          ],
        },
        options: {
          responsive: false,
          animation: false, // 🔥 important
          plugins: {
            legend: {
              display: true,
              labels: {
                font: { size: 12 },
              },
            },
          },
          scales: {
            x: {
              title: {
                display: true,
                text: "Forecast Hour",
              },
            },
            y: {
              title: {
                display: true,
                text: "Load (MW)",
              },
            },
          },
        },
      });

      /* ⏳ WAIT for render */
      await new Promise((resolve) => setTimeout(resolve, 100));

      /* Convert to image */
      const imgData = canvas.toDataURL("image/png", 1.0);

      /* Add to PDF */
      pdf.addImage(imgData, "PNG", 15, y, 180, 80);
      y += 90;

      chart.destroy();
    }

    /* ---------- FORECAST VALUES ---------- */
    if (Array.isArray(output.forecast_24h_mw)) {
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(14);
      pdf.text("24-Hour Forecast Values", 15, y);
      y += 6;

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10);

      output.forecast_24h_mw.forEach((v, i) => {
        if (y > 280) {
          pdf.addPage();
          y = 20;
        }
        pdf.text(`Hour ${i + 1}: ${v.toFixed(2)} MW`, 18, y);
        y += 5;
      });
    }

    /* ---------- FOOTER ---------- */
    pdf.setFontSize(9);
    pdf.setTextColor(120);
    pdf.text(
      "Generated by UrjaVision | AI-Powered Load Forecasting System",
      105,
      290,
      { align: "center" }
    );

    pdf.save(fileName);
  } catch (err) {
    console.error("PDF generation failed:", err);
    alert("PDF generation failed. Check console.");
  }
}
