import React, { useState, useEffect, useRef, useCallback } from "react";
import { Play, Pause, Mic, RotateCcw, Volume2, Info, Ear } from "lucide-react";

// --- 한글 처리 및 간이 G2P(발음 변환) 로직 ---
const CHOSEONG = [
  "ㄱ",
  "ㄲ",
  "ㄴ",
  "ㄷ",
  "ㄸ",
  "ㄹ",
  "ㅁ",
  "ㅂ",
  "ㅃ",
  "ㅅ",
  "ㅆ",
  "ㅇ",
  "ㅈ",
  "ㅉ",
  "ㅊ",
  "ㅋ",
  "ㅌ",
  "ㅍ",
  "ㅎ",
];
const JUNGSEONG = [
  "ㅏ",
  "ㅐ",
  "ㅑ",
  "ㅒ",
  "ㅓ",
  "ㅔ",
  "ㅕ",
  "ㅖ",
  "ㅗ",
  "ㅘ",
  "ㅙ",
  "ㅚ",
  "ㅛ",
  "ㅜ",
  "ㅝ",
  "ㅞ",
  "ㅟ",
  "ㅠ",
  "ㅡ",
  "ㅢ",
  "ㅣ",
];
const JONGSEONG = [
  "",
  "ㄱ",
  "ㄲ",
  "ㄳ",
  "ㄴ",
  "ㄵ",
  "ㄶ",
  "ㄷ",
  "ㄹ",
  "ㄺ",
  "ㄻ",
  "ㄼ",
  "ㄽ",
  "ㄾ",
  "ㄿ",
  "ㅀ",
  "ㅁ",
  "ㅂ",
  "ㅄ",
  "ㅅ",
  "ㅆ",
  "ㅇ",
  "ㅈ",
  "ㅊ",
  "ㅋ",
  "ㅌ",
  "ㅍ",
  "ㅎ",
];

// 대표음 변환 규칙 (종성)
const repJong = {
  ㄲ: "ㄱ",
  ㅋ: "ㄱ",
  ㄳ: "ㄱ",
  ㄺ: "ㄱ",
  ㅅ: "ㄷ",
  ㅆ: "ㄷ",
  ㅈ: "ㄷ",
  ㅊ: "ㄷ",
  ㅌ: "ㄷ",
  ㅎ: "ㄷ",
  ㅍ: "ㅂ",
  ㅄ: "ㅂ",
  ㄿ: "ㅂ",
  ㄻ: "ㅁ",
  ㄵ: "ㄴ",
  ㄶ: "ㄴ",
  ㄼ: "ㄹ",
  ㄽ: "ㄹ",
  ㄾ: "ㄹ",
  ㅀ: "ㄹ",
};

function decomposeToSyllables(text) {
  const result = [];
  for (let i = 0; i < text.length; i++) {
    let charCode = text.charCodeAt(i);
    if (charCode >= 0xac00 && charCode <= 0xd7a3) {
      charCode -= 0xac00;
      const jong = charCode % 28;
      const jung = ((charCode - jong) / 28) % 21;
      const cho = ((charCode - jong) / 28 - jung) / 21;
      result.push({
        orig: text[i],
        cho: CHOSEONG[cho],
        jung: JUNGSEONG[jung],
        jong: JONGSEONG[jong] || "",
        isHangul: true,
      });
    } else if (text[i].trim() !== "") {
      result.push({ orig: text[i], char: text[i], isHangul: false });
    }
  }
  return result;
}

