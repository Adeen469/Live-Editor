export default function Preview({ srcDoc, onClose }) {
  return (
    <div style={{
      position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
      background: 'var(--bg-primary, #1e1e1e)',
      zIndex: 100, display: 'flex', flexDirection: 'column'
    }}>
      <div style={{
        padding: '10px 16px', background: 'var(--bg-secondary, #252526)',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        borderBottom: '1px solid var(--border, #333)'
      }}>
        <div style={{ fontWeight: 'bold', color: 'var(--text-primary, #eee)' }}>Compiler Preview</div>
        <button onClick={onClose} style={{
          background: '#ef4444', color: 'white', border: 'none',
          padding: '6px 12px', borderRadius: '4px', cursor: 'pointer'
        }}>Close</button>
      </div>
      <iframe
        title="preview"
        srcDoc={srcDoc}
        sandbox="allow-scripts"
        style={{ flex: 1, width: '100%', border: 'none', background: '#fff' }}
      />
    </div>
  );
}