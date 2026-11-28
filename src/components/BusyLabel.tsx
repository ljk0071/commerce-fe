import { Spinner } from "./Spinner";
import styles from "./button.module.css";

/**
 * A button's label that turns into a spinner while the button works, without the button changing size: the
 * label stays where it is, only see-through, and the spinner sits over it in the middle. The label is still read
 * as the button's name; the spinner's own label says what is happening.
 */
export function BusyLabel({ busy, busyLabel, children }: { busy: boolean; busyLabel: string; children: React.ReactNode }) {
  return (
    <>
      <span className={styles.label} data-busy={busy || undefined}>
        {children}
      </span>
      {busy ? (
        <span className={styles.busy}>
          <Spinner label={busyLabel} />
        </span>
      ) : null}
    </>
  );
}
