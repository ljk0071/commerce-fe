import type { ReactNode, Ref } from "react";
import { AlertIcon } from "@/components/icons";
import slip from "@/components/slip.module.css";

export function FormAlert({ ref, children }: { ref?: Ref<HTMLDivElement>; children: ReactNode }) {
  return (
    <div ref={ref} tabIndex={-1} role="alert" className={`${slip.slip} ${slip.error}`}>
      <AlertIcon />
      <div className={slip.body}>{children}</div>
    </div>
  );
}
