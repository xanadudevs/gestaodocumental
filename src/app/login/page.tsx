import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import SignInButtons from "@/components/SignInButtons";
import CredentialsSignInForm from "@/components/CredentialsSignInForm";

export default async function LoginPage() {
  const session = await getServerSession(authOptions);
  if (session) redirect("/dashboard");

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-6">
      <div className="text-center">
        <h1 className="text-2xl font-semibold text-brand-700">Validação de Faturas</h1>
        <p className="mt-1 text-sm text-gray-500">
          Carregamento e aprovação de faturas, com comentários e histórico.
        </p>
      </div>
      <SignInButtons />
      <div className="flex w-64 items-center gap-2 text-xs text-gray-400">
        <div className="h-px flex-1 bg-gray-200" />
        ou
        <div className="h-px flex-1 bg-gray-200" />
      </div>
      <CredentialsSignInForm />
    </div>
  );
}
