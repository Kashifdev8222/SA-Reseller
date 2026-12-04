export function ProductPhoto({ name, imagePath }: { name: string; imagePath?: string | null }) {
  if (imagePath) {
    return <img className="photo" src={imagePath} alt={name} decoding="async" />;
  }
  return (
    <div className="photo grid place-items-center text-3xl font-semibold text-ink/30">
      {name.slice(0, 1)}
    </div>
  );
}
