export default function ResultPanel({
  title,
  emptyText,
  children,
}) {
  const isEmpty = !children;

  return (
    <div
      style={{
        ...styles.panel,
        padding: isEmpty ? "20px 24px" : "28px",
        minHeight: isEmpty ? "auto" : "unset",
      }}
    >
      <h3 style={styles.title}>{title}</h3>

      {isEmpty ? (
        <div style={styles.placeholder}>
          <span style={styles.placeholderIcon}>📊</span>
          <span>{emptyText}</span>
        </div>
      ) : (
        <div style={styles.content}>{children}</div>
      )}
    </div>
  );
}

/* =======================
   STYLES
======================= */

const styles = {
  panel: {
    marginTop: 10,
    borderRadius: 22,
    background: "linear-gradient(180deg, #0b1324, #070d1a)",
    border: "1px solid #6fffe9",
    boxShadow: "0 0 15px rgba(111,255,233,0.18)",
    transition: "all 0.3s ease",
  },
  title: {
    marginBottom: 12,
    color: "#ffffff",
    display: "flex",
    alignItems: "center",
    gap: 6,
  },
  placeholder: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    color: "#9fdfff",
    fontSize: "0.95rem",
    padding: "4px 0",
  },
  placeholderIcon: {
    fontSize: "1.1rem",
  },
  content: {
    marginTop: 6,
  },
};
