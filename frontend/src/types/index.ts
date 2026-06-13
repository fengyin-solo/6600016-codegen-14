export interface MorseSymbol {
  char: string
  code: string
}

export type TrainMode = 'charToCode' | 'codeToChar' | 'audioToChar' | 'typingToCode'

export interface HistoryEntry {
  id: number
  input: string
  output: string
  correct: boolean
  timestamp: number
}

export interface BlindChallengeState {
  active: boolean
  level: number
  streak: number
  maxStreak: number
  quizText: string
  userAnswer: string
  answerInputMode: 'morse' | 'text'
}

export interface BlindLevelConfig {
  level: number
  name: string
  charCount: number
  wpm: number
  streakToUpgrade: number
  charPool: string
}
