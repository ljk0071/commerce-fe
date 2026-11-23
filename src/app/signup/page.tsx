import type { Metadata } from "next";
import { PageHeading } from "@/components/PageHeading";
import { AuthForm } from "@/features/auth/AuthForm";
import { safeNextPath } from "@/lib/safe-next";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "회원가입" };

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const next = safeNextPath((await searchParams).next);
  return (
    <div className={styles.page}>
      <PageHeading>회원가입</PageHeading>
      <AuthForm mode="signup" next={next} />
    </div>
  );
}
