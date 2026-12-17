import { LoginForm } from "@/components/login-form";

export const metadata = { title: "Anmelden – Eistraining" };

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-sm space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Anmelden</h1>
      <LoginForm />
    </div>
  );
}
