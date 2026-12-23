import type { ReactNode, Ref } from "react";
import notice from "@/components/notice.module.css";

/** What a form did, for a form that stays on the page afterwards. useServerForm moves the focus here. */
export function FormStatus({ ref, children }: { ref?: Ref<HTMLDivElement>; children: ReactNode }) {
  return (
    <div ref={ref} tabIndex={-1} role="status" className={notice.notice}>
      <div className={notice.body}>{children}</div>
    </div>
  );
}
