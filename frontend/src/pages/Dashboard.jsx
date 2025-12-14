// import { useEffect, useState } from "react";
// import axios from "axios";

// import Navbar from "../components/Navbar";
// import Assistant from "../components/Assistant";
// import ModelCard from "../components/ModelCard";
// import CompareModelCard from "../components/CompareModelCard";
// import OutputPanel from "../components/OutputPanel";
// import ModelComparison from "../components/ModelComparison";

// export default function Dashboard() {
//   const [models, setModels] = useState([]);
//   const [output, setOutput] = useState(null);
//   const [loading, setLoading] = useState(false);

//   // 🔥 comparison states
//   const [selectedModels, setSelectedModels] = useState([]);
//   const [comparisonResults, setComparisonResults] = useState([]);

//   useEffect(() => {
//     axios
//       .get("http://localhost:5000/api/models")
//       .then((res) => setModels(res.data));
//   }, []);

//   /* ---------- RUN SINGLE MODEL ---------- */
//   const runModel = async (modelId) => {
//     setLoading(true);
//     const res = await axios.get(
//       `http://localhost:5000/api/predict/${modelId}`
//     );
//     setOutput(res.data);
//     setLoading(false);
//   };

//   /* ---------- SELECT FOR COMPARISON ---------- */
//   const toggleSelect = (id) => {
//     setSelectedModels((prev) =>
//       prev.includes(id)
//         ? prev.filter((x) => x !== id)
//         : [...prev, id]
//     );
//   };

//   /* ---------- RUN COMPARISON ---------- */
//   const compareModels = async () => {
//     if (selectedModels.length < 2) return;

//     setLoading(true);
//     const responses = await Promise.all(
//       selectedModels.map((id) =>
//         axios.get(`http://localhost:5000/api/predict/${id}`)
//       )
//     );

//     setComparisonResults(responses.map((r) => r.data));
//     setLoading(false);
//   };

//   return (
//     <div style={styles.page}>
//       <Navbar />
//       <Assistant />

//       {/* ---------- RUN MODELS ---------- */}
//       <h3 style={styles.sectionTitle}>🚀 Run Models</h3>
//       <div style={styles.grid}>
//         {models.map((m) => (
//           <ModelCard
//             key={m.id}
//             title={m.name}
//             subtitle={m.id}
//             onClick={() => runModel(m.id)}
//           />
//         ))}
//       </div>

//       <OutputPanel output={output} loading={loading} />

//       {/* ---------- COMPARE MODELS ---------- */}
//       <h3 style={styles.sectionTitle}>📊 Compare Models</h3>

//       <div style={styles.grid}>
//         {models.map((m) => (
//           <CompareModelCard
//             key={m.id}
//             title={m.name}
//             subtitle={m.id}
//             selected={selectedModels.includes(m.id)}
//             onToggle={() => toggleSelect(m.id)}
//           />
//         ))}
//       </div>

//       {selectedModels.length >= 2 && (
//         <button style={styles.compareBtn} onClick={compareModels}>
//           🔍 Compare {selectedModels.length} Models
//         </button>
//       )}

//       {comparisonResults.length >= 2 && (
//         <ModelComparison results={comparisonResults} />
//       )}
//     </div>
//   );
// }

// const styles = {
//   page: {
//     background: "#050b14",
//     minHeight: "100vh",
//     color: "white",
//     padding: 20,
//   },
//   grid: {
//     display: "grid",
//     gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
//     gap: 20,
//     marginTop: 20,
//   },
//   sectionTitle: {
//     marginTop: 40,
//     marginBottom: 10,
//     color: "#9fdfff",
//   },
//   compareBtn: {
//     marginTop: 30,
//     padding: "12px 24px",
//     borderRadius: 14,
//     background: "#050b14",
//     color: "#7CFFB2",
//     border: "1px solid #6fffe9",
//     cursor: "pointer",
//     fontWeight: 600,
//   },
// };
// import { useEffect, useState } from "react";
// import axios from "axios";

// import Navbar from "../components/Navbar";
// import Assistant from "../components/Assistant";
// import ModelCard from "../components/ModelCard";
// import CompareModelCard from "../components/CompareModelCard";
// import OutputPanel from "../components/OutputPanel";
// import ModelComparison from "../components/ModelComparison";
// import ResultPanel from "../components/ResultPanel";

