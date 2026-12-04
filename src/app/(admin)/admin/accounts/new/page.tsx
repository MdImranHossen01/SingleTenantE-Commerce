'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

export default function AddAccountRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/admin/accounts?add=true');
  }, [router]);

  return (
    <div className="flex h-64 items-center justify-center">
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
    </div>
  );
}
