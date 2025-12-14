export default function Navbar() {
  return (
    <div style={styles.navbar}>
      <div style={styles.brand}>
        <span style={styles.icon}>⚡</span>
        <span style={styles.title}>UrjaVision</span>
      </div>
      <p style={styles.subtitle}>AI-Powered Load Forecasting</p>
    </div>
  );
}

const styles = {
  navbar: {
    textAlign: "center",
    marginBottom: "30px",
  },
  brand: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center", // 🔥 THIS IS THE KEY
    gap: "2px",
  },
  icon: {
    fontSize: "2.8rem",
  },
  title: {
    fontSize: "3.8rem",
    fontWeight: "700",
    color: "#7fffd4",
    letterSpacing: "0.75px",
  },
  subtitle: {
    marginTop: "6px",
    color: "#9fdfff",
    fontSize: "1.5rem",
  },
};
