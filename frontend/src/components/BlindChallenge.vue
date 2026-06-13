<template>
  <div class="grid grid-cols-2 gap-4">
    <div class="bg-gray-900 rounded-xl p-4 relative overflow-hidden">
      <div class="flex justify-between items-center mb-4">
        <h3 class="text-amber-300 font-bold text-lg">🎧 盲听挑战</h3>
        <div class="flex gap-2">
          <span class="bg-gray-800 px-3 py-1 rounded-full text-sm"
            :class="levelBadgeClass">
            Lv.{{ store.blindChallenge.level }} {{ store.currentBlindLevelConfig.name }}
          </span>
          <span class="bg-green-900 text-green-400 px-3 py-1 rounded-full text-sm">
            {{ store.currentBlindLevelConfig.wpm }} WPM
          </span>
        </div>
      </div>

      <div v-if="levelNotification" class="absolute inset-0 z-20 flex items-center justify-center pointer-events-none"
        :class="levelNotification === 'up' ? 'bg-green-900/60' : 'bg-red-900/60'">
        <div class="text-center animate-bounce">
          <div class="text-6xl mb-2">{{ levelNotification === 'up' ? '⬆️' : '⬇️' }}</div>
          <div class="text-3xl font-black"
            :class="levelNotification === 'up' ? 'text-green-300' : 'text-red-300'">
            {{ levelNotification === 'up' ? '等级提升！' : '等级下降' }}
          </div>
          <div class="text-xl font-bold text-white mt-1">
            Lv.{{ store.blindChallenge.level }} {{ store.currentBlindLevelConfig.name }}
          </div>
        </div>
      </div>

      <div v-if="!store.blindChallenge.active" class="text-center py-12 flex flex-col items-center gap-4">
        <div class="text-6xl">🎧</div>
        <p class="text-gray-400 text-center max-w-md">
          盲听挑战模式：只播放音频，隐藏字符与码形提示。<br>
          根据连续答对数自动升级难度！
        </p>
        <div v-if="hasSavedProgress" class="bg-gray-800 rounded-lg p-3 text-sm w-full max-w-sm">
          <p class="text-amber-300 font-medium mb-2">检测到上次挑战进度</p>
          <div class="grid grid-cols-2 gap-2 text-gray-300">
            <span>等级</span><span class="text-right text-white">Lv.{{ store.blindChallenge.level }}</span>
            <span>连胜</span><span class="text-right text-white">{{ store.blindChallenge.streak }}</span>
            <span>最高连胜</span><span class="text-right text-white">{{ store.blindChallenge.maxStreak }}</span>
          </div>
        </div>
        <div class="flex gap-3">
          <button v-if="hasSavedProgress" @click="store.blindChallenge.active = true; store.generateBlindQuiz()"
            class="bg-green-600 text-white px-6 py-3 rounded-lg text-lg font-bold hover:bg-green-500 transition">
            继续挑战
          </button>
          <button @click="store.startBlindChallenge()"
            class="bg-amber-500 text-black px-6 py-3 rounded-lg text-lg font-bold hover:bg-amber-400 transition">
            {{ hasSavedProgress ? '重新开始' : '开始挑战' }}
          </button>
        </div>
      </div>

      <div v-else class="flex flex-col items-center gap-6 py-6">
        <div class="flex gap-2">
          <div v-for="i in store.currentBlindLevelConfig.charCount" :key="i"
            class="w-16 h-20 bg-gray-800 rounded-lg flex items-center justify-center text-4xl font-bold border-2 border-gray-700">
            ?
          </div>
        </div>

        <button @click="store.playBlindAudio()" :disabled="store.isPlaying"
          class="w-32 h-32 rounded-full bg-gradient-to-br from-green-500 to-green-700 hover:from-green-400 hover:to-green-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all transform hover:scale-105 active:scale-95 flex flex-col items-center justify-center text-white shadow-lg">
          <span class="text-4xl">{{ store.isPlaying ? '🔊' : '▶' }}</span>
          <span class="text-sm font-medium mt-1">{{ store.isPlaying ? '播放中' : '播放音频' }}</span>
        </button>

        <div class="w-full max-w-md">
          <input v-model="store.blindChallenge.userAnswer" @keyup.enter="handleSubmit"
            class="w-full bg-gray-800 rounded-lg px-4 py-3 text-center text-2xl tracking-widest uppercase"
            :placeholder="`输入 ${store.currentBlindLevelConfig.charCount} 个字符...`"
            maxlength="20" autofocus />
        </div>

        <button @click="handleSubmit"
          class="bg-amber-500 text-black px-8 py-2 rounded-lg font-bold hover:bg-amber-400 transition">
          确认答案
        </button>

        <div class="flex gap-4 mt-2">
          <button @click="store.playBlindAudio()" :disabled="store.isPlaying"
            class="text-gray-400 text-sm hover:text-blue-400 transition">
            🔁 重播
          </button>
          <button @click="store.stopBlindChallenge()"
            class="text-gray-400 text-sm hover:text-red-400 transition">
            退出挑战
          </button>
        </div>
      </div>
    </div>

    <div class="bg-gray-900 rounded-xl p-4 flex flex-col gap-4">
      <div class="flex justify-between items-center">
        <h3 class="text-amber-300 font-bold">挑战统计</h3>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div class="bg-gray-800 rounded-lg p-4 text-center">
          <div class="text-3xl font-bold text-green-400">{{ store.blindChallenge.streak }}</div>
          <div class="text-xs text-gray-400 mt-1">当前连续答对</div>
        </div>
        <div class="bg-gray-800 rounded-lg p-4 text-center">
          <div class="text-3xl font-bold text-amber-400">{{ store.blindChallenge.maxStreak }}</div>
          <div class="text-xs text-gray-400 mt-1">最高连续答对</div>
        </div>
      </div>

      <div class="bg-gray-800 rounded-lg p-4">
        <div class="flex justify-between items-center mb-2">
          <span class="text-gray-400 text-sm">难度进度</span>
          <span class="text-gray-300 text-sm">
            {{ store.blindChallenge.streak }} / {{ store.currentBlindLevelConfig.streakToUpgrade }}
          </span>
        </div>
        <div class="w-full bg-gray-700 rounded-full h-3">
          <div class="bg-gradient-to-r from-amber-500 to-amber-400 h-3 rounded-full transition-all duration-300"
            :style="{ width: `${Math.min(100, (store.blindChallenge.streak / store.currentBlindLevelConfig.streakToUpgrade) * 100)}%` }"></div>
        </div>
        <p class="text-xs text-gray-500 mt-2">
          再答对 {{ Math.max(0, store.currentBlindLevelConfig.streakToUpgrade - store.blindChallenge.streak) }} 题升级到 Lv.{{ store.blindChallenge.level + 1 }}
        </p>
      </div>

      <div class="bg-gray-800 rounded-lg p-4">
        <h4 class="text-gray-300 text-sm font-medium mb-2">当前难度参数</h4>
        <div class="grid grid-cols-2 gap-2 text-sm">
          <div class="text-gray-400">字符数量</div>
          <div class="text-right text-white">{{ store.currentBlindLevelConfig.charCount }} 个</div>
          <div class="text-gray-400">播放速度</div>
          <div class="text-right text-white">{{ store.currentBlindLevelConfig.wpm }} WPM</div>
          <div class="text-gray-400">字符范围</div>
          <div class="text-right text-white text-xs">{{ store.currentBlindLevelConfig.charPool.length }} 种</div>
        </div>
      </div>

      <div class="flex-1 overflow-y-auto max-h-48">
        <h4 class="text-gray-300 text-sm font-medium mb-2">最近记录</h4>
        <div v-for="h in store.blindHistory.slice(0, 10)" :key="h.id"
          class="flex justify-between bg-gray-800 rounded p-2 mb-1 text-sm"
          :class="h.correct ? 'border-l-4 border-green-500' : 'border-l-4 border-red-500'">
          <span>{{ h.output }}</span>
          <span>{{ h.correct ? '✓' : '✗' }}</span>
        </div>
        <div v-if="store.blindHistory.length === 0" class="text-gray-500 text-sm text-center py-4">
          暂无记录
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useMorseStore } from '../store/morse'

const store = useMorseStore()

const levelNotification = ref<'up' | 'down' | null>(null)
let notificationTimer: ReturnType<typeof setTimeout> | null = null

const hasSavedProgress = computed(() => {
  return store.blindChallenge.level > 1 || store.blindChallenge.maxStreak > 0 || store.blindHistory.length > 0
})

const levelBadgeClass = computed(() => {
  if (levelNotification.value === 'up') return 'bg-green-700 text-green-100 scale-110 transition-transform'
  if (levelNotification.value === 'down') return 'bg-red-700 text-red-100 scale-110 transition-transform'
  return 'transition-transform'
})

watch(
  () => store.lastLevelChangeTime,
  (time) => {
    if (time === 0) return
    if (notificationTimer) clearTimeout(notificationTimer)
    levelNotification.value = store.lastLevelChange
    notificationTimer = setTimeout(() => {
      levelNotification.value = null
    }, 2000)
  }
)

function handleSubmit() {
  if (!store.blindChallenge.userAnswer.trim()) return
  store.checkBlindAnswer()
}
</script>
