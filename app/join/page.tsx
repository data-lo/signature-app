import { redirect } from 'next/navigation';

interface JoinPageProps {
  searchParams: Promise<{ token?: string }>;
}

export default async function JoinPage({ searchParams }: JoinPageProps) {
  const { token } = await searchParams;

  redirect(`/login?${new URLSearchParams({ invitation: token ?? '' }).toString()}`);
}
