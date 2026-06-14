'use client';

import Link from 'next/link';

const FOOTER_COLUMNS = [
  {
    title: 'Get to Know Us',
    links: [
      { label: 'About SmartCart AI', href: '/' },
      { label: 'How It Works', href: '/' },
      { label: 'Careers', href: '/' },
      { label: 'Press Releases', href: '/' },
    ],
  },
  {
    title: 'Connect with Us',
    links: [
      { label: 'Facebook', href: '/' },
      { label: 'Twitter', href: '/' },
      { label: 'Instagram', href: '/' },
      { label: 'LinkedIn', href: '/' },
    ],
  },
  {
    title: 'Make Money with Us',
    links: [
      { label: 'Sell on Amazon', href: '/' },
      { label: 'Amazon Accelerator', href: '/' },
      { label: 'Protect & Build Your Brand', href: '/' },
      { label: 'Amazon Global Selling', href: '/' },
    ],
  },
  {
    title: 'Let Us Help You',
    links: [
      { label: 'Your Account', href: '/orders' },
      { label: 'Your Orders', href: '/orders' },
      { label: 'Your Addresses', href: '/addresses' },
      { label: 'Your SmartCarts', href: '/my-carts' },
      { label: 'Help', href: '/' },
    ],
  },
];

const LEGAL_LINKS = [
  { label: 'Conditions of Use', href: '/' },
  { label: 'Privacy Notice', href: '/' },
  { label: 'Interest-Based Ads', href: '/' },
];

const SUB_BRANDS = [
  { name: 'AbeBooks', desc: 'Books, art\n& collectibles' },
  { name: 'Amazon Web Services', desc: 'Scalable Cloud\nComputing Services' },
  { name: 'Audible', desc: 'Download\nAudio Books' },
  { name: 'IMDb', desc: 'Movies, TV\n& Celebrities' },
  { name: 'Shopbop', desc: 'Designer\nFashion Brands' },
  { name: 'Amazon Business', desc: 'Everything For\nYour Business' },
  { name: 'Amazon Music', desc: 'Stream millions\nof songs' },
  { name: 'Prime Now', desc: 'Fast, FREE delivery\non everyday items' },
];

export default function Footer() {
  return (
    <footer className="mt-auto">
      {/* Back to top */}
      <button
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        className="w-full bg-[#37475A] hover:bg-[#485769] text-white text-[13px] py-3.5 text-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF9900] focus-visible:ring-inset"
        aria-label="Back to top"
      >
        Back to top
      </button>

      {/* Main footer band */}
      <div className="bg-[#232F3E] text-white">
        <div className="max-w-[1000px] mx-auto px-6 py-10 grid grid-cols-2 md:grid-cols-4 gap-x-8 gap-y-8">
          {FOOTER_COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h3 className="text-[16px] font-bold mb-3">{col.title}</h3>
              <ul className="space-y-2.5 text-[13px] text-[#DDD]">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link href={link.href} className="hover:underline focus:outline-none focus-visible:underline">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>

      {/* Brand + language / region row */}
      <div className="bg-[#131A22] text-white border-t border-[#3A4553]">
        <div className="max-w-[1000px] mx-auto px-6 py-7 flex flex-col items-center gap-5">
          <Link href="/" className="text-[22px] font-extrabold tracking-tight leading-none" aria-label="SmartCart AI home">
            amazon<span className="text-[#FF9900] text-[10px] align-top">.in</span>
          </Link>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <span className="flex items-center gap-2 border border-[#848688] rounded-md px-3 py-1.5 text-[13px] text-white hover:border-white cursor-pointer transition-colors">
              <span className="text-[#848688]">🌐</span> English
              <span className="text-[#848688] text-[10px] leading-none flex flex-col -space-y-1">▲<span>▼</span></span>
            </span>
            <span className="flex items-center gap-2 border border-[#848688] rounded-md px-3 py-1.5 text-[13px] text-white hover:border-white cursor-pointer transition-colors">
              🇮🇳 India
            </span>
            <span className="flex items-center gap-1.5 bg-[#232F3E] border border-[#FF9900]/40 rounded-md px-3 py-1.5 text-[12px] text-[#FF9900] font-medium">
              ✨ SmartCart AI · HackOn
            </span>
          </div>
        </div>
      </div>

      {/* Secondary sub-brand grid */}
      <div className="bg-[#131A22] text-[#DDD] border-t border-[#3A4553]">
        <div className="max-w-[1000px] mx-auto px-6 py-8 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-x-6 gap-y-6">
          {SUB_BRANDS.map((brand) => (
            <Link
              key={brand.name}
              href="/"
              className="group text-center sm:text-left focus:outline-none"
            >
              <div className="text-[13px] font-bold text-white group-hover:underline">{brand.name}</div>
              <div className="text-[11px] text-[#999] leading-tight whitespace-pre-line mt-0.5">{brand.desc}</div>
            </Link>
          ))}
        </div>
      </div>

      {/* Bottom legal strip */}
      <div className="bg-[#0F1111] text-white">
        <div className="max-w-[1000px] mx-auto px-6 py-7 flex flex-col items-center gap-3">
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[11px] text-[#DDD]">
            {LEGAL_LINKS.map((link) => (
              <Link key={link.label} href={link.href} className="hover:underline focus:outline-none focus-visible:underline">
                {link.label}
              </Link>
            ))}
          </div>
          <div className="text-[11px] text-[#999] text-center">
            © 2026, Amazon SmartCart AI — Hackathon Project. Built with Gemini AI &amp; Next.js
          </div>
        </div>
      </div>
    </footer>
  );
}
