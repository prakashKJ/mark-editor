import type { ReactNode } from "react";

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex items-baseline justify-between">
        <h3 className="text-ink-dim text-[10.5px] font-medium tracking-[0.14em] uppercase select-none">
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}
