import { ref, computed, reactive, watch } from 'vue'
import { defineStore } from 'pinia'
import { MORSE_TABLE, REVERSE_TABLE, textToMorse, morseToText } from '../utils/morse-code'
import type { TrainMode, HistoryEntry, BlindChallengeState, BlindLevelConfig } from '../types'

const BLIND_LEVEL_CONFIGS: BlindLevelConfig[] = [
  { level: 1, name: '入门', charCount: 1, wpm: 10, streakToUpgrade: 3, charPool: 'ETIANMSURWDKGOHVF' },
  { level: 2, name: '初级', charCount: 1, wpm: 12, streakToUpgrade: 3, charPool: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' },
  { level: 3, name: '中级', charCount: 2, wpm: 15, streakToUpgrade: 5, charPool: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' },
  { level: 4, name: '进阶', charCount: 3, wpm: 18, streakToUpgrade: 5, charPool: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789' },
  { level: 5, name: '高级', charCount: 4, wpm: 22, streakToUpgrade: 7, charPool: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789' },
  { level: 6, name: '专家', charCount: 5, wpm: 25, streakToUpgrade: 10, charPool: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789' },
  { level: 7, name: '大师', charCount: 6, wpm: 30, streakToUpgrade: 999, charPool: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789' },
]

const STORAGE_KEY_BLIND = 'morse-blind-challenge'
const STORAGE_KEY_HISTORY = 'morse-blind-history'
const MAX_HISTORY = 50

function loadBlindState(): Partial<BlindChallengeState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_BLIND)
    if (raw) return JSON.parse(raw)
  } catch {}
  return {}
}

function saveBlindState(state: BlindChallengeState) {
  try {
    const { quizText: _, userAnswer: __, ...persist } = state
    localStorage.setItem(STORAGE_KEY_BLIND, JSON.stringify(persist))
  } catch {}
}

function loadBlindHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_HISTORY)
    if (raw) return JSON.parse(raw)
  } catch {}
  return []
}

function saveBlindHistory(entries: HistoryEntry[]) {
  try {
    localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(entries.slice(0, MAX_HISTORY)))
  } catch {}
}

export type LevelChangeDirection = 'up' | 'down' | null

