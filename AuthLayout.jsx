import React from "react";
import { ShieldPlus } from "lucide-react";
import GoogleSignIn from "./GoogleSignIn";

export default function AuthLayout({
  icon: Icon = ShieldPlus,
  title,
  subtitle,
  children,
  footer,
  providers = false,
}) {
  return (
    <main className="account-page min-h-screen bg-white grid place-items-center px-4 py-10">
      <div className="w-full min-w-0 max-w-md">
        <header className="mb-10 text-center">
          <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-primary text-primary-foreground">
            <Icon size={28} aria-hidden="true" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          {subtitle && (
            <p className="mt-2 text-muted-foreground break-words">{subtitle}</p>
          )}
        </header>
        <section
          aria-label={title}
          className="rounded-2xl bg-card border p-5 sm:p-8 shadow-sm"
        >
          {providers && <GoogleSignIn />}
          {children}
        </section>
        {footer && (
          <div className="mt-6 text-center text-sm text-muted-foreground">
            {footer}
          </div>
        )}
      </div>
    </main>
  );
}
