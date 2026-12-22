type Props = {
  size?: "full" | "inline" | "button";
  label?: string;
};

export default function SnakeLoader({ size = "inline", label = "Loading" }: Props) {
  const snake = (
    <span className="snake" role="status" aria-live="polite" aria-label={label}>
      <span />
      <span />
      <span />
      <span />
      <span />
    </span>
  );
  if (size === "full") {
    return (
      <div className="snake-full">
        <div style={{ display: "grid", gap: 12, justifyItems: "center" }}>
          <img src="/brand/btb-mark.svg" alt="" width={56} height={56} />
          {snake}
          <strong>Bellmont Trust Bank</strong>
        </div>
      </div>
    );
  }
  return snake;
}

export function Skeleton({ height = 120 }: { height?: number }) {
  return <div className="skeleton" style={{ height }} aria-hidden="true" />;
}
