import React from "react";
import { ShieldPlus } from "lucide-react";
export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <main className="min-h-screen bg-slate-100 grid place-items-center p-4">
      <div className="w-full max-w-md">
        <div className="flex items-center gap-2 font-bold tracking-tight text-2xl justify-center mb-6">
          <ShieldPlus className="text-red-600" />
          RescueAI
        </div>
        <section className="bg-white rounded-2xl shadow-sm border p-6 sm:p-9">
          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="text-slate-500 mb-6">{subtitle}</p>
          {children}
          <div className="mt-6 text-center text-sm text-slate-600">
            {footer}
          </div>
        </section>
      </div>
    </main>
  );
}
