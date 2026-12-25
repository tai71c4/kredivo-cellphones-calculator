import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { CalculatorWorkspace } from '@/components/CalculatorWorkspace';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/session';

export const preferredRegion = 'sin1';

export default async function HomePage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  if (!session) {
    redirect('/login');
  }

  return <CalculatorWorkspace staffId={session.staffId} />;
}
