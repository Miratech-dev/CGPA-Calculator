import { redirect } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { SignInForm } from "@/components/SignInForm";
import { getSessionUser } from "@/lib/auth";

export default async function SignInPage() {
  const user = await getSessionUser();
  if (user) {
    redirect("/dashboard");
  }

  return (
    <AuthShell
      title="Sign in"
      subtitle="Access your academic records and cumulative CGPA dashboard."
    >
      <SignInForm />
    </AuthShell>
  );
}