// export default function Dashboard() {
//   const [models, setModels] = useState([]);
//   const [output, setOutput] = useState(null);
//   const [loading, setLoading] = useState(false);

//   // 🔥 comparison states
//   const [selectedModels, setSelectedModels] = useState([]);
//   const [comparisonResults, setComparisonResults] = useState([]);

//   useEffect(() => {
//     axios
//       .get("http://localhost:5000/api/models")
//       .then((res) => setModels(res.data));
//   }, []);

//   /* ---------- RUN SINGLE MODEL ---------- */
//   const runModel = async (modelId) => {
//     setLoading(true);
//     setOutput(null);

//     const res = await axios.get(
//       `http://localhost:5000/api/predict/${modelId}`
//     );

//     setOutput(res.data);
//     setLoading(false);
//   };

//   /* ---------- SELECT FOR COMPARISON ---------- */
//   const toggleSelect = (id) => {
//     setSelectedModels((prev) =>
//       prev.includes(id)
//         ? prev.filter((x) => x !== id)
//         : [...prev, id]
//     );
//   };

//   /* ---------- RUN COMPARISON ---------- */
//   const compareModels = async () => {
//     if (selectedModels.length < 2) return;

//     setLoading(true);
//     setComparisonResults([]);

//     const responses = await Promise.all(
//       selectedModels.map((id) =>
//         axios.get(`http://localhost:5000/api/predict/${id}`)
//       )
//     );

//     setComparisonResults(responses.map((r) => r.data));
//     setLoading(false);
//   };

//   /* ---------- RESET COMPARISON ---------- */
//   const resetComparison = () => {
//     setSelectedModels([]);
//     setComparisonResults([]);
//   };

//   return (
//     <div style={styles.page}>
//       <Navbar />
//       <Assistant />

//       {/* ---------- RUN MODELS ---------- */}
//       <h3 style={styles.sectionTitle}>🚀 Run Models</h3>
//       <div style={styles.grid}>
//         {models.map((m) => (
//           <ModelCard
//             key={m.id}
//             title={m.name}
//             subtitle={m.id}
//             onClick={() => runModel(m.id)}
//           />
//         ))}
//       </div>

//       {/* ---------- SINGLE MODEL OUTPUT ---------- */}
//       <ResultPanel
//         title="📊 Model Output"
//         emptyText="Model output will appear here."
//       >
//         {output && (
//           <OutputPanel output={output} loading={loading} />
//         )}
//       </ResultPanel>

//       {/* ---------- COMPARE MODELS ---------- */}
//       <h3 style={styles.sectionTitle}>📊 Compare Models</h3>

//       <div style={styles.grid}>
//         {models.map((m) => (
//           <CompareModelCard
//             key={m.id}
//             title={m.name}
//             subtitle={m.id}
//             selected={selectedModels.includes(m.id)}
//             onToggle={() => toggleSelect(m.id)}
//           />
//         ))}
//       </div>

//       {selectedModels.length >= 2 && (
//         <button style={styles.compareBtn} onClick={compareModels}>
//           🔍 Compare {selectedModels.length} Models
//         </button>
//       )}

//       {/* ---------- COMPARISON OUTPUT ---------- */}
//       <ResultPanel
//         title="📊 Model Comparison"
//         emptyText="Select at least two models to compare."
//       >
//         {comparisonResults.length >= 2 && (
//           <ModelComparison
//             results={comparisonResults}
//             onReset={resetComparison}
//           />
//         )}
//       </ResultPanel>
//     </div>
//   );
// }

// /* =======================
//    STYLES
// ======================= */

// const styles = {
//   page: {
//     background: "#050b14",
//     minHeight: "100vh",
//     color: "white",
//     padding: 20,
//   },
//   grid: {
//     display: "grid",
//     gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
//     gap: 20,
//     marginTop: 20,
//   },
//   sectionTitle: {
//     marginTop: 40,
//     marginBottom: 10,
//     color: "#9fdfff",
//   },
//   compareBtn: {
//     marginTop: 30,
//     padding: "12px 24px",
//     borderRadius: 14,
//     background: "#050b14",
//     color: "#7CFFB2",
//     border: "1px solid #6fffe9",
//     cursor: "pointer",
//     fontWeight: 600,
//   },
// };
import { useEffect, useState } from "react";
import axios from "axios";

