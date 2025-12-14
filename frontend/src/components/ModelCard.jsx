export default function ModelCard({ title, subtitle, onClick }) {
  return (
    <div style={styles.card}>
      <div style={styles.header}>
        <h2 style={styles.title}>{title}</h2>
        <p style={styles.subtitle}>{subtitle}</p>
      </div>

      <button style={styles.button} onClick={onClick}>
        Run Model →
      </button>
    </div>
  );
}

const styles = {
  card: {
    background: "linear-gradient(180deg, #0b1324, #070d1a)",
    border: "1px solid #6fffe9",
    borderRadius: "16px",
    padding: "16px",

    display: "flex",
    flexDirection: "column",

    boxShadow: "0 0 20px rgba(111,255,233,0.15)",
  },

  /* 🔥 THIS FIXES THE FLOATING ISSUE */
  header: {
    minHeight: "110px",   // adjust between 100–130 if needed
  },

  title: {
    margin: "0 0 6px",
    color: "#ffffff",
  },

  subtitle: {
    margin: "0",
    color: "#9fdfff",
    fontSize: "0.9rem",
  },

  button: {
    marginTop: "auto",
    alignSelf: "flex-start",
    background: "none",
    border: "none",
    color: "#7CFFB2",
    fontWeight: "bold",
    cursor: "pointer",
    padding: "0",
  },
};
