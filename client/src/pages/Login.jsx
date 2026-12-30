
import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Heart, Loader2, HandHeart, Building2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import Navbar from "../components/layout/Navbar";

const DEMO_ACCOUNTS = {
    DONOR: { email: "donor@sevakarma.demo", password: "Donor@12345" },
    NGO: { email: "ngo@sevakarma.demo", password: "NGO@12345" },
};

export default function Login() {
    const { login, logout, user, loading: authLoading } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const [role, setRole] = useState("DONOR");
    const [form, setForm] = useState({ email: "", password: "" });
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");

    if (authLoading) return null;
    if (user) return <Navigate to="/dashboard" replace />;

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError("");
        setSubmitting(true);

        try {
            const result = await login({
                email: form.email.trim(),
                password: form.password,
            });

            if (result.user.role !== role) {
                try {
                    await logout();
                } catch (logoutError) {
                    console.error("Logout after role mismatch failed:", logoutError);
                }

                if (result.user.role === "ADMIN") {
                    setError("Administrator accounts must sign in through the dedicated admin portal.");
                } else {
                    setError(
                        `This account is registered as ${{ DONOR: "Donor", NGO: "Partner NGO" }[result.user.role]}. Please select the matching account type.`
                    );
                }
                return;
            }

            const destination = location.state?.from?.pathname || "/dashboard";
            navigate(destination, { replace: true });
        } catch (err) {
            setError(err.message || "Unable to log in.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#F7F8F6]">
            <Navbar />

            <main className="flex min-h-[calc(100vh-80px)] items-center justify-center px-5 py-12">
                <div className="w-full max-w-md rounded-3xl border border-[#E4E6E3] bg-white p-7 shadow-sm sm:p-9">
                    <div className="mb-7 text-center">
                        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#094C3B] text-white">
                            <Heart size={27} />
                        </div>

                        <h1 className="text-3xl font-bold text-[#094C3B]">
                            Welcome back
                        </h1>

                        <p className="mt-2 text-sm text-[#5E6460]">
                            Log in to continue your SevaSphere journey.
                        </p>
                    </div>

                    <div className="mb-6 grid grid-cols-2 gap-2 rounded-xl bg-[#F4F6F4] p-1.5">
                        <button
                            type="button"
                            onClick={() => {
                                setRole("DONOR");
                                setError("");
                            }}
                            className={`flex items-center justify-center gap-2 rounded-lg py-3 text-sm font-semibold transition ${role === "DONOR"
                                ? "bg-forest text-white shadow-sm"
                                : "text-[#5E6460] hover:text-forest"
                                }`}
                        >
                            <HandHeart size={18} />
                            Donor
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                setRole("NGO");
                                setError("");
                            }}
                            className={`flex items-center justify-center gap-2 rounded-lg py-3 text-sm font-semibold transition ${role === "NGO"
                                ? "bg-forest text-white shadow-sm"
                                : "text-[#5E6460] hover:text-forest"
                                }`}
                        >
                            <Building2 size={18} />
                            Partner NGO
                        </button>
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
                                htmlFor="email"
                                className="mb-2 block text-sm font-semibold"
                            >
                                Email address
                            </label>

                            <input
                                id="email"
                                type="email"
                                value={form.email}
                                onChange={(e) =>
                                    setForm({ ...form, email: e.target.value })
                                }
                                autoComplete="email"
                                required
                                placeholder="you@example.com"
                                className="w-full rounded-xl border border-[#E4E6E3] px-4 py-3 outline-none focus:border-[#094C3B] focus:ring-2 focus:ring-[#094C3B]/10"
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="password"
                                className="mb-2 block text-sm font-semibold"
                            >
                                Password
                            </label>

                            <input
                                id="password"
                                type="password"
                                value={form.password}
                                onChange={(e) =>
                                    setForm({ ...form, password: e.target.value })
                                }
                                autoComplete="current-password"
                                required
                                placeholder="Enter your password"
                                className="w-full rounded-xl border border-[#E4E6E3] px-4 py-3 outline-none focus:border-[#094C3B] focus:ring-2 focus:ring-[#094C3B]/10"
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={submitting}
                            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#094C3B] px-5 py-3.5 font-semibold text-white transition hover:bg-[#07372B] disabled:opacity-60"
                        >
                            {submitting ? (
                                <>
                                    <Loader2 className="h-5 w-5 animate-spin" />
                                    Logging in...
                                </>
                            ) : (
                                "Log in"
                            )}
                        </button>
                    </form>

                    <div className="mt-5 rounded-2xl border border-border bg-ivory p-3.5 text-center">
                        <p className="text-xs font-medium text-[#5E6460]">
                            Exploring the demo? Quick-fill a sample account:
                        </p>
                        <div className="mt-2.5 flex justify-center gap-2">
                            <button
                                type="button"
                                onClick={() => {
                                    setRole("DONOR");
                                    setForm(DEMO_ACCOUNTS.DONOR);
                                    setError("");
                                }}
                                className="rounded-full border border-border bg-white px-3 py-1 text-xs font-semibold text-forest transition hover:bg-sage"
                            >
                                Demo Donor
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setRole("NGO");
                                    setForm(DEMO_ACCOUNTS.NGO);
                                    setError("");
                                }}
                                className="rounded-full border border-border bg-white px-3 py-1 text-xs font-semibold text-forest transition hover:bg-sage"
                            >
                                Demo NGO
                            </button>
                        </div>
                    </div>

                    <p className="mt-6 text-center text-sm text-[#5E6460]">
                        Don't have an account?{" "}
                        <Link
                            to="/signup"
                            className="font-semibold text-[#094C3B] hover:underline"
                        >
                            Sign up
                        </Link>
                    </p>
                </div>
            </main>
        </div>
    );
}
