import { Fragment } from "react";
import Image from "next/image";
import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { UserMenu } from "@/components/auth/UserMenu";
import { MobileNav } from "@/components/layout/MobileNav";
import { features } from "@/lib/features";

const navLinks = [
  { href: "/strategies", label: "Strategies" },
  { href: "/learn", label: "Learn" },
  { href: "/calculator/iron-condor", label: "Iron Condor" },
  { href: "/calculator/bull-call-spread", label: "Spreads" },
  { href: "/calculator/covered-call", label: "Covered Call" },
  ...(features.portfolio ? [{ href: "/portfolio", label: "Portfolio" }] : []),
  ...(features.pricing ? [{ href: "/pricing", label: "Pricing" }] : []),
];

export function Header() {
  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex h-12 max-w-7xl items-center justify-between px-4">
        <Link href="/" className="flex items-center">
          <Image
            src="/logo-light.svg"
            alt="optionerd"
            width={140}
            height={22}
            className="block dark:hidden"
            style={{ height: "auto" }}
            priority
          />
          <Image
            src="/logo-dark.svg"
            alt="optionerd"
            width={140}
            height={22}
            className="hidden dark:block"
            style={{ height: "auto" }}
            priority
          />
        </Link>
        <nav className="hidden lg:flex items-center gap-4 font-mono text-sm text-muted-foreground">
          {navLinks.map((link) => (
            <Fragment key={link.href}>
              <Link href={link.href} className="hover:text-foreground transition-colors">
                {link.label}
              </Link>
              <span className="h-4 w-px bg-border" />
            </Fragment>
          ))}
          <ThemeToggle />
          <span className="h-4 w-px bg-border" />
          <UserMenu />
        </nav>
        <div className="flex lg:hidden items-center gap-3">
          <UserMenu />
          <ThemeToggle />
          <MobileNav />
        </div>
      </div>
    </header>
  );
}
