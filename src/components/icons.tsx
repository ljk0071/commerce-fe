import type { SVGProps } from "react";

/**
 * The few drawn icons the shop needs, one 24-unit grid and one 2-unit stroke so they read as one set.
 * Decorative by default; pass label to name one for assistive technology.
 */
function Icon({ label, children, ...props }: SVGProps<SVGSVGElement> & { label?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.25}
      strokeLinecap="square"
      focusable="false"
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      {...props}
    >
      {children}
    </svg>
  );
}

export function MinusIcon(props: { className?: string }) {
  return (
    <Icon {...props}>
      <path d="M5 12h14" />
    </Icon>
  );
}

export function PlusIcon(props: { className?: string }) {
  return (
    <Icon {...props}>
      <path d="M5 12h14M12 5v14" />
    </Icon>
  );
}

/** An X, for closing a dialog. */
export function CloseIcon(props: { className?: string }) {
  return (
    <Icon {...props}>
      <path d="M6 6l12 12M18 6 6 18" />
    </Icon>
  );
}

/** A single chevron, pointing at the start or the end of the inline axis. */
export function ChevronIcon({ towards, ...props }: { towards: "start" | "end"; className?: string }) {
  return (
    <Icon {...props}>
      <path d={towards === "start" ? "M15 4 7 12l8 8" : "M9 4l8 8-8 8"} />
    </Icon>
  );
}

/** A warning mark: an exclamation inside a circle, for error messages. */
export function AlertIcon(props: { className?: string; label?: string }) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="9.5" />
      <path d="M12 7v6.5" />
      <path d="M12 16.75v.5" strokeWidth={2.75} />
    </Icon>
  );
}