export const useMorseStore = defineStore('morse', () => {
  const inputText = ref('')
  const morseOutput = ref('')
  const decodedText = ref('')
  const wpm = ref(15)
  const frequency = ref(700)
  const volume = ref(0.6)
  const trainMode = ref<TrainMode>('charToCode')
  const history = ref<HistoryEntry[]>([])
  const quizChar = ref('')
  const userAnswer = ref('')
  const score = ref({ correct: 0, total: 0 })
  const isPlaying = ref(false)
  let audioCtx: AudioContext | null = null
  let currentOscillator: OscillatorNode | null = null

  const savedBlind = loadBlindState()
  const blindChallenge = reactive<BlindChallengeState>({
    active: savedBlind.active ?? false,
    level: savedBlind.level ?? 1,
    streak: savedBlind.streak ?? 0,
    maxStreak: savedBlind.maxStreak ?? 0,
    quizText: '',
    userAnswer: '',
    answerInputMode: savedBlind.answerInputMode ?? 'text',
  })

  const blindHistory = ref<HistoryEntry[]>(loadBlindHistory())

  const lastLevelChange = ref<LevelChangeDirection>(null)
  const lastLevelChangeTime = ref(0)

  const currentBlindLevelConfig = computed(() => {
    return BLIND_LEVEL_CONFIGS.find(c => c.level === blindChallenge.level) || BLIND_LEVEL_CONFIGS[0]
  })

  watch(
    () => ({ active: blindChallenge.active, level: blindChallenge.level, streak: blindChallenge.streak, maxStreak: blindChallenge.maxStreak, answerInputMode: blindChallenge.answerInputMode }),
    () => saveBlindState(blindChallenge),
    { deep: true }
  )

  watch(blindHistory, (val) => saveBlindHistory(val), { deep: true })

  const dotDuration = computed(() => 1200 / wpm.value)

  function getAudioCtx(): AudioContext {
    if (!audioCtx) audioCtx = new AudioContext()
    return audioCtx
  }

  function playTone(duration: number): Promise<void> {
    return new Promise(resolve => {
      const ctx = getAudioCtx()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = frequency.value
      gain.gain.value = volume.value
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start()
      currentOscillator = osc
      setTimeout(() => { osc.stop(); currentOscillator = null; resolve() }, duration)
    })
  }

  async function playMorse(morse: string) {
    isPlaying.value = true
    const dd = dotDuration.value
    for (const token of morse.split(' ')) {
      if (token === '/') { await sleep(dd * 7); continue }
      for (const sym of token) {
        await playTone(sym === '.' ? dd : dd * 3)
        await sleep(dd)
      }
      await sleep(dd * 2)
    }
    isPlaying.value = false
  }

  function sleep(ms: number): Promise<void> {
    return new Promise(r => setTimeout(r, ms))
  }

  function encode() {
    morseOutput.value = textToMorse(inputText.value)
  }

  function decode() {
    decodedText.value = morseToText(inputText.value)
  }

  function generateQuiz() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
    quizChar.value = chars[Math.floor(Math.random() * chars.length)]
    userAnswer.value = ''
  }

  function checkAnswer() {
    const correct = userAnswer.value.trim() === MORSE_TABLE[quizChar.value]
    score.value.total++
    if (correct) score.value.correct++
    history.value.unshift({
      id: Date.now(), input: quizChar.value, output: userAnswer.value,
      correct, timestamp: Date.now()
    })
    generateQuiz()
  }

  function resetScore() {
    score.value = { correct: 0, total: 0 }
    history.value = []
  }

  function generateBlindQuiz() {
    const config = currentBlindLevelConfig.value
    const pool = config.charPool
    let text = ''
    for (let i = 0; i < config.charCount; i++) {
      text += pool[Math.floor(Math.random() * pool.length)]
    }
    blindChallenge.quizText = text
    blindChallenge.userAnswer = ''
  }

  async function playBlindAudio() {
    const config = currentBlindLevelConfig.value
    const originalWpm = wpm.value
    wpm.value = config.wpm
    const morse = textToMorse(blindChallenge.quizText)
    await playMorse(morse)
    wpm.value = originalWpm
  }

  function checkBlindAnswer() {
    const userInput = blindChallenge.userAnswer.trim().toUpperCase()
    const correct = userInput === blindChallenge.quizText
    const previousStreak = blindChallenge.streak
    const previousLevel = blindChallenge.level

    if (correct) {
      blindChallenge.streak++
      if (blindChallenge.streak > blindChallenge.maxStreak) {
        blindChallenge.maxStreak = blindChallenge.streak
      }
      const config = currentBlindLevelConfig.value
      if (blindChallenge.streak >= config.streakToUpgrade && blindChallenge.level < BLIND_LEVEL_CONFIGS.length) {
        blindChallenge.level++
        blindChallenge.streak = 0
      }
    } else {
      blindChallenge.streak = 0
      if (blindChallenge.level > 1 && previousStreak === 0) {
        blindChallenge.level--
      }
    }

    if (blindChallenge.level !== previousLevel) {
      lastLevelChange.value = blindChallenge.level > previousLevel ? 'up' : 'down'
      lastLevelChangeTime.value = Date.now()
    }

    const entry: HistoryEntry = {
      id: Date.now(),
      input: '[盲听]',
      output: `${blindChallenge.quizText} | ${userInput}`,
      correct,
      timestamp: Date.now(),
    }
    blindHistory.value.unshift(entry)
    if (blindHistory.value.length > MAX_HISTORY) {
      blindHistory.value = blindHistory.value.slice(0, MAX_HISTORY)
    }

    generateBlindQuiz()
    return correct
  }

  function startBlindChallenge() {
    blindChallenge.active = true
    blindChallenge.level = 1
    blindChallenge.streak = 0
    blindChallenge.maxStreak = 0
    generateBlindQuiz()
  }

  function stopBlindChallenge() {
    blindChallenge.active = false
    blindChallenge.quizText = ''
    blindChallenge.userAnswer = ''
  }

  return {
    inputText, morseOutput, decodedText, wpm, frequency, volume,
    trainMode, history, quizChar, userAnswer, score, isPlaying,
    dotDuration, encode, decode, playMorse, playTone,
    generateQuiz, checkAnswer, resetScore,
    blindChallenge, currentBlindLevelConfig, blindHistory,
    lastLevelChange, lastLevelChangeTime,
    generateBlindQuiz, playBlindAudio, checkBlindAnswer,
    startBlindChallenge, stopBlindChallenge,
  }
})
