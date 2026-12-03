const tones = ['#1e4a38', '#143328', '#b24a2f', '#3d4f3a', '#6e3b2e', '#244e45'];

export function ProductMark({ name, compact = false }: { name: string; compact?: boolean }) {
  const index = [...name].reduce((total, char) => total + char.charCodeAt(0), 0) % tones.length;
  return (
    <div className={compact ? 'mark mark-compact' : 'mark'} style={{ background: tones[index] }}>
      <span>{name.slice(0, 1).toUpperCase()}</span>
    </div>
  );
}
