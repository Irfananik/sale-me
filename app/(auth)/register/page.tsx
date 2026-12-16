import { Suspense } from 'react';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import RegisterForm from '@/components/auth/RegisterForm';
import { getAuthenticatedRoleHome } from '@/lib/authGuard';

async function RegisterPageContent() {
  await connection();
  const authenticatedHome = await getAuthenticatedRoleHome();
  if (authenticatedHome) {
    redirect(authenticatedHome);
  }

  return <RegisterForm />;
}

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterPageContent />
    </Suspense>
  );
}
