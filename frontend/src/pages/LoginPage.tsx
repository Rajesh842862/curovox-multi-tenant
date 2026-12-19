import {
  ArrowRightOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  LockOutlined,
  MailOutlined,
  SafetyCertificateOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { Alert, Button, Form, Input, Typography } from "antd";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  clearLoginRateLimitExpiry,
  readLoginRateLimitExpiry,
  retryAfterToExpiry,
  saveLoginRateLimitExpiry,
} from "../auth/loginRateLimit";
import ClientLoginSlider from "../components/ClientLoginSlider";
import NavBar from "../components/NavBar";
import { useSession } from "../context/SessionContext";

type LoginMode = "super_admin" | "client";

interface LoginFields {
  email: string;
  password: string;
  clientCode?: string;
}

interface LoginPageProps {
  mode: LoginMode;
}

export default function LoginPage({ mode }: LoginPageProps) {
  const { identity, login, sessionRestoreError } = useSession();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [rateLimitExpiresAt, setRateLimitExpiresAt] = useState<number | null>(() => readLoginRateLimitExpiry());
  const [currentTime, setCurrentTime] = useState(() => Date.now());
  const remainingSeconds =
    rateLimitExpiresAt === null ? 0 : Math.max(0, Math.ceil((rateLimitExpiresAt - currentTime) / 1000));

  useEffect(() => {
    if (rateLimitExpiresAt === null) return;
    const updateCountdown = () => {
      const now = Date.now();
      setCurrentTime(now);
      if (rateLimitExpiresAt <= now) {
        clearLoginRateLimitExpiry();
        setRateLimitExpiresAt(null);
        setError("");
      }
    };
    updateCountdown();
    const timer = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(timer);
  }, [rateLimitExpiresAt]);

  useEffect(() => {
    if (identity) navigate(identity.role === "super_admin" ? "/admin" : "/", { replace: true });
  }, [identity, navigate]);

  if (identity) return null;

  const submit = async (values: LoginFields) => {
    setError("");
    setLoading(true);
    try {
      await login({ ...values, mode });
      navigate(mode === "super_admin" ? "/admin" : "/", { replace: true });
    } catch (loginError) {
      const failedLogin = loginError as Error & { status?: number; retryAfter?: string | null };
      if (failedLogin.status === 429) {
        const expiresAt = retryAfterToExpiry(failedLogin.retryAfter ?? null);
        if (expiresAt !== null) {
          saveLoginRateLimitExpiry(expiresAt);
          setCurrentTime(Date.now());
          setRateLimitExpiresAt(expiresAt);
          setError("");
        } else {
          setError(failedLogin.message);
        }
      } else {
        setError(loginError instanceof Error ? loginError.message : "Unable to sign in.");
      }
    } finally {
      setLoading(false);
    }
  };

  const formatRetryTime = (expiresAt: number): string =>
    new Intl.DateTimeFormat("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    }).format(new Date(expiresAt));

  const formatRemainingTime = (seconds: number): string =>
    `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

  const rateLimitMessage =
    rateLimitExpiresAt !== null ? (
      <span>
        Too many login attempts.
        <br />
        <strong>Try again at {formatRetryTime(rateLimitExpiresAt)}</strong>
        <br />
        Time remaining: <strong>{formatRemainingTime(remainingSeconds)}</strong>
      </span>
    ) : null;

  const loginSection = (
    <section className={`auth-card${mode === "client" ? " auth-card--client" : ""}`} aria-labelledby="login-title">
      <div className={mode === "client" ? "client-login-card" : undefined}>
        {mode === "client" && (
          <div className="client-login-intro">
            <p className="client-login-kicker">CLIENT PORTAL</p>
            <Typography.Title id="login-title" level={2}>
              Welcome back.
            </Typography.Title>
            <p className="client-login-supporting-text">Sign in to your Curovox workspace.</p>
          </div>
        )}
        {mode === "super_admin" && (
          <div className="auth-heading">
            <Typography.Title id="login-title" level={2}>
              Super Admin Login
            </Typography.Title>
          </div>
        )}
        <Form<LoginFields>
          layout="vertical"
          requiredMark={false}
          onFinish={submit}
          autoComplete="on"
          className="auth-form"
        >
          {mode === "client" && (
            <Form.Item
              label="Client code"
              name="clientCode"
              rules={[{ required: true, message: "Enter your client code." }]}
            >
              <Input prefix={<SafetyCertificateOutlined />} placeholder="e.g. CUROVOX-01" autoComplete="organization" />
            </Form.Item>
          )}
          <Form.Item
            label="Email address"
            name="email"
            rules={[
              { required: true, message: "Enter your email address." },
              { type: "email", message: "Enter a valid email address." },
            ]}
          >
            <Input prefix={<MailOutlined />} placeholder="name@hospital.org" autoComplete="username" />
          </Form.Item>
          <Form.Item label="Password" name="password" rules={[{ required: true, message: "Enter your password." }]}>
            <Input.Password
              prefix={<LockOutlined />}
              placeholder="Enter your password"
              autoComplete="current-password"
              iconRender={(visible) => (
                <span aria-label={visible ? "Hide password" : "Show password"}>
                  {visible ? <EyeOutlined /> : <EyeInvisibleOutlined />}
                </span>
              )}
            />
          </Form.Item>
          <Button
            className={mode === "client" ? "client-login-submit" : undefined}
            htmlType="submit"
            type="primary"
            block
            size="large"
            loading={loading || rateLimitExpiresAt !== null}
            disabled={rateLimitExpiresAt !== null}
            icon={mode === "client" ? <ArrowRightOutlined /> : <UserOutlined />}
            iconPlacement={mode === "client" ? "end" : "start"}
          >
            {mode === "client" ? "Sign in" : "Sign in"}
          </Button>
        </Form>
        {(error || rateLimitMessage || sessionRestoreError) && (
          <Alert
            showIcon
            type="error"
            title={rateLimitMessage ?? (error || sessionRestoreError)}
            className="auth-error"
          />
        )}
        {mode === "client" && (
          <div className="client-login-meta">
            <p className="client-login-authorized">
              <SafetyCertificateOutlined aria-hidden="true" />
              Authorized access only
            </p>
          </div>
        )}
      </div>
      {mode === "client" && <p className="client-login-copyright">© {new Date().getFullYear()} Curovox</p>}
    </section>
  );

  return (
    <div className={`auth-shell${mode === "client" ? " auth-shell--client" : ""}`}>
      <NavBar />
      <main className={`auth-main${mode === "client" ? " auth-main--client" : ""}`}>
        {mode === "client" ? (
          <div className="client-login-workspace">
            <ClientLoginSlider />
            {loginSection}
          </div>
        ) : (
          loginSection
        )}
      </main>
    </div>
  );
}
