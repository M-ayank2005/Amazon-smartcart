'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

function SignupInner() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();

  const redirectTo = searchParams.get('redirect');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password })
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to register');
      }

      login(data.token, data.user);
      router.push(redirectTo && redirectTo.startsWith('/') ? redirectTo : '/');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center pt-8 pb-24 px-4 bg-white min-h-[70vh]">
      <Link href="/" className="mb-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="https://upload.wikimedia.org/wikipedia/commons/a/a9/Amazon_logo.svg" alt="Amazon Logo" className="w-24" />
      </Link>
      
      <div className="w-full max-w-[350px] border border-gray-300 rounded-sm p-6 bg-white shadow-sm">
        <h1 className="text-[28px] font-normal mb-4 text-[#0F1111]">Create account</h1>
        
        {error && (
          <div className="mb-4 text-[#C40000] text-[13px] border border-[#C40000] p-3 flex items-center rounded">
            <span className="font-medium">{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div className="flex flex-col">
            <label className="text-[13px] font-bold text-[#111] mb-1">Your name</label>
            <input 
              type="text" 
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="First and last name"
              className="border border-[#a6a6a6] rounded-[3px] px-2 py-1.5 text-[13px] focus:outline-none focus:border-[#e77600] focus:shadow-[0_0_3px_2px_rgba(228,121,17,0.5)]"
              required
            />
          </div>

          <div className="flex flex-col">
            <label className="text-[13px] font-bold text-[#111] mb-1">Email</label>
            <input 
              type="email" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="border border-[#a6a6a6] rounded-[3px] px-2 py-1.5 text-[13px] focus:outline-none focus:border-[#e77600] focus:shadow-[0_0_3px_2px_rgba(228,121,17,0.5)]"
              required
            />
          </div>
          
          <div className="flex flex-col">
            <label className="text-[13px] font-bold text-[#111] mb-1">Password</label>
            <input 
              type="password" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="border border-[#a6a6a6] rounded-[3px] px-2 py-1.5 text-[13px] focus:outline-none focus:border-[#e77600] focus:shadow-[0_0_3px_2px_rgba(228,121,17,0.5)]"
              required
              minLength={6}
            />
            <p className="text-[11px] text-[#111] mt-1 flex items-center gap-1">
              <span className="text-[#007185] italic">i</span> Passwords must be at least 6 characters.
            </p>
          </div>

          <button 
            type="submit" 
            disabled={loading}
            className="w-full bg-[#F7CA00] hover:bg-[#F0B800] text-[#111] text-[13px] py-1.5 rounded-[3px] border border-[#a88734] border-t-[#c89411] border-b-[#846a29] shadow-[0_1px_0_rgba(255,255,255,0.4)_inset] mt-2 transition-colors disabled:opacity-50"
          >
            {loading ? 'Creating account...' : 'Continue'}
          </button>
        </form>

        <p className="text-[12px] text-[#111] mt-4 leading-relaxed">
          By creating an account, you agree to Amazon&apos;s <a href="#" className="text-[#0066c0] hover:underline hover:text-[#c45500]">Conditions of Use</a> and <a href="#" className="text-[#0066c0] hover:underline hover:text-[#c45500]">Privacy Notice</a>.
        </p>

        <div className="mt-6 pt-4 border-t border-[#e7e7e7] text-[13px]">
          Already have an account? <Link href={redirectTo ? `/login?redirect=${encodeURIComponent(redirectTo)}` : '/login'} className="text-[#0066c0] hover:underline hover:text-[#c45500]">Sign in <span className="font-serif">›</span></Link>
        </div>
      </div>
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="min-h-[70vh]" />}>
      <SignupInner />
    </Suspense>
  );
}
