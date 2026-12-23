"use client";

import { useState, type FormEvent } from "react";
import { RemoMascot } from "@/components/cloud-ui";
import { supabase } from "@/lib/supabase";
import { uiSounds } from "@/lib/uiSounds";
import { preflightModeration } from "@/lib/moderationClient";

type Props = {
  onSuccess: () => void;
};

function translateAuthError(message: string): string {
  if (message.includes("Invalid login credentials")) {
    return "メールアドレスまたはパスワードが正しくありません。";
  }
  if (message.includes("Email not confirmed")) {
    return "メールアドレスの確認が完了していません。受信トレイ（Supabase Auth）のリンクを押してください。";
  }
  if (message.includes("User already registered")) {
    return "このメールアドレスはすでに登録されています。ログイン画面から進んでください。";
  }
  return message;
}

export function AuthGate({ onSuccess }: Props) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [infoMessage, setInfoMessage] = useState("");

  async function handleGoogleLogin() {
    uiSounds.playPop();
    setErrorMessage("");
    setInfoMessage("");
    setGoogleLoading(true);

    try {
      await preflightModeration("oauth");
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/` },
      });
      if (error) throw error;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Google ログインに失敗しました。";
      setErrorMessage(translateAuthError(message));
      setGoogleLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    uiSounds.playPop();
    setErrorMessage("");
    setInfoMessage("");

    if (isSignUp && !agreedTerms) {
      setErrorMessage("利用規約および18歳以上であることに同意してください。");
      return;
    }

    setLoading(true);
    try {
      await preflightModeration(isSignUp ? "signup" : "login");
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        if (data.session) {
          onSuccess();
        } else {
          setInfoMessage(
            "確認メールを送信しました！差出人「Supabase Auth」から届く英語メール内のリンク（Confirm email address）を押すと登録が完了します。"
          );
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        onSuccess();
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "認証エラーが発生しました。";
      setErrorMessage(translateAuthError(message));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-shell">
      <div className="ambient ambient-pink" />
      <div className="ambient ambient-blue" />
      <section className="glass-panel auth-card">
        <div className="brand-remo" aria-hidden="true">
          <RemoMascot width={112} emotion="neutral" />
        </div>
        <p className="eyebrow">SHIMRE アカウント共通</p>
        <h1 className="wordmark">WEET</h1>
        <p className="auth-description">相手にはメアドもカメラ映像も一切公開されません</p>

        <p className="setup-hint">不正利用対策のため、ブラウザー識別子を使用します。</p>

        <button
          type="button"
          className="soft-button google-button"
          onClick={handleGoogleLogin}
          disabled={loading || googleLoading}
        >
          <span aria-hidden="true">G</span>
          {googleLoading ? "Google に接続中..." : "Google で続ける"}
        </button>

        <div className="divider"><span>またはメールアドレスで</span></div>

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
              <span>
                18歳以上であり、暴言・迷惑行為を行わないこと（違反時のアカウント停止）に同意します。
              </span>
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
    </main>
  );
}
