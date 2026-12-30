import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Loader2, ShieldCheck } from "lucide-react";
import { useAuth } from "../../context/AuthContext";

export default function AdminLogin() {
  const { login, logout, user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ email: "", password: "" });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (authLoading) return null;
  // Only an admin session leaves this page. A donor/NGO signing in here is rejected below
  // (we must not bounce them to /dashboard before the role check has finished).
  if (user?.role === "ADMIN") {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const result = await login({
        email: form.email.trim(),
        password: form.password,
      });

      if (result.user.role !== "ADMIN") {
        try {
          await logout();
        } catch (logoutError) {
          console.error("Logout after non-admin login failed:", logoutError);
        }

        setError("This sign-in page is restricted to platform administrators. Donor and NGO accounts sign in at /login.");
        setForm((current) => ({ ...current, password: "" }));
        return;
      }

      const from = location.state?.from?.pathname;
      const destination = from && from.startsWith("/admin") ? from : "/admin";
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err.message || "Unable to sign in.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-forest px-5 py-8 text-white">
      <div className="mx-auto w-full max-w-md">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-white/70 transition hover:text-white"
        >
          <ArrowLeft size={16} />
          Back to SevaSphere
        </Link>
      </div>

      <main className="mx-auto my-8 w-full max-w-md">
        <div className="rounded-3xl border border-white/15 bg-white p-7 text-charcoal shadow-2xl sm:p-9">
          <div className="mb-7 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-forest text-gold">
              <ShieldCheck size={28} />
            </div>

            <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-dark">
              Platform Administration
            </p>

            <h1 className="mt-2 text-3xl font-bold text-forest">
              Admin sign-in
            </h1>

            <p className="mt-2 text-sm text-[#5E6460]">
              Authorized SevaSphere administrators only.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-xl bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="admin-email"
                className="mb-2 block text-sm font-semibold text-charcoal"
              >
                Admin email
              </label>

              <input
                id="admin-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                autoComplete="email"
                required
                placeholder="admin@sevasphere.org"
                className="w-full rounded-xl border border-border px-4 py-3 outline-none focus:border-forest focus:ring-2 focus:ring-forest/10"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="mb-2 block text-sm font-semibold text-charcoal"
              >
                Password
              </label>

              <input
                id="admin-password"
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                autoComplete="current-password"
                required
                placeholder="Enter your password"
                className="w-full rounded-xl border border-border px-4 py-3 outline-none focus:border-forest focus:ring-2 focus:ring-forest/10"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-forest px-5 py-3.5 font-semibold text-white transition hover:bg-[#07372B] disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Signing in...
                </>
              ) : (
                "Sign in to admin portal"
              )}
            </button>
          </form>
        </div>
      </main>

      <p className="text-center text-xs text-white/50">
        Donor and partner NGO accounts sign in at{" "}
        <Link to="/login" className="underline hover:text-white">
          /login
        </Link>
        .
      </p>
    </div>
  );
}
