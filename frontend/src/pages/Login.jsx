import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { Eye, EyeOff, TrendingUp, Zap, ShieldCheck, UserPlus, LogIn } from "lucide-react";

export default function Login() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState("login"); // "login" | "register"
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [slowWake, setSlowWake] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!loading) {
      setSlowWake(false);
      return;
    }
    const timer = setTimeout(() => setSlowWake(true), 3000);
    return () => clearTimeout(timer);
  }, [loading]);

  const isRegister = mode === "register";

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const cleanUser = username.trim();
    const cleanPass = password.trim();

    if (isRegister) {
      if (!/^[a-zA-Z0-9_-]{3,40}$/.test(cleanUser)) {
        setError("Username must be 3–40 characters (letters, numbers, _ or -).");
        return;
      }
      if (cleanPass.length < 6) {
        setError("Password must be at least 6 characters long.");
        return;
      }
      if (cleanPass !== confirmPassword.trim()) {
        setError("Passwords do not match.");
        return;
      }
    }

    setLoading(true);
    try {
      if (isRegister) {
        await register({
          username: cleanUser,
          password: cleanPass,
          displayName: displayName.trim(),
          email: email.trim(),
        });
      } else {
        await login(cleanUser, cleanPass);
      }
    } catch (err) {
      const isTimeout = err?.code === "ECONNABORTED" || /timeout/i.test(err?.message || "");
      setError(
        isTimeout
          ? "Cloud server is still waking up from sleep. Please click Sign In once more."
          : err?.response?.data?.message || err?.message || (isRegister ? "Registration failed." : "Login failed. Please try again.")
      );
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = () => {
    switchMode("login");
    setUsername("demo-user");
    setPassword("finsight2026");
  };

  return (
    <div className="login-root">
      {/* ── Animated grid background ── */}
      <div className="login-bg">
        <div className="login-grid" />
        <div className="login-glow glow-1" />
        <div className="login-glow glow-2" />
      </div>

      {/* ── Floating ticker bar ── */}
      <div className="login-ticker">
        <div className="login-ticker-inner">
          {["RELIANCE +0.54%","TCS +0.42%","INFY -0.38%","HDFCBANK +0.62%","ICICIBANK +0.78%",
            "SBIN +1.22%","BHARTIARTL +1.84%","TATAMOTORS +1.82%","SUNPHARMA +0.52%","ONGC +1.42%",
            "COALINDIA +0.94%","WIPRO -0.22%","HCLTECH +0.85%","TITAN +0.62%","ADANIENT +2.14%"].map((t, i) => (
            <span key={i} className={`login-tick ${t.includes("-") ? "neg" : "pos"}`}>{t}</span>
          ))}
        </div>
      </div>

      {/* ── Login / Register card ── */}
      <div className="login-card-wrap">
        <div className="login-card">

          {/* Logo */}
          <div className="login-logo">
            <div className="login-logo-mark">F</div>
            <div>
              <div className="login-logo-name">FinSight</div>
              <div className="login-logo-sub">Global Market Intelligence</div>
            </div>
          </div>

          {/* Mode tabs */}
          <div className="login-mode-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={!isRegister}
              className={`login-mode-tab ${!isRegister ? "active" : ""}`}
              onClick={() => switchMode("login")}
            >
              <LogIn size={15} /> Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isRegister}
              className={`login-mode-tab ${isRegister ? "active" : ""}`}
              onClick={() => switchMode("register")}
            >
              <UserPlus size={15} /> Create Account
            </button>
          </div>

          {/* Headline */}
          <div className="login-headline">
            <h1>{isRegister ? "Create your account." : "Welcome back."}</h1>
            <p>
              {isRegister
                ? "Start paper trading Nifty 50 stocks with ₹10,00,000 virtual capital."
                : "Sign in to your investment intelligence platform."}
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="login-form">
            {isRegister && (
              <div className="login-row-2">
                <div className="login-field">
                  <label>Full Name</label>
                  <input
                    type="text"
                    placeholder="Aarav Sharma"
                    value={displayName}
                    onChange={e => setDisplayName(e.target.value)}
                    autoComplete="name"
                  />
                </div>
                <div className="login-field">
                  <label>Email (Optional)</label>
                  <input
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    autoComplete="email"
                  />
                </div>
              </div>
            )}

            <div className="login-field">
              <label>Username</label>
              <input
                type="text"
                placeholder={isRegister ? "e.g. aarav-trader" : "demo-user"}
                value={username}
                onChange={e => setUsername(e.target.value)}
                autoComplete="username"
                required
              />
            </div>

            {isRegister ? (
              <div className="login-row-2">
                <div className="login-field">
                  <label>Password</label>
                  <div className="login-password-wrap">
                    <input
                      type={showPass ? "text" : "password"}
                      placeholder="Min 6 chars"
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      autoComplete="new-password"
                      required
                    />
                    <button type="button" className="login-eye" onClick={() => setShowPass(p => !p)}>
                      {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </div>
                <div className="login-field">
                  <label>Confirm Password</label>
                  <input
                    type={showPass ? "text" : "password"}
                    placeholder="Re-enter"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                    required
                  />
                </div>
              </div>
            ) : (
              <div className="login-field">
                <label>Password</label>
                <div className="login-password-wrap">
                  <input
                    type={showPass ? "text" : "password"}
                    placeholder="••••••••••"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                  />
                  <button type="button" className="login-eye" onClick={() => setShowPass(p => !p)}>
                    {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
            )}

            {error && <div className="login-error">{error}</div>}

            <button type="submit" className="login-btn" disabled={loading}>
              {loading ? (
                <>
                  <span className="login-spinner" />
                  {slowWake && <span>Waking up server (~40s)...</span>}
                </>
              ) : isRegister ? (
                <><UserPlus size={18} /> Create Account & Start</>
              ) : (
                <><Zap size={18} /> Sign In to FinSight</>
              )}
            </button>
          </form>

          {/* Demo hint */}
          <div className="login-demo" onClick={fillDemo}>
            <ShieldCheck size={15} />
            <span>Demo: <b>demo-user</b> / <b>finsight2026</b> — click to fill</span>
          </div>

          {/* Feature pills */}
          <div className="login-pills">
            <span><TrendingUp size={13} /> Live Nifty 50</span>
            <span><Zap size={13} /> AI Scoring</span>
            <span><ShieldCheck size={13} /> Paper Trading</span>
          </div>
        </div>
      </div>
    </div>
  );
}