// 음운 변동 규칙 적용 (연음, 비음화, 유음화 등 기초적 수준)
function applyPhonologicalRules(syllables) {
  let arr = JSON.parse(JSON.stringify(syllables)); // 깊은 복사

  for (let i = 0; i < arr.length - 1; i++) {
    let curr = arr[i];
    let next = arr[i + 1];

    if (!curr.isHangul || !next.isHangul) continue;

    // 1. 연음: 앞 종성이 있고 뒤 초성이 'ㅇ'인 경우
    if (curr.jong !== "" && next.cho === "ㅇ") {
      next.cho = curr.jong; // 복잡한 겹받침 연음 처리는 생략 (단순화)
      curr.jong = "";
      // 대표음 변환 방지, 원래 소리 유지 (예: 맛이 -> 마시)
      // 여기서는 'ㅅ'이 'ㅅ'으로 넘어감. (단, ㄷ->ㅈ 구개음화 등은 생략)
      if (next.cho === "ㅅ") next.cho = "ㅅ"; // 명시적
    } else if (curr.jong !== "") {
      // 2. 평폐쇄음화 (대표음으로 변환) - 연음되지 않은 종성들
      curr.jong = repJong[curr.jong] || curr.jong;

      // 3. 자음동화 (비음화, 유음화)
      if (curr.jong === "ㄱ" && (next.cho === "ㄴ" || next.cho === "ㅁ"))
        curr.jong = "ㅇ";
      if (curr.jong === "ㄷ" && (next.cho === "ㄴ" || next.cho === "ㅁ"))
        curr.jong = "ㄴ";
      if (curr.jong === "ㅂ" && (next.cho === "ㄴ" || next.cho === "ㅁ"))
        curr.jong = "ㅁ";

      if (curr.jong === "ㄴ" && next.cho === "ㄹ") {
        curr.jong = "ㄹ";
        next.cho = "ㄹ";
      } // 신라 -> 실라
      if (curr.jong === "ㄹ" && next.cho === "ㄴ") {
        next.cho = "ㄹ";
      } // 칼날 -> 칼랄

      // 4. 경음화 (된소리되기 - 간략화)
      const isPlosive = (j) => j === "ㄱ" || j === "ㄷ" || j === "ㅂ";
      const isLeni = (c) =>
        c === "ㄱ" || c === "ㄷ" || c === "ㅂ" || c === "ㅅ" || c === "ㅈ";
      const toFortis = { ㄱ: "ㄲ", ㄷ: "ㄸ", ㅂ: "ㅃ", ㅅ: "ㅆ", ㅈ: "ㅉ" };
      if (isPlosive(curr.jong) && isLeni(next.cho)) {
        next.cho = toFortis[next.cho];
      }
    }
  }
  // 마지막 종성 평폐쇄음화
  let last = arr[arr.length - 1];
  if (last && last.isHangul && last.jong !== "") {
    last.jong = repJong[last.jong] || last.jong;
  }

  // 표시용 발음 조합 (한글 조합 공식)
  arr.forEach((item) => {
    if (item.isHangul) {
      const choIdx = CHOSEONG.indexOf(item.cho);
      const jungIdx = JUNGSEONG.indexOf(item.jung);
      const jongIdx = JONGSEONG.indexOf(item.jong);

      if (choIdx !== -1 && jungIdx !== -1) {
        const charCode =
          0xac00 + choIdx * 21 * 28 + jungIdx * 28 + Math.max(0, jongIdx);
        item.pronunciation = String.fromCharCode(charCode);
      } else {
        item.pronunciation = item.orig;
      }
    } else {
      item.pronunciation = item.char;
    }
  });

  return arr;
}

// --- 조음 타겟(Articulatory Targets) 정의 ---
// jaw: 턱 열림 (0: 닫힘, 1: 활짝 열림)
// lipRounding: 입술 둥글게 내밀기 (0: 평순, 1: 원순)
// lipClosure: 입술 닫힘 (0: 열림, 1: 닫힘 - 턱 열림 무시하고 입술만 다묾)
// tongueTip: 혀 끝 (0: 아래 치아 뒤, 1: 윗 치조/입천장에 닿음)
// tongueBodyX: 혀 몸통 전후 (0: 뒤(인두쪽), 1: 앞(경구개쪽))
// tongueBodyY: 혀 몸통 상하 (0: 아래, 1: 위(입천장쪽))
// velum: 연구개 (0: 내려감(비음 통로 개방), 1: 올라감(비강 차단))
// vocalFolds: 성대 진동 (0: 무성, 1: 유성)

const defaultTarget = {
  jaw: 0.1,
  lipRounding: 0,
  lipClosure: 0,
  tongueTip: 0,
  tongueBodyX: 0.5,
  tongueBodyY: 0.3,
  velum: 1,
  vocalFolds: 0,
};

