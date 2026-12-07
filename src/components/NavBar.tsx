'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LayoutDashboard, LogOut, Trophy, UserRound, Swords } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export default function NavBar({ username }: { username: string }) {
  const pathname = usePathname();
  const router = useRouter();

  const links = [
    { href: '/', label: 'Command center', short: 'Home', icon: LayoutDashboard, active: pathname === '/' },
    { href: '/leaderboard', label: 'Arena', short: 'Arena', icon: Trophy, active: pathname.startsWith('/leaderboard') },
    { href: `/player/${username}`, label: 'My profile', short: 'Profile', icon: UserRound, active: pathname === `/player/${username}` },
  ];

  async function signOut() {
    await createClient().auth.signOut();
    router.push('/login');
    router.refresh();
  }

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-white/5 bg-zinc-950/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2 font-display text-lg font-semibold tracking-tight">
            <Swords size={20} className="text-indigo-300" />
            Ascend
          </Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {links.map(({ href, label, icon: Icon, active }) => (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm transition-colors ${active ? 'bg-white/10 text-white' : 'text-zinc-400 hover:text-white'}`}
              >
                <Icon size={16} />
                {label}
              </Link>
            ))}
          </nav>
          <button onClick={signOut} className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-zinc-400 transition-colors hover:text-white">
            <LogOut size={16} />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </header>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-white/5 bg-zinc-950/90 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        {links.map(({ href, short, icon: Icon, active }) => (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={`flex flex-col items-center gap-1 py-2.5 text-xs ${active ? 'text-indigo-300' : 'text-zinc-500'}`}
          >
            <Icon size={20} />
            {short}
          </Link>
        ))}
      </nav>
    </>
  );
}
