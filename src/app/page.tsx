"use client";

import React, { useEffect, useRef, useState } from "react";
import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
import {
  ShieldCheck,
  Lock,
  Flame,
  Heart,
  Copy,
  Check,
  Sparkles,
  Clock,
  Wand2,
  Crown,
  Flag,
  Pencil,
  UserRound,
} from "lucide-react";
import {
  ALL_USED_INDICES,
  AVATAR_SPECIES,
  AVATAR_STYLES,
  AvatarSpecies,
  AvatarStyle,
  getEvolutionLevel,
  THEMES,
  ThemeColor,
} from "@/types/avatar";
import { getTodayJST, PLAN_LIMITS, UserProfile } from "@/types/plan";
import { drawAnimojiAvatar, drawPastelDotGrid, LandmarkMap } from "@/lib/avatarRenderer";
import { RealtimeVoiceChanger, VoicePreset } from "@/lib/voiceChanger";
import { uiSounds } from "@/lib/uiSounds";
import { AvatarControls } from "@/components/AvatarControls";
import { AuthGate } from "@/components/AuthGate";
import { ModerationBlocked } from "@/components/ModerationBlocked";
import { admitModerationSession, BAN_EVENT, moderatedFetch, ModerationDeniedError, type BanNotice } from "@/lib/moderationClient";
import { ProUpgradeModal } from "@/components/ProUpgradeModal";
import { ProFeaturesBar, SyncedTopic } from "@/components/ProFeaturesBar";
import { MatchingModeBar } from "@/components/MatchingModeBar";
import { ReportModal } from "@/components/ReportModal";
import {
  AmbientBackground,
  AppHeader,
  GlassCard,
  Modal,
  PillButton,
  RemoMascot,
  SoftButton,
} from "@/components/cloud-ui";
import type { HeaderMenuItem } from "@/components/cloud-ui/AppHeader";
import { supabase, weetFetch } from "@/lib/supabase";
import { isObject, REUNION_INVITE } from "@/lib/weetProtocol";

