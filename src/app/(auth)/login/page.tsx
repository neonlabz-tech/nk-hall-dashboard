"use client";

import * as React from "react";
import Image from "next/image";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export default function LoginPage() {
  const { showToast } = useToast();
  const [identifier, setIdentifier] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [error, setError] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      });

      const data = (await res.json()) as {
        user?: { name: string; role: string };
        defaultHref?: string;
        error?: string;
      };

      if (!res.ok) {
        setError(data.error || "Invalid email/username or password.");
        setLoading(false);
        return;
      }

      showToast(`Welcome back, ${data.user?.name}!`, "success");
      const params = new URLSearchParams(window.location.search);
      const redirectTo = params.get("redirect");
      const safeRedirect =
        redirectTo && redirectTo.startsWith("/") && !redirectTo.startsWith("//")
          ? redirectTo
          : data.defaultHref || "/";
      window.location.assign(safeRedirect);
    } catch {
      setError("Network error. Please check your connection and try again.");
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#0B1D30] px-4 py-12">
      {/* Softly Blurred Wedding Hall Background Image (next/image) */}
      <Image
        src="/images/login-bg.jpg"
        alt="NK Wedding Hall Interior"
        fill
        priority
        sizes="100vw"
        className="pointer-events-none object-cover scale-105 blur-[5px] brightness-[0.65]"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0B1D30]/60 via-[#0B1D30]/45 to-[#0B1D30]/75" />

      {/* Top-Left Brand Logo */}
      <div className="absolute top-6 left-6 z-10 flex items-center gap-3">
        <div className="rounded-xl bg-white p-1 shadow-sm ring-1 ring-[#C8A24E]/50">
          <Image
            src="/images/nk-logo.png"
            alt="NK Function Hall"
            width={40}
            height={40}
            priority
            className="h-10 w-10 rounded-lg object-contain"
          />
        </div>
        <div>
          <span className="block text-sm font-semibold tracking-wide text-white">
            NK Function Hall
          </span>
          <span className="block text-[10px] font-medium tracking-wider text-[#C8A24E] uppercase">
            Admin Portal
          </span>
        </div>
      </div>

      {/* Clean Centered Login Card */}
      <div className="relative z-10 w-full max-w-sm rounded-2xl border border-white/15 bg-white p-8 shadow-[0_24px_70px_-15px_rgba(0,0,0,0.45)]">
        <div className="mb-6">
          <h1 className="text-xl font-bold tracking-tight text-[#0F2942]">
            Sign In
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Enter your email or username and password.
          </p>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="identifier"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Email or Username
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="identifier"
                type="text"
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="name@nkweddinghall.com"
                className="h-10 w-full rounded-lg border border-slate-300 bg-slate-50/70 pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F2942] focus:bg-white focus:ring-2 focus:ring-[#0F2942]/10 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="h-10 w-full rounded-lg border border-slate-300 bg-slate-50/70 pr-10 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F2942] focus:bg-white focus:ring-2 focus:ring-[#0F2942]/10 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="md"
            className="mt-2 h-10 w-full rounded-lg text-sm font-semibold"
            disabled={loading}
          >
            {loading ? "Signing in..." : "Sign In"}
          </Button>
        </form>
      </div>

      {/* Subtle Bottom Footer */}
      <p className="absolute bottom-5 z-10 text-center text-xs text-slate-400">
        NK Wedding Hall Platform &bull; &copy; {new Date().getFullYear()}
      </p>
    </div>
  );
}
