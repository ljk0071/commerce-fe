import type { Metadata } from "next";
import { PageHeading } from "@/components/PageHeading";
import { LoginForm } from "@/features/auth/LoginForm";
import { safeNextPath } from "@/lib/safe-next";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "로그인" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const next = safeNextPath((await searchParams).next);
  return (
    <div className={styles.page}>
      <PageHeading>로그인</PageHeading>
      <p className={styles.lead}>데모 계정: demo@example.com / demo1234!</p>
      <LoginForm next={next} />
    </div>
  );
}
