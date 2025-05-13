"use client";
import Link from 'next/link';

const navLinks = [
  { href: '/news', label: 'News' },
  { href: '/presidents', label: 'Presidents' },
  { href: '/discussions', label: 'Discussions' },
];

export function TopNav() {
  return (
    <header className="sticky top-0 z-50 w-full bg-background border-b border-border flex items-center justify-between px-6 py-3 shadow-sm">
      <Link href="/" className="text-2xl font-bold text-primary">
        Politix
      </Link>
      <nav className="flex gap-6">
        {navLinks.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="text-foreground hover:text-primary font-medium transition-colors"
          >
            {link.label}
          </Link>
        ))}
      </nav>
    </header>
  );
} 