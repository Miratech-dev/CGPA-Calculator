import { redirect } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { SignUpForm } from "@/components/SignUpForm";
import { getSessionUser } from "@/lib/auth";

export default async function SignUpPage() {
  const user = await getSessionUser();
  if (user) {
    redirect("/dashboard");
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Welcome to CGPA Calculator. Set up your student profile to get started."
    >
      <SignUpForm />
    </AuthShell>
  );
}