type CallState = "idle" | "searching" | "connected";

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, "0");
  const s = (seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

export default function RandomAvatarChatPage() {
  const [authLoading, setAuthLoading] = useState(true);
  const [banNotice, setBanNotice] = useState<BanNotice | null>(null);
  const [moderationError, setModerationError] = useState("");
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [proModalOpen, setProModalOpen] = useState(false);
  const [proModalReason, setProModalReason] = useState<string | null>(null);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [soundFxEnabled, setSoundFxEnabled] = useState(true);
  const [checkoutBanner, setCheckoutBanner] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
  const [nicknameRemaining, setNicknameRemaining] = useState<number>(2);
  const [nicknameNextAt, setNicknameNextAt] = useState<string | null>(null);
  const [avatarRemaining, setAvatarRemaining] = useState<number>(2);
  const [avatarNextAt, setAvatarNextAt] = useState<string | null>(null);
  const [nameEditorOpen, setNameEditorOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [nameError, setNameError] = useState("");
  const [nameSaving, setNameSaving] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const [isAiReady, setIsAiReady] = useState(false);
  const [callState, setCallState] = useState<CallState>("idle");
  const [statusText, setStatusText] = useState("AIモデルを読み込み中...");
  const [isMuted, setIsMuted] = useState(false);
  const [relayVerified, setRelayVerified] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [roomMaxSeconds, setRoomMaxSeconds] = useState<number | null>(null);
  const callSecondsRef = useRef(0);
  const searchRunRef = useRef(0);
  const matchRequestInFlightRef = useRef(false);
  const restartSearchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 気分タグ＆友達用プライベートスペース
  const [moodTag, setMoodTag] = useState<string>("any");
  const [privateSpaceCode, setPrivateSpaceCode] = useState<string | null>(null);

  // ボイスチェンジャー＆お題カードステート
  const [voicePreset, setVoicePreset] = useState<VoicePreset>("normal");
  const voiceChangerRef = useRef<RealtimeVoiceChanger | null>(null);
  const processedAudioTrackRef = useRef<MediaStreamTrack | null>(null);
  const [activeTopic, setActiveTopic] = useState<SyncedTopic | null>(null);

  // 一期一会・再会パス用のステート
  const [activeReunionToken, setActiveReunionToken] = useState<string | null>(null);
  const [reunionValid, setReunionValid] = useState<boolean | null>(null);
  const [myReunionAgree, setMyReunionAgree] = useState(false);
  const [partnerReunionAgree, setPartnerReunionAgree] = useState(false);
  const [issuedReunionUrl, setIssuedReunionUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const isSkippingRef = useRef(false);

  // アバター設定
  const [theme, setTheme] = useState<ThemeColor>(THEMES[0]);
  const themeRef = useRef<ThemeColor>(THEMES[0]);
  const [avatarStyle, setAvatarStyle] = useState<AvatarStyle>("line");
  const avatarStyleRef = useRef<AvatarStyle>("line");
  const [species, setSpecies] = useState<AvatarSpecies>("fox");
  const speciesRef = useRef<AvatarSpecies>("fox");

  const currentPlan = profile?.is_pro ? PLAN_LIMITS.pro : PLAN_LIMITS.free;
  const remainingCalls = profile ? Math.max(0, currentPlan.dailyCalls - (profile.last_call_date === getTodayJST() ? profile.daily_calls_count : 0)) : null;
  const remainingSeconds = Math.max(0, (roomMaxSeconds ?? currentPlan.maxSeconds) - callSeconds);

  useEffect(() => {
    uiSounds.enabled = soundFxEnabled;
  }, [soundFxEnabled]);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    avatarStyleRef.current = avatarStyle;
  }, [avatarStyle]);

  useEffect(() => {
    speciesRef.current = species;
  }, [species]);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const localCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const remoteCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);

  const landmarkerRef = useRef<FaceLandmarker | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dataChannelRef = useRef<RTCDataChannel | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const roomIdRef = useRef<string | null>(null);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const pollTimerRef = useRef<NodeJS.Timeout | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const remoteDataRef = useRef<{
    landmarks: LandmarkMap;
    theme?: ThemeColor;
    style?: AvatarStyle;
    species?: AvatarSpecies;
  } | null>(null);

  const loadUserProfile = async () => {
    setAuthLoading(true);
    setModerationError("");
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.user) {
        setProfile(null);
        setDisplayName("");
        setAvatarUrl(null);
        setAuthLoading(false);
        return;
      }

      try {
        await admitModerationSession(session.access_token);
      } catch (error) {
        if (!(error instanceof ModerationDeniedError) || error.code !== "account_banned") {
          setModerationError(error instanceof Error ? error.message : "利用状態を確認できませんでした。");
        }
        return;
      }

      const metadataName = session.user.user_metadata.full_name;
      setDisplayName(
        typeof metadataName === "string" && metadataName.trim()
          ? metadataName.trim()
          : session.user.email ?? "Weet ユーザー"
      );
      const metadataAvatar = session.user.user_metadata.avatar_url ?? session.user.user_metadata.picture;
      setAvatarUrl(typeof metadataAvatar === "string" && metadataAvatar.trim() ? metadataAvatar.trim() : null);

      moderatedFetch("/api/profile", {
        headers: { Authorization: `Bearer ${session.access_token}` },
      })
        .then(async (res) => {
          if (!res.ok) return;
          const shared = (await res.json()) as {
            nickname?: string;
            avatarUrl?: string | null;
            nicknameChangesRemaining?: number;
            nicknameNextAvailableAt?: string | null;
            avatarChangesRemaining?: number;
            avatarNextAvailableAt?: string | null;
          };
          if (shared.nickname) setDisplayName(shared.nickname);
          if (shared.avatarUrl !== undefined) setAvatarUrl(shared.avatarUrl);
          if (typeof shared.nicknameChangesRemaining === "number") {
            setNicknameRemaining(shared.nicknameChangesRemaining);
          }
          setNicknameNextAt(shared.nicknameNextAvailableAt ?? null);
          if (typeof shared.avatarChangesRemaining === "number") {
            setAvatarRemaining(shared.avatarChangesRemaining);
          }
          setAvatarNextAt(shared.avatarNextAvailableAt ?? null);
        })
        .catch(() => {});

      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", session.user.id)
        .single();

      if (error) throw error;

      setProfile(data as UserProfile);
    } catch (e) {
      console.error("Profile load failed:", e);
      setProfile(null);
    } finally {
      setAuthLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    async function refreshSharedProfile() {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.user || !active) return;
        const response = await moderatedFetch("/api/profile", {
          cache: "no-store",
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (!response.ok || !active) return;
        const shared = (await response.json()) as {
          nickname?: string;
          avatarUrl?: string | null;
          nicknameChangesRemaining?: number;
          nicknameNextAvailableAt?: string | null;
          avatarChangesRemaining?: number;
          avatarNextAvailableAt?: string | null;
        };
        if (shared.nickname) setDisplayName(shared.nickname);
        if (shared.avatarUrl !== undefined) setAvatarUrl(shared.avatarUrl);
        if (typeof shared.nicknameChangesRemaining === "number") {
          setNicknameRemaining(shared.nicknameChangesRemaining);
        }
        setNicknameNextAt(shared.nicknameNextAvailableAt ?? null);
        if (typeof shared.avatarChangesRemaining === "number") {
          setAvatarRemaining(shared.avatarChangesRemaining);
        }
        setAvatarNextAt(shared.avatarNextAvailableAt ?? null);
      } catch {
        // A temporary connection issue should not interrupt the app.
      }
    }

    void refreshSharedProfile();
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") void refreshSharedProfile();
    }, 15_000);
    window.addEventListener("focus", refreshSharedProfile);
    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshSharedProfile);
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const checkoutStatus = params.get("checkout");
    let checkoutBannerTimer: ReturnType<typeof setTimeout> | null = null;
    let profileReloadTimer: ReturnType<typeof setTimeout> | null = null;
    let initialLoadTimer: ReturnType<typeof setTimeout> | null = null;
    let urlStateTimer: ReturnType<typeof setTimeout> | null = null;

    if (checkoutStatus === "success") {
      uiSounds.playChime();
      checkoutBannerTimer = setTimeout(
        () => setCheckoutBanner("決済の確認中です。確認でき次第、PROプランが反映されます。"),
        0
      );
      window.history.replaceState({}, "", "/");
      profileReloadTimer = setTimeout(() => {
        loadUserProfile();
      }, 1500);
    } else if (checkoutStatus === "cancel") {
      checkoutBannerTimer = setTimeout(
        () => setCheckoutBanner("決済がキャンセルされました（いつでもPROにアップグレードできます）"),
        0
      );
      window.history.replaceState({}, "", "/");
    }

    const tokenFromUrl = params.get("reunion");
    const spaceFromUrl = params.get("space");
    initialLoadTimer = setTimeout(() => {
      void loadUserProfile();
    }, 0);
    urlStateTimer = setTimeout(() => {
      if (tokenFromUrl) setActiveReunionToken(tokenFromUrl);
      if (spaceFromUrl) setPrivateSpaceCode(spaceFromUrl);
    }, 0);

    return () => {
      if (checkoutBannerTimer) clearTimeout(checkoutBannerTimer);
      if (profileReloadTimer) clearTimeout(profileReloadTimer);
      if (initialLoadTimer) clearTimeout(initialLoadTimer);
      if (urlStateTimer) clearTimeout(urlStateTimer);
    };
  }, []);

  const signedInId = profile?.id;
  useEffect(() => {
    if (!signedInId || !activeReunionToken) return;
    let active = true;
    void weetFetch("/api/reunion", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "verify", token: activeReunionToken }),
    })
      .then(async (response) => {
        const result = await response.json();
        if (active) setReunionValid(response.ok && result.valid === true);
      })
      .catch(() => { if (active) setReunionValid(false); });
    return () => { active = false; };
  }, [signedInId, activeReunionToken]);

  useEffect(() => {
    const profileId = profile?.id;
    if (!profileId || landmarkerRef.current) return;
    let active = true;
    async function initMediaPipe() {
      try {
        setStatusText("1/2: エンジン準備中...");
        const vision = await FilesetResolver.forVisionTasks(
          "/mediapipe"
        );

        if (!active) return;
        setStatusText("2/2: 顔認識モデルをダウンロード中...");

        const landmarker = await FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
          },
          runningMode: "VIDEO",
          numFaces: 1,
        });

        if (!active) {
          landmarker.close();
          return;
        }
        landmarkerRef.current = landmarker;
        setIsAiReady(true);
        setStatusText("準備完了 — すきなアバターを選んでスタート！");
      } catch (err: unknown) {
        console.error(err);
        const msg = err instanceof Error ? err.message : String(err);
        if (active) setStatusText(`読み込みエラー: ${msg}`);
      }
    }
    initMediaPipe();

    return () => {
      active = false;
      landmarkerRef.current?.close();
      landmarkerRef.current = null;
    };
  }, [profile?.id]);

  // 画面内のあらゆるボタン操作に心地よいポップ音を自動付与
  const handleGlobalButtonSound = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement | null;
    const btn = target?.closest("button");
    if (btn && !btn.disabled) {
      const randomPitch = Math.floor(Math.random() * 60) - 20;
      uiSounds.playPop(randomPitch);
    }
  };

  const openProModal = (reason?: string) => {
    setProModalReason(reason || null);
    setProModalOpen(true);
  };

  const handleCreatePrivateSpace = async () => {
    try {
      const response = await weetFetch("/api/reunion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "private" }),
      });
      const result = await response.json();
      if (!response.ok || !result.token) throw new Error(result.error || "招待リンクを作成できませんでした。");
      setPrivateSpaceCode(result.token);
      setActiveReunionToken(null);
      window.history.replaceState({}, "", `/?space=${encodeURIComponent(result.token)}`);
      uiSounds.playChime();
    } catch (error) {
      setStatusText(error instanceof Error ? error.message : "招待リンクを作成できませんでした。");
    }
  };

  const handleExitPrivateSpace = () => {
    setPrivateSpaceCode(null);
    window.history.replaceState({}, "", "/");
  };

  const handleSelectVoice = (preset: VoicePreset) => {
    setVoicePreset(preset);
    voiceChangerRef.current?.setPreset(preset);
  };

  const handleDrawTopic = (deckTitle: string, emoji: string, question: string) => {
    setActiveTopic({ deckTitle, emoji, question, sender: "you" });
    uiSounds.playChime();
    if (dataChannelRef.current?.readyState === "open") {
      dataChannelRef.current.send(
        JSON.stringify({
          sysType: "topic-card",
          deckTitle,
          emoji,
          question,
        })
      );
    }
  };

  const startSearch = async (overrideReunionToken?: string | null) => {
    if (!landmarkerRef.current || !profile) return;

    if (profile.is_banned) {
      setStatusText("規約違反によりアカウントが制限されています。");
      return;
    }

    if (remainingCalls !== null && remainingCalls <= 0) {
      openProModal(
        profile.is_pro
          ? "本日のPRO通話上限（120回）に達しました！"
          : "本日の無料通話上限（25回）に達しました！PROなら1日120回まで話せます"
      );
      return;
    }

    const targetReunionToken =
      overrideReunionToken !== undefined ? overrideReunionToken : activeReunionToken;
    const searchRun = ++searchRunRef.current;
    matchRequestInFlightRef.current = false;

    try {
      if (!localStreamRef.current) {
        if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
          setStatusText(
            "カメラ・マイクの利用には安全な接続（HTTPS）が必要です。Macでは http://localhost:3000、別端末からはHTTPSでアクセスしてください。"
          );
          return;
        }

        setStatusText("カメラとマイクを準備中...");
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 480, height: 360, facingMode: "user" },
          audio: true,
        });
        if (searchRunRef.current !== searchRun) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        localStreamRef.current = stream;

        const vc = new RealtimeVoiceChanger();
        const processedTrack = vc.init(stream);
        vc.setPreset(profile.is_pro ? voicePreset : "normal");
        voiceChangerRef.current = vc;
        processedAudioTrackRef.current = processedTrack;

        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
          await localVideoRef.current.play();
        }
        startRenderLoop();
      }

      if (searchRunRef.current !== searchRun) return;
        isSkippingRef.current = false;
      callSecondsRef.current = 0;
      setCallSeconds(0);
      setCallState("searching");
      setStatusText(
        privateSpaceCode
          ? `プライベートスペース（${privateSpaceCode}）で友達の入室を待っています...`
          : targetReunionToken
          ? "再会ルームで相手の入室を待っています..."
          : profile.is_pro
          ? "PRO優先キューでお話し相手を探しています..."
          : "新しいお話し相手を探しています..."
      );

      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
      pollTimerRef.current = setInterval(async () => {
        if (searchRunRef.current !== searchRun || matchRequestInFlightRef.current) return;
        matchRequestInFlightRef.current = true;
        try {
          const res = await weetFetch("/api/signal", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "match",
              moodTag: profile.is_pro ? moodTag : "any",
              privateCode: privateSpaceCode || undefined,
              reunionToken: privateSpaceCode ? undefined : targetReunionToken || undefined,
            }),
          });
          const data = await res.json();

          if (searchRunRef.current !== searchRun) {
            if (data.status === "matched" && data.roomId) {
              await weetFetch("/api/signal", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "send",
                  roomId: data.roomId,
                  type: "leave",
                }),
              });
            } else {
              await weetFetch("/api/signal", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "cancel" }),
              });
            }
            return;
          }

          if (!res.ok) {
            cleanupCall(true);
            setCallState("idle");
            setStatusText(data.error || "マッチングできませんでした。");
            return;
          }

          if (data.status === "matched" && data.roomId) {
            if (pollTimerRef.current) clearInterval(pollTimerRef.current);
            if (roomIdRef.current) return;
            roomIdRef.current = data.roomId;
            setActiveRoomId(data.roomId);
            setRoomMaxSeconds(data.maxSeconds);
            setProfile((current) => current && {
              ...current, daily_calls_count: data.count, last_call_date: data.date,
            });
            setStatusText("マッチング成功！安全ルートで接続中...");
            await setupWebRTC(data.roomId, data.isInitiator);
          }
        } catch (e) {
          console.error("Match poll error:", e);
        } finally {
          if (searchRunRef.current === searchRun) {
            matchRequestInFlightRef.current = false;
          }
        }
      }, 1500);
    } catch (err) {
      console.error(err);
      cleanupCall(true);
      setCallState("idle");
      setStatusText("カメラとマイクを準備できませんでした。許可設定を確認してください。");
    }
  };

  const skipToNext = async (notifyServer = true) => {
    if (isSkippingRef.current || !profile) return;
    isSkippingRef.current = true;
    searchRunRef.current += 1;
    if (restartSearchTimerRef.current) clearTimeout(restartSearchTimerRef.current);

    const currentRoom = roomIdRef.current;
    roomIdRef.current = null;

    if (notifyServer && currentRoom) {
      await weetFetch("/api/signal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send", roomId: currentRoom, type: "leave" }),
      }).catch(() => {});
    }

    cleanupCall(false);
    callSecondsRef.current = 0;
    setCallSeconds(0);
    setCallState("searching");

    if (activeReunionToken) {
      setActiveReunionToken(null);
      window.history.replaceState({}, "", "/");
    }

    restartSearchTimerRef.current = setTimeout(() => {
      restartSearchTimerRef.current = null;
      if (isSkippingRef.current) void startSearch(null);
    }, 400);
  };

  const handleToggleReunionAgree = async () => {
    if (!profile?.is_pro) {
      openProModal("「また話したい♡」＆再会パス発行はPRO限定機能です！");
      return;
    }
    const roomId = roomIdRef.current;
    if (!roomId) return;
    const agree = !myReunionAgree;
    try {
      const response = await weetFetch("/api/signal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "agree", roomId, data: agree }),
      });
      const result = await response.json();
      if (!response.ok || result.status !== "open") throw new Error(result.error || "同意を保存できませんでした。");
      if (roomIdRef.current === roomId) setMyReunionAgree(agree);
    } catch (error) {
      setStatusText(error instanceof Error ? error.message : "同意を保存できませんでした。");
    }
  };

  const copyReunionUrl = () => {
    if (!issuedReunionUrl) return;
    navigator.clipboard.writeText(issuedReunionUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const setupWebRTC = async (roomId: string, isInitiator: boolean) => {
    if (!profile) return;
    try {
      const pendingIceCandidates: RTCIceCandidateInit[] = [];
      const turnRes = await weetFetch("/api/turn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId }),
      });
      if (!turnRes.ok) {
        setStatusText("TURNサーバーの取得に失敗しました");
        endCall();
        return;
      }
      const { iceServers } = await turnRes.json();

      const pc = new RTCPeerConnection({
        iceServers,
        iceTransportPolicy: "relay",
      });
      pcRef.current = pc;
      if (roomIdRef.current !== roomId) {
        pc.close();
        pcRef.current = null;
        return;
      }
      const addIceCandidate = async (candidate: RTCIceCandidateInit) => {
        if (!pc.remoteDescription) {
          pendingIceCandidates.push(candidate);
          return;
        }
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      };
      const flushPendingIceCandidates = async () => {
        while (pendingIceCandidates.length > 0) {
          const candidate = pendingIceCandidates.shift();
          if (!candidate) continue;
          try {
            await pc.addIceCandidate(new RTCIceCandidate(candidate));
          } catch (error) {
            console.error("Failed to add queued ICE candidate:", error);
          }
        }
      };

      if (processedAudioTrackRef.current && localStreamRef.current) {
        pc.addTrack(processedAudioTrackRef.current, localStreamRef.current);
      } else {
        localStreamRef.current?.getAudioTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current!);
        });
      }

      pc.ontrack = (event) => {
        if (remoteAudioRef.current && event.streams[0]) {
          remoteAudioRef.current.srcObject = event.streams[0];
        }
      };

      pc.onicecandidate = async (event) => {
        if (event.candidate && roomIdRef.current === roomId) {
          await weetFetch("/api/signal", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "send",
              roomId,
              type: "candidate",
              data: event.candidate,
            }),
          }).catch(() => {});
        }
      };

      pc.onconnectionstatechange = async () => {
        if (roomIdRef.current !== roomId) return;

        if (pc.connectionState === "connected") {
          setCallState("connected");
          uiSounds.playChime();
          setStatusText(
            privateSpaceCode
              ? `プライベートスペース（${privateSpaceCode}）で通話中`
              : "通話中 — プライバシー完全保護モード"
          );

          const stats = await pc.getStats();
          stats.forEach((report) => {
            if (report.type === "candidate-pair" && report.state === "succeeded") {
              const localCand = stats.get(report.localCandidateId);
              if (localCand?.candidateType === "relay") {
                setRelayVerified(true);
              }
            }
          });
        } else if (pc.connectionState === "disconnected" || pc.connectionState === "failed") {
          if (roomIdRef.current === roomId && !isSkippingRef.current) {
            if (privateSpaceCode) {
              setStatusText("友達がルームから退出しました");
              endCall();
            } else {
              setStatusText("相手が退出しました。次の相手を探しています...");
              void skipToNext();
            }
          }
        }
      };

      const setupDataChannel = (channel: RTCDataChannel) => {
        dataChannelRef.current = channel;
        channel.onmessage = (e) => {
          try {
            if (typeof e.data !== "string" || e.data.length > 16_000) return;
            const parsed: unknown = JSON.parse(e.data);
            if (!isObject(parsed)) return;

            if (parsed.sysType === "topic-card" && typeof parsed.question === "string") {
              setActiveTopic({
                deckTitle: typeof parsed.deckTitle === "string" ? parsed.deckTitle.slice(0, 60) : "お題",
                emoji: typeof parsed.emoji === "string" ? parsed.emoji.slice(0, 12) : "✨",
                question: parsed.question.slice(0, 300),
                sender: "partner",
              });
              uiSounds.playChime();
              return;
            }

            if (!isObject(parsed.landmarks)) return;
            const landmarks: LandmarkMap = {};
            for (const index of ALL_USED_INDICES) {
              const point = parsed.landmarks[index];
              if (!isObject(point) || typeof point.x !== "number" || typeof point.y !== "number" ||
                !Number.isFinite(point.x) || !Number.isFinite(point.y) ||
                Math.abs(point.x) > 4 || Math.abs(point.y) > 4) return;
              landmarks[index] = { x: point.x, y: point.y };
            }
            const themeName = isObject(parsed.theme) ? parsed.theme.name : null;
            remoteDataRef.current = {
              landmarks,
              theme: THEMES.find((item) => item.name === themeName),
              style: AVATAR_STYLES.find((item) => item.id === parsed.style)?.id,
              species: AVATAR_SPECIES.find((item) => item.id === parsed.species)?.id,
            };
          } catch {}
        };
      };

      if (isInitiator) {
        const dc = pc.createDataChannel("avatar-landmarks", { ordered: false, maxRetransmits: 0 });
        setupDataChannel(dc);

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await weetFetch("/api/signal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "send", roomId, type: "offer", data: offer }),
        });
      } else {
        pc.ondatachannel = (event) => setupDataChannel(event.channel);
      }

      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
      let polling = false;
      pollTimerRef.current = setInterval(async () => {
        if (polling || roomIdRef.current !== roomId) return;
        polling = true;
        try {
          const res = await weetFetch("/api/signal", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "poll", roomId }),
          });
          if (roomIdRef.current !== roomId) return;
          if (res.status === 401) {
            setStatusText("ログイン状態を確認してください。");
            void endCall();
            return;
          }
          if (!res.ok) return;
          const data = await res.json();
          setPartnerReunionAgree(data.partnerAgreed === true);
          if (typeof data.reunionToken === "string" && REUNION_INVITE.test(data.reunionToken)) {
            setIssuedReunionUrl(`${window.location.origin}/?reunion=${data.reunionToken}`);
          }

          if (data.status === "closed") {
            if (roomIdRef.current === roomId && !isSkippingRef.current) {
              if (privateSpaceCode) {
                setStatusText("友達がルームから退出しました");
                endCall();
              } else {
                setStatusText("相手が退出しました。次の相手を探しています...");
                skipToNext(false);
              }
            }
            return;
          }

          for (const msg of data.messages || []) {
            if (msg.type === "offer") {
              await pc.setRemoteDescription(new RTCSessionDescription(msg.data));
              await flushPendingIceCandidates();
              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              await weetFetch("/api/signal", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "send", roomId, type: "answer", data: answer }),
              });
            } else if (msg.type === "answer") {
              await pc.setRemoteDescription(new RTCSessionDescription(msg.data));
              await flushPendingIceCandidates();
            } else if (msg.type === "candidate" && msg.data) {
              try {
                await addIceCandidate(msg.data as RTCIceCandidateInit);
              } catch (error) {
                console.error("Failed to add ICE candidate:", error);
              }
            }
          }
        } catch {
          // Retry a transient signaling failure on the next poll.
        } finally {
          polling = false;
        }
      }, 1000);
    } catch (err) {
      console.error("WebRTC Setup Error:", err);
      setStatusText("接続エラーが発生しました");
      endCall();
    }
  };

  const startRenderLoop = () => {
    let lastSendTime = 0;

    const loop = () => {
      const nowPerf = performance.now();
      const video = localVideoRef.current;
      const landmarker = landmarkerRef.current;
      const evoLevel = getEvolutionLevel(callSecondsRef.current).level;

      if (video && landmarker && video.readyState >= 2) {
        const results = landmarker.detectForVideo(video, nowPerf);
        const lCanvas = localCanvasRef.current;
        const lCtx = lCanvas?.getContext("2d");

        if (lCanvas && lCtx) {
          lCtx.clearRect(0, 0, lCanvas.width, lCanvas.height);
          drawPastelDotGrid(lCtx, lCanvas.width, lCanvas.height);

          if (results.faceLandmarks && results.faceLandmarks[0]) {
            const raw = results.faceLandmarks[0];
            drawAnimojiAvatar(
              lCtx,
              raw,
              lCanvas.width,
              lCanvas.height,
              themeRef.current,
              avatarStyleRef.current,
              speciesRef.current,
              evoLevel,
              nowPerf
            );

            if (dataChannelRef.current?.readyState === "open" && nowPerf - lastSendTime > 33) {
              const compact: LandmarkMap = {};
              for (const idx of ALL_USED_INDICES) {
                compact[idx] = {
                  x: Math.round(raw[idx].x * 1000) / 1000,
                  y: Math.round(raw[idx].y * 1000) / 1000,
                };
              }
              dataChannelRef.current.send(
                JSON.stringify({
                  landmarks: compact,
                  theme: themeRef.current,
                  style: avatarStyleRef.current,
                  species: speciesRef.current,
                })
              );
              lastSendTime = nowPerf;
            }
          }
        }
      }

      const rCanvas = remoteCanvasRef.current;
      const rCtx = rCanvas?.getContext("2d");
      if (rCanvas && rCtx) {
        rCtx.clearRect(0, 0, rCanvas.width, rCanvas.height);
        drawPastelDotGrid(rCtx, rCanvas.width, rCanvas.height);

        if (remoteDataRef.current?.landmarks) {
          const partnerTheme = remoteDataRef.current.theme || THEMES[1];
          const partnerStyle = remoteDataRef.current.style || "line";
          const partnerSpecies = remoteDataRef.current.species || "fox";
          drawAnimojiAvatar(
            rCtx,
            remoteDataRef.current.landmarks,
            rCanvas.width,
            rCanvas.height,
            partnerTheme,
            partnerStyle,
            partnerSpecies,
            evoLevel,
            nowPerf
          );
        }
      }

      animFrameRef.current = requestAnimationFrame(loop);
    };
    animFrameRef.current = requestAnimationFrame(loop);
  };

  const cleanupCall = (stopMedia = true) => {
    if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    if (restartSearchTimerRef.current) {
      clearTimeout(restartSearchTimerRef.current);
      restartSearchTimerRef.current = null;
    }
    if (dataChannelRef.current) {
      dataChannelRef.current.onmessage = null;
      dataChannelRef.current.close();
      dataChannelRef.current = null;
    }
    if (pcRef.current) {
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.ondatachannel = null;
      pcRef.current.close();
      pcRef.current = null;
    }

    remoteDataRef.current = null;
    setRelayVerified(false);
    setActiveTopic(null);

    setActiveRoomId(null);
    setRoomMaxSeconds(null);
    setIssuedReunionUrl(null);
    setMyReunionAgree(false);
    setPartnerReunionAgree(false);

    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = null;
    }
    remoteCanvasRef.current?.getContext("2d")?.clearRect(0, 0, 480, 360);

    if (stopMedia) {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      voiceChangerRef.current?.dispose();
      voiceChangerRef.current = null;
      processedAudioTrackRef.current = null;
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
      setIsMuted(false);
      localCanvasRef.current?.getContext("2d")?.clearRect(0, 0, 480, 360);
    }
  };

  const cleanupBannedCall = useRef<() => void>(() => {});
  useEffect(() => { cleanupBannedCall.current = () => cleanupCall(true); });
  useEffect(() => {
    function onBan(event: Event) {
      searchRunRef.current += 1;
      roomIdRef.current = null;
      cleanupBannedCall.current();
      setProfile(null);
      setCallState("idle");
      setBanNotice((event as CustomEvent<BanNotice>).detail);
    }
    window.addEventListener(BAN_EVENT, onBan);
    return () => window.removeEventListener(BAN_EVENT, onBan);
  }, []);

  const endCall = async () => {
    uiSounds.playSoftClose();
    isSkippingRef.current = false;
    searchRunRef.current += 1;
    matchRequestInFlightRef.current = false;
    callSecondsRef.current = 0;
    setCallSeconds(0);
    const currentRoom = roomIdRef.current;
    roomIdRef.current = null;

    if (profile) {
      if (currentRoom) {
        await weetFetch("/api/signal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "send", roomId: currentRoom, type: "leave" }),
        }).catch(() => {});
      } else {
        await weetFetch("/api/signal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "cancel",
            reunionToken: activeReunionToken || undefined,
          }),
        }).catch(() => {});
      }
    }

    cleanupCall(true);
    setCallState("idle");
  };

  const endCallRef = useRef(endCall);
  useEffect(() => {
    endCallRef.current = endCall;
  });

  useEffect(() => {
    if (callState !== "connected") return;

    const maxSec = roomMaxSeconds ?? (profile?.is_pro ? PLAN_LIMITS.pro.maxSeconds : PLAN_LIMITS.free.maxSeconds);
    const timer = setInterval(() => {
      const next = callSecondsRef.current + 1;
      callSecondsRef.current = next;
      setCallSeconds(next);

      if (next >= maxSec) {
        clearInterval(timer);
        setStatusText(
          `最大通話時間（${formatDuration(maxSec)}）に達しました。`
        );
        void endCallRef.current();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [callState, profile?.is_pro, roomMaxSeconds]);

  useEffect(() => {
    return () => {
      searchRunRef.current += 1;
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
      if (restartSearchTimerRef.current) clearTimeout(restartSearchTimerRef.current);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      dataChannelRef.current?.close();
      pcRef.current?.close();
      voiceChangerRef.current?.dispose();
      localStreamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const handleLogout = async () => {
    await endCall();
    await supabase.auth.signOut();
    setProfile(null);
    setAvatarUrl(null);
  };

  const openProfileEditor = () => {
    setNameDraft(displayName);
    setAvatarFile(null);
    if (avatarPreviewUrl) {
      URL.revokeObjectURL(avatarPreviewUrl);
      setAvatarPreviewUrl(null);
    }
    setNameError("");
    setNameEditorOpen(true);
  };

  const handleAvatarSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
    setAvatarFile(file);
    setAvatarPreviewUrl(URL.createObjectURL(file));
    setNameError("");
  };

  const saveDisplayName = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextName = nameDraft.trim();
    const characterCount = Array.from(nextName).length;
    if (characterCount < 2 || characterCount > 20) {
      setNameError("ニックネームは空白を除いて2〜20文字で入力してください。");
      return;
    }

    setNameSaving(true);
    setNameError("");
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) throw new Error("ログイン状態を確認できませんでした。");

      const formData = new FormData();
      formData.append("nickname", nextName);
      if (avatarFile) {
        formData.append("avatar", avatarFile);
      }

      const response = await moderatedFetch("/api/profile", {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        body: formData,
      });
      const result = (await response.json()) as {
        nickname?: string;
        avatarUrl?: string | null;
        nicknameChangesRemaining?: number;
        nicknameNextAvailableAt?: string | null;
        avatarChangesRemaining?: number;
        avatarNextAvailableAt?: string | null;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(result.error || "プロフィールを保存できませんでした。");
      }

      await supabase.auth.refreshSession();
      setDisplayName(result.nickname || nextName);
      if (result.avatarUrl !== undefined) setAvatarUrl(result.avatarUrl);
      if (typeof result.nicknameChangesRemaining === "number") {
        setNicknameRemaining(result.nicknameChangesRemaining);
      }
      setNicknameNextAt(result.nicknameNextAvailableAt ?? null);
      if (typeof result.avatarChangesRemaining === "number") {
        setAvatarRemaining(result.avatarChangesRemaining);
      }
      setAvatarNextAt(result.avatarNextAvailableAt ?? null);
      setAvatarFile(null);
      if (avatarPreviewUrl) {
        URL.revokeObjectURL(avatarPreviewUrl);
        setAvatarPreviewUrl(null);
      }
      setNameEditorOpen(false);
    } catch (error: unknown) {
      setNameError(error instanceof Error ? error.message : "プロフィールを保存できませんでした。");
    } finally {
      setNameSaving(false);
    }
  };

  const toggleMute = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !t.enabled;
      });
      setIsMuted(!isMuted);
    }
  };

  if (banNotice) {
    return <ModerationBlocked notice={banNotice} onSignOut={() => void supabase.auth.signOut()} />;
  }

  if (moderationError) {
    return (
      <main className="auth-shell">
        <section className="glass-panel auth-card">
          <p role="alert">{moderationError}</p>
          <button type="button" className="soft-button" onClick={() => void loadUserProfile()}>再試行</button>
          <button type="button" className="soft-button" onClick={() => {
            void supabase.auth.signOut().then(() => loadUserProfile());
          }}>ログアウト</button>
        </section>
      </main>
    );
  }

  if (authLoading) {
    return (
      <AmbientBackground variant="auth">
        <div className="relative z-10 flex flex-col items-center gap-4">
          <RemoMascot width={132} emotion="happy" className="animate-pulse" />
          <p className="text-xs font-extrabold tracking-wide" style={{ color: "var(--cloud-muted)" }}>
            読み込み中...
          </p>
        </div>
      </AmbientBackground>
    );
  }

  if (!profile) {
    return <AuthGate onSuccess={loadUserProfile} />;
  }

  const evolutionInfo = getEvolutionLevel(callSeconds);
  const currentSpeciesMeta = AVATAR_SPECIES.find((s) => s.id === species);

  const headerMenuItems: HeaderMenuItem[] = [
    {
      key: "display-name",
      label: "共通プロフィール設定",
      icon: "✏️",
      note: displayName || "ニックネーム・画像を設定",
      onSelect: openProfileEditor,
    },
    {
      key: "plan",
      label: profile.is_pro ? "PROメンバーシップ" : "Freeプラン",
      icon: "👑",
      note: profile.is_pro ? "プランの確認・管理" : "通話時間・機能の上限を解除",
      onSelect: () => openProModal(),
    },
    {
      key: "sound",
      label: soundFxEnabled ? "UIサウンド: ON" : "UIサウンド: OFF",
      icon: soundFxEnabled ? "🔊" : "🔇",
      note: "タップで効果音を切り替え",
      onSelect: () => setSoundFxEnabled((prev) => !prev),
    },
  ];

  const previewImage = avatarPreviewUrl || avatarUrl;
  const formatLimitTime = (iso: string | null) =>
    iso
      ? new Date(iso).toLocaleString("ja-JP", {
          timeZone: "Asia/Tokyo",
          month: "numeric",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "";

  return (
    <AmbientBackground variant="app" className="weet-app-shell">
      <div
        onClickCapture={handleGlobalButtonSound}
        className="weet-content"
      >
        <AppHeader
          appName="WEET"
          logoUrl="/logo.png"
          avatarUrl={avatarUrl}
          menuHeading={displayName || "マイメニュー"}
          menuItems={headerMenuItems}
          onSignOut={handleLogout}
        />

        <ProUpgradeModal
          isOpen={proModalOpen}
          onClose={() => setProModalOpen(false)}
          profile={profile}
          highlightReason={proModalReason}
        />

        {/* 共通アカウントのプロフィール編集モーダル */}
        <Modal
          open={nameEditorOpen}
          onClose={() => {
            if (!nameSaving) setNameEditorOpen(false);
          }}
          ariaLabel="共通プロフィール設定"
          className="!max-w-[440px]"
        >
          <p className="eyebrow">SHIMRE アカウント共通</p>
          <h2 className="text-lg font-extrabold mb-1.5" style={{ color: "var(--cloud-ink)" }}>
            共通プロフィール設定
          </h2>
          <p className="text-xs leading-relaxed mb-4" style={{ color: "var(--cloud-muted)" }}>
            ここで設定・変更するとWENOWにも自動で反映されます。ニックネームとプロフィール画像の変更はそれぞれ1週間に2回までです。
          </p>
          <form onSubmit={saveDisplayName} className="space-y-3.5">
            <div className="flex items-center gap-3.5">
              <div className="relative w-16 h-16 rounded-full overflow-hidden border-2 border-white shadow-md bg-gradient-to-br from-[#dff4ff] to-[#fff0e3] flex items-center justify-center shrink-0 text-2xl">
                {previewImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={previewImage} alt="プロフィール画像" className="w-full h-full object-cover" />
                ) : (
                  <span aria-hidden="true">🙂</span>
                )}
              </div>
              <div className="flex flex-col gap-1 min-w-0">
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="sr-only"
                  onChange={handleAvatarSelect}
                />
                <SoftButton
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={nameSaving || (Boolean(avatarUrl) && avatarRemaining <= 0)}
                  className="!min-h-[36px] !px-4 text-xs w-fit"
                >
                  {avatarUrl ? "画像を変更" : "画像を設定"}
                </SoftButton>
                <span className="text-[11px]" style={{ color: "var(--cloud-muted)" }}>
                  画像変更: 今週あと{avatarRemaining}/2回
                  {avatarRemaining <= 0 && avatarNextAt ? `（次回 ${formatLimitTime(avatarNextAt)}〜）` : ""}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1" htmlFor="shared-display-name" style={{ color: "var(--cloud-ink)" }}>
                ニックネーム（2〜20文字）
              </label>
              <input
                id="shared-display-name"
                className="cloud-input"
                value={nameDraft}
                onChange={(event) => setNameDraft(event.target.value)}
                autoComplete="nickname"
                maxLength={40}
                required
              />
              <p className="text-[11px] mt-1" style={{ color: "var(--cloud-muted)" }}>
                ニックネーム変更: 今週あと{nicknameRemaining}/2回
                {nicknameRemaining <= 0 && nicknameNextAt ? `（次回 ${formatLimitTime(nicknameNextAt)}〜）` : ""}
              </p>
            </div>
            {nameError && (
              <p className="message message-error" role="alert">
                {nameError}
              </p>
            )}
            <div className="flex justify-end gap-2.5 pt-2">
              <SoftButton
                type="button"
                onClick={() => setNameEditorOpen(false)}
                disabled={nameSaving}
                className="!min-h-[42px] text-xs"
              >
                キャンセル
              </SoftButton>
              <SoftButton
                type="submit"
                variant="primary"
                disabled={nameSaving}
                className="!w-auto !mt-0 !min-h-[42px] !px-6 text-xs"
              >
                {nameSaving ? "保存中..." : "保存"}
              </SoftButton>
            </div>
          </form>
        </Modal>

        {/* 通報・ブロックモーダル */}
        <ReportModal
          isOpen={reportModalOpen}
          onClose={() => setReportModalOpen(false)}
          roomId={activeRoomId}
          onReported={() => {
            setStatusText("通報を受け付け、相手をブロックしました");
            endCall();
          }}
        />

        {/* Stripe決済完了・キャンセルバナー */}
        {checkoutBanner && (
          <GlassCard className="w-full !py-2.5 !px-4 flex items-center justify-between gap-3">
            <span className="text-xs font-extrabold">{checkoutBanner}</span>
            <SoftButton
              type="button"
              variant="text"
              onClick={() => setCheckoutBanner(null)}
              className="!py-1 !px-2.5"
            >
              閉じる
            </SoftButton>
          </GlassCard>
        )}

        {activeReunionToken && (
          <GlassCard className="w-full !py-2.5 !px-4 flex items-center justify-center gap-2">
            <Sparkles className="w-4 h-4 text-[#d66688] animate-spin" />
            <span className="text-xs font-bold text-[#a54f69]">
              {reunionValid === false
                ? "この再会パスは期限切れ（7日経過）または無効です"
                : "一期一会・再会パスでアクセス中（専用の2人ルームに入室できます）"}
            </span>
          </GlassCard>
        )}

        {/* 上部ステータスバー */}
        <GlassCard className="w-full !py-2.5 !px-3.5 flex flex-wrap items-center justify-center gap-2">
          <PillButton
            type="button"
            tone="lilac"
            onClick={openProfileEditor}
            className="!min-h-[32px] !px-3 text-xs flex items-center gap-1.5 max-w-[200px]"
            title="共通プロフィール（ニックネーム・画像）を変更"
          >
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt="" className="h-4 w-4 rounded-full object-cover shrink-0" />
            ) : (
              <UserRound className="h-3.5 w-3.5 shrink-0 text-[#6b5692]" />
            )}
            <span className="truncate">{displayName}</span>
            <Pencil className="h-3 w-3 shrink-0 text-[#8d78ad]" />
          </PillButton>

          <PillButton
            type="button"
            tone={profile.is_pro ? "pink" : "plain"}
            onClick={() => openProModal()}
            className="!min-h-[32px] !px-3 text-xs flex items-center gap-1.5"
          >
            <Crown className={`w-3.5 h-3.5 ${profile.is_pro ? "text-amber-600" : "text-[#89869b]"}`} />
            <span>{profile.is_pro ? "PRO会員" : "Freeプラン"}</span>
          </PillButton>

          <span className="cloud-chip cloud-chip-mint">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>生映像送信なし</span>
          </span>

          <span className={`cloud-chip ${relayVerified ? "cloud-chip-mint" : ""}`}>
            <Lock className="w-3.5 h-3.5 text-[#3f765f]" />
            <span>{relayVerified ? "IP完全隠蔽OK" : "TURN保護"}</span>
          </span>

          <span className="cloud-chip cloud-chip-sky">
            <Flame className="w-3.5 h-3.5" />
            <span>
              残り {remainingCalls}/{currentPlan.dailyCalls}回
            </span>
          </span>

          {callState === "connected" && (
            <>
              <span
                className={`cloud-chip font-mono ${
                  remainingSeconds <= 20 ? "cloud-chip-pink animate-pulse" : "cloud-chip-lilac"
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{formatDuration(remainingSeconds)}</span>
              </span>

              <span className="cloud-chip cloud-chip-amber">
                <Wand2 className="w-3.5 h-3.5" />
                <span>{evolutionInfo.title}</span>
              </span>
            </>
          )}
        </GlassCard>

        {/* 気分タグ＆プライベートスペース作成バー */}
        {!activeReunionToken && (
          <MatchingModeBar
            isPro={profile.is_pro}
            isIdle={callState === "idle"}
            moodTag={moodTag}
            onSelectMoodTag={setMoodTag}
            privateSpaceCode={privateSpaceCode}
            onCreatePrivateSpace={handleCreatePrivateSpace}
            onExitPrivateSpace={handleExitPrivateSpace}
            onOpenProModal={openProModal}
          />
        )}

        {/* 再会パス発行カード */}
        {issuedReunionUrl && (
          <GlassCard className="w-full max-w-xl !p-4">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-extrabold text-[#a54f69] flex items-center gap-1.5">
                <Heart className="w-4 h-4 fill-[#f3a5bd] text-[#d66688]" />
                一期一会・再会パスが発行されました！（7日間有効）
              </span>
              <SoftButton
                type="button"
                variant="text"
                onClick={() => setIssuedReunionUrl(null)}
                className="!py-1 !px-2"
              >
                閉じる
              </SoftButton>
            </div>
            <p className="text-[11px] mb-2.5" style={{ color: "var(--cloud-muted)" }}>
              お互いが「また話したい」を押したため専用リンクが生成されました。保存しておくと2人だけで再会できます。
            </p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={issuedReunionUrl}
                className="cloud-input font-mono text-xs !min-h-[42px]"
              />
              <PillButton
                type="button"
                tone="pink"
                onClick={copyReunionUrl}
                className="!min-h-[42px] !px-4 flex items-center gap-1.5 text-xs whitespace-nowrap text-[#a54f69]"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedLink ? "コピー完了" : "コピー"}
              </PillButton>
            </div>
          </GlassCard>
        )}

        {/* メイン通話エリア（デュアル・グラスビューポート） */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
          {/* 相手側カード */}
          <GlassCard
            elevated={callState === "connected"}
            className="weet-viewport-card"
          >
            <div className="cloud-chip !min-h-[28px] !px-2.5 text-[11px] font-extrabold text-[#6b5692] absolute top-3.5 left-3.5 z-10">
              <span
                className={`w-2 h-2 rounded-full ${
                  callState === "connected" ? "bg-emerald-400 animate-pulse" : "bg-[#b9b4c7]"
                }`}
              />
              <span>PARTNER</span>
            </div>

            {partnerReunionAgree && callState === "connected" && !privateSpaceCode && (
              profile.is_pro ? (
                <span className="cloud-chip cloud-chip-pink !min-h-[28px] !px-2.5 text-[11px] font-extrabold absolute top-3.5 right-3.5 z-10 animate-bounce">
                  相手も「また話したい」♡
                </span>
              ) : (
                <PillButton
                  type="button"
                  tone="pink"
                  onClick={() => openProModal("相手が「また話したい♡」を送っています！PROでロック解除して再会しよう")}
                  className="!min-h-[30px] !px-3 text-[11px] absolute top-3.5 right-3.5 z-10 animate-bounce text-[#a54f69]"
                >
                  🔒 相手が「また話したい♡」送信！（PROで解除）
                </PillButton>
              )
            )}

            {callState === "connected" && (
              <PillButton
                type="button"
                tone="plain"
                onClick={() => setReportModalOpen(true)}
                className="!min-h-[30px] !px-3 text-[11px] absolute bottom-3.5 right-3.5 z-10 flex items-center gap-1 text-[#a54f69]"
                title="不快な相手を通報・ブロック"
              >
                <Flag className="w-3 h-3" />
                <span>通報</span>
              </PillButton>
            )}

            <canvas ref={remoteCanvasRef} width={480} height={360} className="w-full h-full object-cover" />
            <audio ref={remoteAudioRef} autoPlay playsInline suppressHydrationWarning />

            {callState !== "connected" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/45 backdrop-blur-md p-4 text-center">
                {callState === "searching" ? (
                  <div className="flex flex-col items-center">
                    <div className="mb-3 animate-bounce">
                      <RemoMascot width={136} emotion="excited" />
                    </div>
                    <p className="text-sm font-extrabold" style={{ color: "var(--cloud-ink)" }}>
                      {privateSpaceCode
                        ? "友達の入室を待機中..."
                        : activeReunionToken
                        ? "相手の入室を待機中..."
                        : "お話し相手を探しています..."}
                    </p>
                    <p className="text-[11px] font-semibold mt-1" style={{ color: "var(--cloud-muted)" }}>
                      完全匿名・暗号化リレー準備完了
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center">
                    <div className="mb-2.5 opacity-90">
                      <RemoMascot width={96} emotion="neutral" />
                    </div>
                    <p className="text-xs font-bold" style={{ color: "var(--cloud-muted)" }}>
                      まだつながっていません
                    </p>
                  </div>
                )}
              </div>
            )}
          </GlassCard>

          {/* 自分側カード */}
          <GlassCard
            className="weet-viewport-card"
            style={{
              boxShadow: `0 14px 40px ${theme.glow}, -4px -4px 12px rgba(255, 255, 255, 0.85)`,
            }}
          >
            <div className="cloud-chip cloud-chip-sky !min-h-[28px] !px-2.5 text-[11px] font-extrabold absolute top-3.5 left-3.5 z-10">
              <span className="w-2 h-2 rounded-full bg-sky-400" />
              <span>YOU（カメラ非公開）</span>
            </div>

            {currentSpeciesMeta && (
              <div className="cloud-chip !min-h-[28px] !px-2.5 text-[11px] font-bold absolute top-3.5 right-3.5 z-10">
                {currentSpeciesMeta.emoji} {currentSpeciesMeta.label}
              </div>
            )}

            <video ref={localVideoRef} className="hidden" playsInline muted />
            <canvas ref={localCanvasRef} width={480} height={360} className="w-full h-full object-cover" />
          </GlassCard>
        </div>

        {/* ステータスインジケーターピル */}
        <div className="cloud-chip !min-h-[36px] !px-4">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              callState === "connected"
                ? "bg-emerald-400 animate-pulse"
                : callState === "searching"
                ? "bg-amber-400 animate-ping"
                : isAiReady
                ? "bg-sky-400"
                : "bg-[#b9b4c7]"
            }`}
          />
          <p className="text-xs font-bold" style={{ color: "var(--cloud-ink)" }}>
            {statusText}
          </p>
        </div>

        <ProFeaturesBar
          isPro={profile.is_pro}
          voicePreset={voicePreset}
          onSelectVoice={handleSelectVoice}
          isConnected={callState === "connected"}
          activeTopic={activeTopic}
          onDrawTopic={handleDrawTopic}
          onOpenProModal={openProModal}
        />

        <AvatarControls
          isPro={profile.is_pro}
          onOpenProModal={openProModal}
          species={species}
          setSpecies={setSpecies}
          theme={theme}
          setTheme={setTheme}
          avatarStyle={avatarStyle}
          setAvatarStyle={setAvatarStyle}
          callState={callState}
          isAiReady={isAiReady}
          remainingCalls={remainingCalls}
          reunionValid={reunionValid}
          activeReunionToken={activeReunionToken}
          myReunionAgree={myReunionAgree}
          isMuted={isMuted}
          onStartSearch={() => startSearch()}
          onToggleReunionAgree={handleToggleReunionAgree}
          onSkipToNext={() => skipToNext(true)}
          onToggleMute={toggleMute}
          onEndCall={endCall}
        />
      </div>
    </AmbientBackground>
  );
}
