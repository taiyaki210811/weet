"use client";

import { useState, type FormEvent } from "react";
import { AmbientBackground } from "./AmbientBackground";
import { uiSounds } from "@/lib/uiSounds";

type EmailSubmitPayload = {
  email: string;
  password: string;
  isSignUp: boolean;
};

type Props = {
  appName: string;
  eyebrow?: string;
  description?: string;
  brandEmoji?: string;
  termsLabel?: string;
  onGoogleLogin?: () => Promise<void>;
  onEmailSubmit: (payload: EmailSubmitPayload) => Promise<string | void>;
};

export function AuthScreenTemplate({
  appName,
  eyebrow = "SHIMRE アカウント共通",
  description = "好きなことを、あなたらしくシェアしよう。",
  brandEmoji = "☁️",
  termsLabel = "18歳以上であり、利用規約に同意します。",
  onGoogleLogin,
  onEmailSubmit,
}: Props) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [infoMessage, setInfoMessage] = useState("");

  async function handleGoogle() {
    if (!onGoogleLogin) return;
    uiSounds.playPop();
    setErrorMessage("");
    setInfoMessage("");
    setGoogleLoading(true);
    try {
      await onGoogleLogin();
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : "Google ログインに失敗しました。");
      setGoogleLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    uiSounds.playPop();
    setErrorMessage("");
    setInfoMessage("");

    if (isSignUp && !agreedTerms) {
      setErrorMessage("利用規約への同意が必要です。");
      return;
    }

    setLoading(true);
    try {
      const info = await onEmailSubmit({ email, password, isSignUp });
      if (info) setInfoMessage(info);
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : "認証に失敗しました。");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AmbientBackground variant="auth">
      <section className="glass-panel auth-card">
        <div className="brand-mark" aria-hidden="true">{brandEmoji}</div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="wordmark">{appName}</h1>
        {description && <p className="auth-description">{description}</p>}

        {onGoogleLogin && (
          <>
            <button
              type="button"
              className="soft-button google-button"
              onClick={handleGoogle}
              disabled={loading || googleLoading}
            >
              <span aria-hidden="true">G</span>
              {googleLoading ? "Google に接続中..." : "Google で続ける"}
            </button>
            <div className="divider"><span>またはメールアドレスで</span></div>
          </>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          <label>
            メールアドレス
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
            />
          </label>
          <label>
            パスワード
            <input
              type="password"
              autoComplete={isSignUp ? "new-password" : "current-password"}
              minLength={6}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="6文字以上"
            />
          </label>

          {isSignUp && (
            <label className="terms-check">
              <input
                type="checkbox"
                checked={agreedTerms}
                onChange={(event) => setAgreedTerms(event.target.checked)}
              />
              <span>{termsLabel}</span>
            </label>
          )}

          {errorMessage && <p className="message message-error" role="alert">{errorMessage}</p>}
          {infoMessage && <p className="message message-info" role="status">{infoMessage}</p>}

          <button className="soft-button primary-button" type="submit" disabled={loading || googleLoading}>
            {loading ? "処理中..." : isSignUp ? "アカウントを作成" : "ログイン"}
          </button>
        </form>

        <button
          type="button"
          className="text-button"
          style={{ marginTop: 20 }}
          onClick={() => {
            uiSounds.playPop();
            setIsSignUp((value) => !value);
            setErrorMessage("");
            setInfoMessage("");
          }}
        >
          {isSignUp ? "ログインはこちら" : "はじめての方はこちら（新規登録）"}
        </button>
      </section>
    </AmbientBackground>
  );
}
