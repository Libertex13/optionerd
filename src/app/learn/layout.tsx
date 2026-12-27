import type { ReactNode } from "react";

export default function LearnLayout({ children }: { children: ReactNode }) {
  return <div className="dark:[--muted-foreground:oklch(0.74_0.01_200)]">{children}</div>;
}
