'use client';

import Link from 'next/link';

export default function Footer() {
  return (
    <footer>
      {/* Back to top */}
      <button
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        className="w-full bg-[#37475A] hover:bg-[#485769] text-white text-[13px] py-3 text-center"
      >
        Back to top
      </button>

      {/* Main Footer Links */}
      <div className="bg-[#232F3E] text-white">
        <div className="max-w-[1200px] mx-auto px-6 py-10 grid grid-cols-2 md:grid-cols-4 gap-8">
          {/* Column 1 */}
          <div>
            <h3 className="text-[15px] font-bold mb-3">Get to Know Us</h3>
            <ul className="space-y-2 text-[13px] text-gray-300">
              <li><Link href="/" className="hover:underline">About Amazon</Link></li>
              <li><Link href="/" className="hover:underline">Careers</Link></li>
              <li><Link href="/" className="hover:underline">Press Releases</Link></li>
              <li><Link href="/" className="hover:underline">Amazon Science</Link></li>
            </ul>
          </div>

          {/* Column 2 */}
          <div>
            <h3 className="text-[15px] font-bold mb-3">SmartCart AI Features</h3>
            <ul className="space-y-2 text-[13px] text-gray-300">
              <li><Link href="/" className="hover:underline">Goal-Centric Shopping</Link></li>
              <li><Link href="/" className="hover:underline">Visual Search</Link></li>
              <li><Link href="/" className="hover:underline">Smart Comparison</Link></li>
              <li><Link href="/squad-cart" className="hover:underline">Squad Carts</Link></li>
            </ul>
          </div>

          {/* Column 3 */}
          <div>
            <h3 className="text-[15px] font-bold mb-3">Make Money with Us</h3>
            <ul className="space-y-2 text-[13px] text-gray-300">
              <li><Link href="/" className="hover:underline">Sell on Amazon</Link></li>
              <li><Link href="/" className="hover:underline">Sell under Amazon Accelerator</Link></li>
              <li><Link href="/" className="hover:underline">Protect and Build Your Brand</Link></li>
              <li><Link href="/" className="hover:underline">Amazon Global Selling</Link></li>
            </ul>
          </div>

          {/* Column 4 */}
          <div>
            <h3 className="text-[15px] font-bold mb-3">Let Us Help You</h3>
            <ul className="space-y-2 text-[13px] text-gray-300">
              <li><Link href="/" className="hover:underline">Your Account</Link></li>
              <li><Link href="/" className="hover:underline">Returns Centre</Link></li>
              <li><Link href="/" className="hover:underline">100% Purchase Protection</Link></li>
              <li><Link href="/" className="hover:underline">Help</Link></li>
            </ul>
          </div>
        </div>

        {/* Divider */}
        <div className="border-t border-gray-600"></div>

        {/* Bottom Footer */}
        <div className="max-w-[1200px] mx-auto px-6 py-6 flex flex-col items-center gap-3">
          <Link href="/" className="text-[20px] font-extrabold tracking-tight">
            amazon<span className="text-[#FF9900] text-[9px] align-top">.in</span>
          </Link>
          <div className="text-[11px] text-gray-400 text-center">
            © 2026, Amazon SmartCart AI — Hackathon Project. Built with Gemini AI & Next.js
          </div>
        </div>
      </div>
    </footer>
  );
}
