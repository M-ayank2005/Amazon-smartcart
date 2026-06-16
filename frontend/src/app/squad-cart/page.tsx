'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Users, ArrowRight } from 'lucide-react';

// Compatibility page: the old hardcoded Squad Cart demo has been replaced by the
// real, DB-backed collaborative SquadCarts at /squad-carts. Redirect there.
export default function LegacySquadCartRedirect() {
  const router = useRouter();

  useEffect(() => {
    const t = setTimeout(() => router.replace('/squad-carts'), 1200);
    return () => clearTimeout(t);
  }, [router]);

  return (
    <div className="max-w-[600px] mx-auto px-4 py-24 text-center text-[#0F1111]">
      <div className="w-16 h-16 bg-[#F0F2F2] rounded-full flex items-center justify-center mx-auto mb-5">
        <Users className="h-8 w-8 text-[#232F3E]" />
      </div>
      <h1 className="text-[22px] font-bold mb-2">SquadCarts moved here</h1>
      <p className="text-[14px] text-[#565959] mb-6">
        Collaborative shopping now lives at <b>Your SquadCarts</b>. Taking you there…
      </p>
      <Link
        href="/squad-carts"
        className="inline-flex items-center gap-2 bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] text-[14px] font-bold py-2.5 px-6 rounded-full border border-[#FCD200] shadow-sm transition-colors"
      >
        Go to Your SquadCarts <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}
