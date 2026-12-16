import { Suspense } from 'react';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import LoginForm from '@/components/auth/LoginForm';
import { getAuthenticatedRoleHome } from '@/lib/authGuard';

type LoginSearchParams = Promise<
  Record<string, string | string[] | undefined>
>;

async function LoginPageContent({
  searchParams,
}: {
  searchParams: LoginSearchParams;
}) {
  await connection();
  const [params, authenticatedHome] = await Promise.all([
    searchParams,
    getAuthenticatedRoleHome(),
  ]);
  if (authenticatedHome) {
    redirect(authenticatedHome);
  }

  return <LoginForm showSuspendedAlert={params.error === 'suspended'} />;
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: LoginSearchParams;
}) {
  return (
    <Suspense fallback={null}>
      <LoginPageContent searchParams={searchParams} />
    </Suspense>
  );
}
