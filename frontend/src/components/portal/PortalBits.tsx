import type { ReactNode } from "react";

export function PageIntro({
  eyebrow,
  title,
  copy,
  actions,
}: {
  eyebrow: string;
  title: string;
  copy: string;
  actions?: ReactNode;
}) {
  return (
    <header className="page-intro">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="muted">{copy}</p>
      </div>
      {actions ? <div className="page-intro-actions">{actions}</div> : null}
    </header>
  );
}

export function StatusPill({ value }: { value: string }) {
  return <span className={`status ${value}`}>{value.replaceAll("_", " ")}</span>;
}

export function EmptyState({ title, copy, action }: { title: string; copy: string; action?: ReactNode }) {
  return (
    <div className="empty portal-empty">
      <h2>{title}</h2>
      <p className="muted">{copy}</p>
      {action}
    </div>
  );
}