const targets = {
  // 자음
  ㄱ: { ...defaultTarget, tongueBodyX: 0.1, tongueBodyY: 1, velum: 1 },
  ㄲ: { ...defaultTarget, tongueBodyX: 0.1, tongueBodyY: 1, velum: 1 },
  ㅋ: { ...defaultTarget, tongueBodyX: 0.1, tongueBodyY: 1, velum: 1 },
  ㅇ: {
    ...defaultTarget,
    tongueBodyX: 0.1,
    tongueBodyY: 1,
    velum: 0,
    vocalFolds: 1,
  }, // 종성 비음
  ㄷ: { ...defaultTarget, jaw: 0.1, tongueTip: 1, tongueBodyX: 0.7, velum: 1 },
  ㄸ: { ...defaultTarget, jaw: 0.1, tongueTip: 1, tongueBodyX: 0.7, velum: 1 },
  ㅌ: { ...defaultTarget, jaw: 0.1, tongueTip: 1, tongueBodyX: 0.7, velum: 1 },
  ㄴ: {
    ...defaultTarget,
    jaw: 0.1,
    tongueTip: 1,
    tongueBodyX: 0.7,
    velum: 0,
    vocalFolds: 1,
  },
  ㄹ: {
    ...defaultTarget,
    jaw: 0.2,
    tongueTip: 0.85,
    tongueBodyX: 0.6,
    tongueBodyY: 0.6,
    vocalFolds: 1,
  }, // 치조 접근/탄음
  ㅂ: { ...defaultTarget, jaw: 0.1, lipClosure: 1, velum: 1 },
  ㅃ: { ...defaultTarget, jaw: 0.1, lipClosure: 1, velum: 1 },
  ㅍ: { ...defaultTarget, jaw: 0.1, lipClosure: 1, velum: 1 },
  ㅁ: { ...defaultTarget, jaw: 0.1, lipClosure: 1, velum: 0, vocalFolds: 1 },
  ㅅ: {
    ...defaultTarget,
    jaw: 0.15,
    tongueTip: 0.9,
    tongueBodyX: 0.8,
    velum: 1,
  }, // 마찰
  ㅆ: {
    ...defaultTarget,
    jaw: 0.1,
    tongueTip: 0.95,
    tongueBodyX: 0.8,
    velum: 1,
  },
  ㅈ: {
    ...defaultTarget,
    jaw: 0.15,
    tongueTip: 0.9,
    tongueBodyX: 0.7,
    tongueBodyY: 0.8,
    velum: 1,
  },
  ㅉ: {
    ...defaultTarget,
    jaw: 0.15,
    tongueTip: 0.9,
    tongueBodyX: 0.7,
    tongueBodyY: 0.8,
    velum: 1,
  },
  ㅊ: {
    ...defaultTarget,
    jaw: 0.15,
    tongueTip: 0.9,
    tongueBodyX: 0.7,
    tongueBodyY: 0.8,
    velum: 1,
  },
  ㅎ: { ...defaultTarget, jaw: 0.3, vocalFolds: 0, velum: 1 }, // 성문 마찰

  // 모음
  ㅏ: {
    jaw: 0.8,
    lipRounding: 0,
    lipClosure: 0,
    tongueTip: 0,
    tongueBodyX: 0.3,
    tongueBodyY: 0.1,
    velum: 1,
    vocalFolds: 1,
  },
  ㅓ: {
    jaw: 0.5,
    lipRounding: 0,
    lipClosure: 0,
    tongueTip: 0,
    tongueBodyX: 0.2,
    tongueBodyY: 0.4,
    velum: 1,
    vocalFolds: 1,
  },
  ㅗ: {
    jaw: 0.3,
    lipRounding: 1,
    lipClosure: 0,
    tongueTip: 0,
    tongueBodyX: 0.2,
    tongueBodyY: 0.7,
    velum: 1,
    vocalFolds: 1,
  },
  ㅜ: {
    jaw: 0.1,
    lipRounding: 1,
    lipClosure: 0,
    tongueTip: 0,
    tongueBodyX: 0.1,
    tongueBodyY: 0.9,
    velum: 1,
    vocalFolds: 1,
  },
  ㅡ: {
    jaw: 0.2,
    lipRounding: 0,
    lipClosure: 0,
    tongueTip: 0,
    tongueBodyX: 0.5,
    tongueBodyY: 0.8,
    velum: 1,
    vocalFolds: 1,
  },
  ㅣ: {
    jaw: 0.1,
    lipRounding: 0,
    lipClosure: 0,
    tongueTip: 0,
    tongueBodyX: 0.9,
    tongueBodyY: 0.9,
    velum: 1,
    vocalFolds: 1,
  },
  ㅐ: {
    jaw: 0.6,
    lipRounding: 0,
    lipClosure: 0,
    tongueTip: 0,
    tongueBodyX: 0.8,
    tongueBodyY: 0.3,
    velum: 1,
    vocalFolds: 1,
  },
  ㅔ: {
    jaw: 0.4,
    lipRounding: 0,
    lipClosure: 0,
    tongueTip: 0,
    tongueBodyX: 0.8,
    tongueBodyY: 0.5,
    velum: 1,
    vocalFolds: 1,
  },
  // 이중모음 (단모음 근사)
  ㅑ: {
    jaw: 0.8,
    lipRounding: 0,
    lipClosure: 0,
    tongueTip: 0,
    tongueBodyX: 0.3,
    tongueBodyY: 0.1,
    velum: 1,
    vocalFolds: 1,
  },
  ㅕ: {
    jaw: 0.5,
    lipRounding: 0,
    lipClosure: 0,
    tongueTip: 0,
    tongueBodyX: 0.2,
    tongueBodyY: 0.4,
    velum: 1,
    vocalFolds: 1,
  },
  ㅛ: {
    jaw: 0.3,
    lipRounding: 1,
    lipClosure: 0,
    tongueTip: 0,
    tongueBodyX: 0.2,
    tongueBodyY: 0.7,
    velum: 1,
    vocalFolds: 1,
  },
  ㅠ: {
    jaw: 0.1,
    lipRounding: 1,
    lipClosure: 0,
    tongueTip: 0,
    tongueBodyX: 0.1,
    tongueBodyY: 0.9,
    velum: 1,
    vocalFolds: 1,
  },
  ㅘ: {
    jaw: 0.8,
    lipRounding: 0.5,
    lipClosure: 0,
    tongueTip: 0,
    tongueBodyX: 0.3,
    tongueBodyY: 0.1,
    velum: 1,
    vocalFolds: 1,
  },
  ㅝ: {
    jaw: 0.5,
    lipRounding: 0.5,
    lipClosure: 0,
    tongueTip: 0,
    tongueBodyX: 0.2,
    tongueBodyY: 0.4,
    velum: 1,
    vocalFolds: 1,
  },
};