import Navbar from "../components/Navbar";
import Assistant from "../components/Assistant";
import ModelCard from "../components/ModelCard";
import CompareModelCard from "../components/CompareModelCard";
import OutputPanel from "../components/OutputPanel";
import ModelComparison from "../components/ModelComparison";

export default function Dashboard() {
  const [models, setModels] = useState([]);

  /* ---------- SINGLE MODEL ---------- */
  const [output, setOutput] = useState(null);
  const [singleLoading, setSingleLoading] = useState(false);

  /* ---------- COMPARISON ---------- */
  const [selectedModels, setSelectedModels] = useState([]);
  const [comparisonResults, setComparisonResults] = useState([]);
  const [compareLoading, setCompareLoading] = useState(false);

  /* ---------- FETCH MODELS ---------- */
  useEffect(() => {
    axios
      .get("http://localhost:5000/api/models")
      .then((res) => setModels(res.data));
  }, []);

  /* ---------- RUN SINGLE MODEL ---------- */
  const runModel = async (modelId) => {
    setSingleLoading(true);
    setOutput(null);

    try {
      const res = await axios.get(
        `http://localhost:5000/api/predict/${modelId}`
      );
      setOutput(res.data);
    } finally {
      setSingleLoading(false);
    }
  };

  /* ---------- TOGGLE SELECT ---------- */
  const toggleSelect = (id) => {
    setSelectedModels((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev, id]
    );
  };

  /* ---------- RUN COMPARISON ---------- */
  const compareModels = async () => {
    if (selectedModels.length < 2) return;

    setCompareLoading(true);
    setComparisonResults([]);

    try {
      const responses = await Promise.all(
        selectedModels.map((id) =>
          axios.get(`http://localhost:5000/api/predict/${id}`)
        )
      );
      setComparisonResults(responses.map((r) => r.data));
    } finally {
      setCompareLoading(false);
    }
  };

  /* ---------- RESET COMPARISON ---------- */
  const resetComparison = () => {
    setSelectedModels([]);
    setComparisonResults([]);
  };

  return (
    <div style={styles.page}>
      <Navbar />
      <Assistant />

      {/* ================= RUN MODELS ================= */}
      <h3 style={styles.sectionTitle}>🚀 Run Models</h3>

      <div style={styles.grid}>
        {models.map((m) => (
          <ModelCard
            key={m.id}
            title={m.name}
            subtitle={m.id}
            onClick={() => runModel(m.id)}
          />
        ))}
      </div>

      {/* ================= SINGLE OUTPUT ================= */}
      <OutputPanel output={output} loading={singleLoading} />

      {/* ================= COMPARE MODELS ================= */}
      <h3 style={styles.sectionTitle}>📊 Compare Models</h3>

      <div style={styles.grid}>
        {models.map((m) => (
          <CompareModelCard
            key={m.id}
            title={m.name}
            subtitle={m.id}
            selected={selectedModels.includes(m.id)}
            onToggle={() => toggleSelect(m.id)}
          />
        ))}
      </div>

      {selectedModels.length >= 2 && (
        <button
          style={styles.compareBtn}
          onClick={compareModels}
          disabled={compareLoading}
        >
          {compareLoading
            ? "⏳ Comparing..."
            : `🔍 Compare ${selectedModels.length} Models`}
        </button>
      )}

      {comparisonResults.length >= 2 && (
        <ModelComparison
          results={comparisonResults}
          onReset={resetComparison}
        />
      )}
    </div>
  );
}

/* ================= STYLES ================= */

const styles = {
  page: {
    background: "#050b14",
    minHeight: "100vh",
    color: "white",
    padding: 20,
  },
grid: {
  display: "grid",
  gridAutoFlow: "column",
  gridAutoColumns: "minmax(210px, 1fr)",
  gap: 16,
  marginTop: 20,
  overflowX: "auto",
  paddingBottom: 8,
},

  sectionTitle: {
    marginTop: 40,
    marginBottom: 10,
    color: "#9fdfff",
    fontWeight: 600,
  },
  compareBtn: {
    marginTop: 30,
    padding: "12px 24px",
    borderRadius: 14,
    background: "#050b14",
    color: "#7CFFB2",
    border: "1px solid #6fffe9",
    cursor: "pointer",
    fontWeight: 600,
  },
};
