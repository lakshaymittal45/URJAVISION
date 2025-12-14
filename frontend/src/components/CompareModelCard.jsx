export default function CompareModelCard({
  title,
  subtitle,
  selected,
  onToggle,
}) {
  return (
    <div
      onClick={onToggle}
      style={{
        ...styles.card,
        borderColor: selected ? "#7CFFB2" : "#6fffe9",
        boxShadow: selected
          ? "0 0 20px rgba(124,255,178,0.4)"
          : "none",
      }}
    >
      <div style={styles.header}>
        <input
          type="checkbox"
          checked={selected}
          readOnly
          style={styles.checkbox}
        />
        <h4>{title}</h4>
      </div>

      <p style={styles.subtitle}>{subtitle}</p>

      <span style={styles.hint}>
        {selected ? "Selected" : "Click to select"}
      </span>
    </div>
  );
}

const styles = {
  card: {
    padding: 16,
    borderRadius: 18,
    background: "linear-gradient(180deg, #0b1324, #070d1a)",
    border: "1px solid #6fffe9",
    cursor: "pointer",
    transition: "0.25s",
  },
  header: {
    display: "flex",
    alignItems: "center",
    gap: 12,
  },
  checkbox: {
    width: 18,
    height: 18,
    accentColor: "#7CFFB2",
  },
  subtitle: {
    marginTop: 8,
    color: "#9fdfff",
    fontSize: "0.9rem",
  },
  hint: {
    display: "block",
    marginTop: 12,
    fontSize: "0.8rem",
    color: "#7CFFB2",
  },
};