export default function App() {
  const [inputText, setInputText] = useState("신라");
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(0.5);

  // UI 상태
  const [analyzedSyllables, setAnalyzedSyllables] = useState([]);
  const [currentSyllableIndex, setCurrentSyllableIndex] = useState(0);
  const [currentPhoneme, setCurrentPhoneme] = useState("");
  const [isRecording, setIsRecording] = useState(false);

  const canvasRef = useRef(null);
  const requestRef = useRef();

  const stateRef = useRef({
    syllables: [],
    sylIndex: 0,
    phase: 0, // 0: cho, 1: jung, 2: jong, 3: pause
    timeInPhase: 0,
    currentArtic: { ...defaultTarget },
    targetArtic: { ...defaultTarget },
    particles: [],
  });

  const startRecording = useCallback(() => {
    if (
      !("webkitSpeechRecognition" in window) &&
      !("SpeechRecognition" in window)
    ) {
      alert(
        "이 브라우저는 음성 인식을 지원하지 않습니다. Chrome을 사용해주세요.",
      );
      return;
    }

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.lang = "ko-KR";
    recognition.interimResults = false;

    recognition.onstart = () => setIsRecording(true);
    recognition.onresult = (event) => {
      setInputText(event.results[0][0].transcript);
      setIsPlaying(false);
    };
    recognition.onerror = () => setIsRecording(false);
    recognition.onend = () => setIsRecording(false);
    recognition.start();
  }, []);

  const resetSimulation = useCallback(() => {
    const rawDecomposed = decomposeToSyllables(inputText);
    const rulesApplied = applyPhonologicalRules(rawDecomposed);

    setAnalyzedSyllables(rulesApplied);
    stateRef.current.syllables = rulesApplied;
    stateRef.current.sylIndex = 0;
    stateRef.current.phase = 0;
    stateRef.current.timeInPhase = 0;
    setCurrentSyllableIndex(0);
    setCurrentPhoneme("");
    setIsPlaying(false);
  }, [inputText]);

  useEffect(() => {
    resetSimulation();
  }, [resetSimulation]);

  const animate = useCallback(
    (time) => {
      const state = stateRef.current;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      const cw = canvas.width;
      const ch = canvas.height;

      // --- 애니메이션 타이밍 업데이트 ---
      if (isPlaying && state.syllables.length > 0) {
        const deltaTime = 16 * playbackSpeed;
        state.timeInPhase += deltaTime;

        const currentSyl = state.syllables[state.sylIndex];
        const phaseDuration = 400; // 음소당 시간

        if (currentSyl && currentSyl.isHangul) {
          if (state.phase === 0) {
            state.targetArtic = targets[currentSyl.cho] || defaultTarget;
            setCurrentPhoneme(currentSyl.cho);
          } else if (state.phase === 1) {
            state.targetArtic = targets[currentSyl.jung] || defaultTarget;
            setCurrentPhoneme(currentSyl.jung);
          } else if (state.phase === 2) {
            if (currentSyl.jong) {
              state.targetArtic = targets[currentSyl.jong] || defaultTarget;
              setCurrentPhoneme(currentSyl.jong);
            } else {
              state.timeInPhase += deltaTime * 2; // 종성 없으면 스킵 가속
            }
          } else {
            state.targetArtic = defaultTarget;
            setCurrentPhoneme("-");
          }
        } else {
          state.targetArtic = defaultTarget;
          setCurrentPhoneme(" ");
        }

        if (state.timeInPhase > phaseDuration) {
          state.timeInPhase = 0;
          state.phase++;
          if (state.phase > 3) {
            state.phase = 0;
            state.sylIndex++;
            setCurrentSyllableIndex(state.sylIndex);
            if (state.sylIndex >= state.syllables.length) {
              setIsPlaying(false);
              state.sylIndex = 0;
              state.currentArtic = { ...defaultTarget };
            }
          }
        }

        // 부드러운 이동 (Interpolation)
        const interpRate = 0.15 * playbackSpeed;
        for (const key in state.currentArtic) {
          state.currentArtic[key] +=
            (state.targetArtic[key] - state.currentArtic[key]) * interpRate;
        }
      } else if (!isPlaying) {
        for (const key in state.currentArtic) {
          state.currentArtic[key] +=
            (defaultTarget[key] - state.currentArtic[key]) * 0.1;
        }
      }

      const a = state.currentArtic;

      // --- 렌더링 시작 ---
      ctx.clearRect(0, 0, cw, ch);
      ctx.fillStyle = "#0f172a"; // 배경
      ctx.fillRect(0, 0, cw, ch);

      const cx = cw / 2;
      const cy = ch / 2;
      const scale = Math.min(cw, ch) / 380;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);

      // 1. 공기역학(CFD) 파티클 시스템
      if (
        Math.random() < 0.8 * playbackSpeed &&
        (isPlaying || state.particles.length > 0)
      ) {
        state.particles.push({
          x: -20 + Math.random() * 40,
          y: 180,
          vy: -2 - Math.random() * 2,
          vx: 0,
          life: 1.0,
          isVocalized: a.vocalFolds > 0.5,
        });
      }

      const isLipClosed = a.lipClosure > 0.8;
      const isTipClosed = a.tongueTip > 0.85;
      const isBackClosed = a.tongueBodyY > 0.85 && a.tongueBodyX < 0.2;
      const isVelumClosed = a.velum > 0.5;

      ctx.globalCompositeOperation = "screen";
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 0.01 * playbackSpeed;

        if (p.y < 120 && p.y > 100 && a.vocalFolds > 0.2) {
          p.vx += Math.sin(p.y * 0.5) * 1.5;
          p.isVocalized = true;
        }

        if (p.y < -20 && p.x > -40 && p.x < 0) {
          if (isVelumClosed) {
            p.vx += 1.5;
            p.vy += 0.5;
          } else {
            if (Math.random() > 0.5)
              p.vy -= 1; // 비강
            else p.vx += 1; // 구강
          }
        }

        if (p.x > 0 && p.y > -50 && p.y < 50) {
          p.vy = Math.sin(p.x * 0.05) * -1;
          if (isBackClosed && p.x < 20) {
            p.vx *= 0.5;
            p.vy *= 0.5;
            p.life -= 0.02;
          } else if (isTipClosed && p.x > 40 && p.x < 70) {
            p.vx *= 0.5;
            p.vy *= 0.5;
            p.life -= 0.02;
          } else if (isLipClosed && p.x > 80) {
            p.vx *= 0.2;
            p.vy *= 0.2;
            p.life -= 0.05;
          } else {
            p.vx = 3;
            if (a.jaw < 0.3 && a.tongueTip > 0.5) p.vx += 2; // 마찰 가속
          }
        }

        if (p.x > 120) {
          p.vx *= 1.05;
          p.vy += -0.5 + Math.random();
        }

        if (p.life <= 0 || p.x > 200 || p.y < -150) {
          state.particles.splice(i, 1);
          continue;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, 2 + p.life * 2, 0, Math.PI * 2);

        let r = 0,
          g = 150,
          b = 255;
        if (p.isVocalized) {
          r = 255;
          g = 50 + p.life * 100;
          b = 50;
        } else if (Math.sqrt(p.vx * p.vx + p.vy * p.vy) > 4) {
          r = 255;
          g = 255;
          b = 0;
        }
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${p.life * 0.6})`;
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";

      // --- 해부학적 구조 렌더링 함수 ---
      const drawFilledPath = (points, fillColor, strokeColor = null) => {
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) {
          if (points[i].cp1x !== undefined)
            ctx.bezierCurveTo(
              points[i].cp1x,
              points[i].cp1y,
              points[i].cp2x,
              points[i].cp2y,
              points[i].x,
              points[i].y,
            );
          else if (points[i].qcx !== undefined)
            ctx.quadraticCurveTo(
              points[i].qcx,
              points[i].qcy,
              points[i].x,
              points[i].y,
            );
          else ctx.lineTo(points[i].x, points[i].y);
        }
        if (fillColor) {
          ctx.fillStyle = fillColor;
          ctx.fill();
        }
        if (strokeColor) {
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = 2;
          ctx.lineJoin = "round";
          ctx.stroke();
        }
      };

      // 색상 정의
      const skinColor = "#e4c4bc"; // 머리/턱 바탕
      const hardColor = "#cbd5e1"; // 뼈/연골/치아
      const lipColor = "#b55858"; // 입술
      const velumColor = "#e2b3b3"; // 연구개

      // 1. 머리 고정 부위 (윗입술, 경구개)
      const upperLipX = 90 + a.lipRounding * 12;
      const upperLipY = 10;

      // 경구개 및 이마 구조
      const hardPalate = [
        { x: 10, y: -25 }, // 입천장 뒤쪽
        { x: 30, y: -30, cp1x: 15, cp1y: -28, cp2x: 20, cp2y: -30 },
        { x: 50, y: -20, cp1x: 40, cp1y: -30, cp2x: 45, cp2y: -25 }, // 치조(Alveolar)
        { x: 65, y: -15, qcx: 55, qcy: -15 }, // 윗몸
        { x: 75, y: -15 }, // 입술 안쪽으로
        { x: upperLipX, y: upperLipY, cp1x: 75, cp1y: -5, cp2x: 85, cp2y: 5 }, // 윗입술 안->밖 (둥글게)
        { x: 95, y: -15, qcx: upperLipX + 5, qcy: -5 }, // 인중
        { x: 105, y: -40, cp1x: 90, cp1y: -25, cp2x: 110, cp2y: -30 }, // 코
        { x: 100, y: -100, qcx: 100, qcy: -80 },
        { x: -60, y: -100 }, // 화면 밖
        { x: -60, y: -25 },
      ];
      drawFilledPath(hardPalate, skinColor);

      // 윗입술 강조 채색
      const upperLipShape = [
        { x: 65, y: -15 },
        { x: upperLipX, y: upperLipY, qcx: 75, qcy: -5 },
        { x: 95, y: -15, qcx: upperLipX + 5, qcy: -5 },
        { x: 80, y: -20, qcx: 85, qcy: -20 },
      ];
      drawFilledPath(upperLipShape, lipColor);

      // [신규] 윗니(Teeth) 추가
      ctx.fillStyle = hardColor;
      ctx.fillRect(52, -20, 8, 12);
      ctx.strokeStyle = "#94a3b8";
      ctx.strokeRect(52, -20, 8, 12);

      // 연구개 (Velum)
      const velumTipX = -10 - (1 - a.velum) * 15;
      const velumTipY = -15 + (1 - a.velum) * 20;
      const velum = [
        { x: 10, y: -25 },
        { x: 15, y: -15 },
        { x: velumTipX, y: velumTipY, qcx: 5, qcy: -15 },
        { x: 0, y: -25, qcx: -5, qcy: -25 },
      ];
      drawFilledPath(velum, velumColor);

      // 인두 벽
      drawFilledPath(
        [
          { x: -35, y: -80 },
          { x: -30, y: -40 },
          { x: -35, y: 10, qcx: -30, qcy: -10 },
          { x: -30, y: 60 },
          { x: -30, y: 150 },
        ],
        null,
        skinColor,
      );

      // 2. 턱 & 아랫입술 (동적)
      const jawDrop = a.jaw * 40;
      const lowerLipX = 90 + a.lipRounding * 12 - a.lipClosure * 15;
      const lowerLipY = 30 + jawDrop - a.lipClosure * 20;

      const jawShape = [
        { x: 55, y: 40 + jawDrop }, // 혀 아래 바닥
        { x: 70, y: 20 + jawDrop }, // 잇몸 안쪽
        { x: 75, y: 25 + jawDrop }, // 입술 안
        { x: lowerLipX, y: lowerLipY, qcx: 80, qcy: 28 + jawDrop }, // 아랫입술 안->밖
        { x: 90, y: 55 + jawDrop, qcx: lowerLipX - 5, qcy: 40 + jawDrop }, // 턱선 시작
        { x: 95, y: 70 + jawDrop, qcx: 95, qcy: 60 + jawDrop }, // 턱 끝
        {
          x: 60,
          y: 90 + jawDrop,
          cp1x: 80,
          cp1y: 90 + jawDrop,
          cp2x: 70,
          cp2y: 95 + jawDrop,
        }, // 턱 아래
        { x: 20, y: 100 + jawDrop / 2, qcx: 30, qcy: 90 + jawDrop },
        { x: 20, y: 150 },
        { x: -60, y: 150 },
        { x: -60, y: 40 + jawDrop }, // 화면 밖 채우기
      ];
      drawFilledPath(jawShape, skinColor);

      // 아랫입술 강조 채색
      const lowerLipShape = [
        { x: 70, y: 20 + jawDrop },
        { x: lowerLipX, y: lowerLipY, qcx: 80, qcy: 28 + jawDrop },
        { x: 90, y: 55 + jawDrop, qcx: lowerLipX - 5, qcy: 40 + jawDrop },
        { x: 80, y: 45 + jawDrop, qcx: 80, qcy: 50 + jawDrop },
      ];
      drawFilledPath(lowerLipShape, lipColor);

      // [신규] 아랫니(Teeth) 추가
      ctx.fillStyle = hardColor;
      ctx.fillRect(56, 15 + jawDrop, 8, -12);
      ctx.strokeStyle = "#94a3b8";
      ctx.strokeRect(56, 15 + jawDrop, 8, -12);

      // 3. 혀 (Tongue) - 윤곽선과 입체감 강화
      const tbX = -20 + a.tongueBodyX * 50;
      const tbY = 40 - a.tongueBodyY * 40 + jawDrop * 0.5;

      // 혀 끝 계산 (치조 접근/부착 시뮬레이션)
      const tipX = 50 + tbX * 0.4 + a.tongueTip * 15;
      const tipY = 25 + jawDrop * 0.8 - a.tongueTip * 45;

      const tongueShape = [
        { x: 55, y: 40 + jawDrop }, // 턱 바닥 고정
        // 혀 끝 (세밀화)
        {
          x: tipX,
          y: tipY,
          cp1x: 60,
          cp1y: 35 + jawDrop,
          cp2x: tipX,
          cp2y: tipY + 8,
        },
        // 혀 몸통 상단
        {
          x: tbX,
          y: tbY,
          cp1x: tipX - 12,
          cp1y: tipY - 5,
          cp2x: tbX + 20,
          cp2y: tbY,
        },
        // 혀 뿌리
        { x: -15, y: 40 + jawDrop * 0.2, qcx: tbX - 25, qcy: tbY + 15 },
        // 후두개 근처
        { x: -5, y: 80 + jawDrop * 0.2, qcx: -20, qcy: 60 },
        { x: 20, y: 100 + jawDrop / 2, qcx: 5, qcy: 90 },
      ];

      // 혀 채우기 (명확한 구분을 위해 붉은 계열)
      drawFilledPath(tongueShape, "#e15b64", "#7f1d1d"); // 안쪽 진한 분홍, 외곽선 어두운 붉은색

      // 4. 성대
      const vfVibration =
        a.vocalFolds > 0.5 && isPlaying ? Math.sin(Date.now() / 20) * 3 : 0;

      ctx.beginPath();
      ctx.moveTo(-10, 100);
      ctx.lineTo(-20, 120);
      ctx.lineTo(-20, 150);
      ctx.moveTo(-30, 60);
      ctx.lineTo(-30, 150);
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-25, 110);
      ctx.lineTo(-15 + vfVibration, 110);
      ctx.lineWidth = 4;
      ctx.strokeStyle = a.vocalFolds > 0.5 ? "#fbbf24" : "#94a3b8";
      ctx.stroke();

      if (a.vocalFolds > 0.5 && isPlaying) {
        ctx.beginPath();
        ctx.arc(-20, 110, 8 + Math.random() * 5, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(251, 191, 36, 0.4)";
        ctx.fill();
      }

      ctx.restore();
      requestRef.current = requestAnimationFrame(animate);
    },
    [isPlaying, playbackSpeed],
  );

  useEffect(() => {
    requestRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(requestRef.current);
  }, [animate]);

  const togglePlay = () => {
    if (
      !isPlaying &&
      stateRef.current.sylIndex >= stateRef.current.syllables.length
    ) {
      resetSimulation();
      setIsPlaying(true); // 리셋 후 바로 재생
    } else {
      setIsPlaying(!isPlaying);
    }
  };

  return (
    <div className="flex flex-col md:flex-row h-screen bg-slate-900 text-slate-100 font-sans p-4 gap-4">
      {/* 좌측 패널 */}
      <div className="w-full md:w-1/3 flex flex-col gap-5 bg-slate-800 p-6 rounded-2xl shadow-xl border border-slate-700">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2 mb-2 text-blue-400">
            <Volume2 /> 조음 및 발음 시뮬레이터
          </h1>
          <p className="text-xs text-slate-400 leading-relaxed">
            입력된 글자가 <b>실제 발음(음운 규칙 적용)</b>될 때 조음 기관(혀,
            입술, 치아)과 기류가 어떻게 변하는지 단면도로 시각화합니다.
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-sm font-semibold text-slate-300">
            텍스트 입력 (예: 신라, 국물, 같이)
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 focus:outline-none focus:border-blue-500 font-bold"
            />
            <button
              onClick={startRecording}
              className={`p-3 rounded-lg transition-colors ${isRecording ? "bg-red-500 animate-pulse" : "bg-slate-700 hover:bg-slate-600"}`}
            >
              <Mic size={20} />
            </button>
          </div>
        </div>

        {/* 발음 분석 결과 창 */}
        <div className="bg-slate-900 p-4 rounded-xl border border-slate-700">
          <div className="text-xs text-slate-400 mb-2 flex items-center gap-1">
            <Ear size={14} /> 발음 변환 결과 (G2P)
          </div>
          <div className="flex flex-wrap gap-3">
            {analyzedSyllables.map((syl, i) => (
              <div key={i} className="flex flex-col items-center">
                <span className="text-slate-500 text-sm">{syl.orig}</span>
                <span className="text-blue-300 font-bold text-lg">
                  [{syl.pronunciation}]
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-center gap-4 mt-2">
          <button
            onClick={togglePlay}
            className="flex-1 flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-bold transition-all"
          >
            {isPlaying ? <Pause size={18} /> : <Play size={18} />}{" "}
            {isPlaying ? "일시정지" : "발음 재생"}
          </button>
          <button
            onClick={() => {
              resetSimulation();
              setIsPlaying(true);
            }}
            className="p-3 bg-slate-700 hover:bg-slate-600 rounded-lg transition-colors"
          >
            <RotateCcw size={20} />
          </button>
        </div>

        <div className="flex flex-col gap-2 bg-slate-900 p-4 rounded-xl border border-slate-700">
          <label className="text-xs font-semibold text-slate-300 flex justify-between">
            <span>배속 (자세히 관찰)</span>
            <span className="text-blue-400 font-mono">
              {playbackSpeed.toFixed(2)}x
            </span>
          </label>
          <input
            type="range"
            min="0.1"
            max="1.0"
            step="0.1"
            value={playbackSpeed}
            onChange={(e) => setPlaybackSpeed(parseFloat(e.target.value))}
            className="w-full accent-blue-500 cursor-pointer"
          />
        </div>

        <div className="mt-auto bg-slate-800/50 p-4 rounded-xl border border-slate-700 text-xs">
          <h3 className="font-semibold text-slate-200 mb-2 flex items-center gap-1">
            <Info size={14} /> 시각화 개선 사항
          </h3>
          <ul className="list-disc list-inside text-slate-400 space-y-1">
            <li>
              <span className="text-white font-bold">치아 추가:</span> 혀끝이
              입천장(치조)에 닿는 위치 확인
            </li>
            <li>
              <span className="text-rose-400 font-bold">
                입술/혀 형태 입체화:
              </span>{" "}
              움직임 경계 명확화
            </li>
            <li>
              <span className="text-blue-300 font-bold">음운 변환:</span> 입력
              문자와 실제 소리(발음) 매핑 기능 적용
            </li>
          </ul>
        </div>
      </div>

      {/* 우측 캔버스 */}
      <div className="flex-1 bg-black rounded-2xl shadow-2xl relative overflow-hidden border border-slate-700 flex flex-col">
        <div className="absolute top-4 left-4 right-4 flex justify-between items-start z-10 pointer-events-none">
          <div className="bg-slate-900/80 backdrop-blur border border-slate-700 p-3 rounded-xl flex gap-2">
            {analyzedSyllables.map((syl, i) => (
              <div
                key={i}
                className={`text-2xl font-bold px-2 py-1 rounded transition-colors ${i === currentSyllableIndex ? "bg-blue-600 text-white" : "text-slate-500"}`}
              >
                {syl.pronunciation}
              </div>
            ))}
          </div>
          <div className="bg-slate-900/80 backdrop-blur border border-slate-700 px-4 py-2 rounded-xl text-center">
            <div className="text-xs text-slate-400 mb-1">진행중인 음소</div>
            <div className="text-3xl font-mono font-bold text-green-400 w-16 h-10 flex items-center justify-center">
              {currentPhoneme || "-"}
            </div>
          </div>
        </div>

        <canvas
          ref={canvasRef}
          width={800}
          height={600}
          className="w-full h-full object-contain"
        />

        <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex gap-4 text-xs font-mono bg-slate-900/80 px-4 py-2 rounded-full border border-slate-700">
          <div className="flex items-center gap-1">
            <span className="w-3 h-3 rounded-full bg-blue-500 opacity-60"></span>{" "}
            일반기류
          </div>
          <div className="flex items-center gap-1">
            <span className="w-3 h-3 rounded-full bg-yellow-400 opacity-80"></span>{" "}
            마찰/파열기류
          </div>
          <div className="flex items-center gap-1">
            <span className="w-3 h-3 rounded-full bg-red-500 opacity-80"></span>{" "}
            성대 진동(유성)
          </div>
        </div>
      </div>
    </div>
  );
}
