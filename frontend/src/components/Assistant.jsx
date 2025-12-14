export default function Assistant() {
  return (
    <div style={styles.box}>
      🤖 <b>Welcome to UrjaVision!</b>  
      <br />
      Select a model to generate load predictions.
    </div>
  );
}

const styles = {
  box: {
    background: "#0d1b2a",
    padding: "15px",
    borderRadius: "12px",
    marginTop: "10px",
    borderLeft: "4px solid #00ff99",
  },
};
