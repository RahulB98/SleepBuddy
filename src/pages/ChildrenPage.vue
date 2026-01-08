<template>
  <div>
    <!-- Hero section: page title -->
    <section class="hero-children d-flex align-items-center">
      <div class="container text-center">
        <h1 class="display-5 fw-bold text-white text-shadow">Children</h1>
        <p class="lead text-white-50 text-shadow mb-0">Fun steps before sleep</p>
      </div>
    </section>

    <!-- Back button -->
    <div class="container">
      <div class="pt-3 pb-1">
        <router-link to="/" class="btn btn-outline-secondary btn-sm">Back</router-link>
      </div>
    </div>

    <!-- Progressive kid-friendly guide -->
    <div
      v-if="showWizard"
      class="wizard-overlay d-flex align-items-center justify-content-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wizardTitle"
      @click.self="closeWizard"
    >
      <div :class="['wizard-box', currentThemeClass]">
        <div class="wizard-nav">
          <button
            type="button"
            class="nav-btn"
            :disabled="isAtStart"
            @click="goBack"
          >
            <span aria-hidden="true">←</span>
            <span class="visually-hidden">Go back one step</span>
            <span class="nav-label">Back</span>
          </button>
          <div class="progress-wrap">
            <div class="progress-bar-track" aria-hidden="true">
              <div class="progress-bar-fill" :style="{ width: `${progressPercent}%` }"></div>
            </div>
            <div class="progress-dots" role="group" aria-label="Guide progress">
              <span
                v-for="(step, index) in steps"
                :key="step.id"
                class="progress-dot"
                :class="{ active: index <= currentStepIndex }"
                :aria-label="`Step ${index + 1} of ${steps.length}`"
                :aria-current="index === currentStepIndex ? 'step' : undefined"
              ></span>
            </div>
          </div>
          <button type="button" class="nav-btn" @click="closeWizard">
            Skip
          </button>
        </div>

        <transition name="slide-fade" mode="out-in">
          <section
            v-if="currentStep"
            :key="currentStep.id"
            class="wizard-step"
            aria-live="polite"
          >
            <header class="step-header">
              <div v-if="currentStep.emoji" class="step-emoji" aria-hidden="true">
                {{ currentStep.emoji }}
              </div>
              <h2 id="wizardTitle" class="step-title">{{ currentStep.title }}</h2>
              <p v-if="currentPrompt" class="step-prompt">{{ currentPrompt }}</p>
            </header>

            <div
              v-if="!isSummaryStep"
              class="options-grid"
              role="group"
              :aria-label="currentPrompt || currentStep.title"
            >
              <button
                v-for="option in currentOptions"
                :key="option.value"
                type="button"
                class="option-card"
                :class="[
                  `tone-${option.tone || 'sun'}`,
                  { active: answers[currentStep.id] === option.value }
                ]"
                @click="handleOption(option)"
                :aria-pressed="answers[currentStep.id] === option.value"
              >
                <div class="option-icon" aria-hidden="true">{{ option.icon }}</div>
                <div class="option-label">{{ option.label }}</div>
                <div v-if="option.hint" class="option-hint">{{ option.hint }}</div>
              </button>
            </div>

            <div v-else class="summary-panel">
              <p v-for="(line, idx) in summaryLines" :key="idx" class="summary-line">
                {{ line }}
              </p>
              <div class="recommend-grid">
                <article
                  v-for="module in recommendedModules"
                  :key="module.title"
                  class="recommend-card"
                  :class="`tone-${module.tone || 'sun'}`"
                >
                  <div class="recommend-icon" aria-hidden="true">
                    {{ module.icon }}
                  </div>
                  <h3 class="recommend-title">{{ module.title }}</h3>
                  <p class="recommend-copy">{{ module.description }}</p>
                  <button type="button" class="recommend-btn" @click="goTo(module.route)">
                    Open {{ module.shortLabel }}
                  </button>
                </article>
              </div>
              <button type="button" class="restart-btn" @click="restartFlow">
                Try different choices
              </button>
            </div>
          </section>
        </transition>
      </div>
    </div>

    <!-- Main module cards (always visible under the modal) -->
    <section class="container py-4">
      <div class="row g-4 justify-content-center">
        <!-- Healthy Sleep Habits -->
        <div class="col-md-4">
          <router-link
            to="/children/sleep-habits"
            class="card card-tile text-decoration-none h-100"
          >
            <div class="card-body text-center">
              <div class="emoji mb-2">🌙</div>
              <h3 class="h5 mb-1 text-dark">Healthy Sleep Habits</h3>
              <p class="text-muted mb-0">Stories &amp; meditation to wind down</p>
            </div>
          </router-link>
        </div>

        <!-- Bedtime Routine Coach -->
        <div class="col-md-4">
          <router-link
            to="/children/routine-coach"
            class="card card-tile text-decoration-none h-100"
          >
            <div class="card-body text-center">
              <div class="emoji mb-2">🪥</div>
              <h3 class="h5 mb-1 text-dark">Bedtime Routine Coach</h3>
              <p class="text-muted mb-0">Age-based tips &amp; screen-free timer</p>
            </div>
          </router-link>
        </div>

        <!-- Move-More Planner -->
        <div class="col-md-4">
          <router-link to="/children/move-more" class="card card-tile text-decoration-none h-100">
            <div class="card-body text-center">
              <div class="emoji mb-2">🚀</div>
              <h3 class="h5 mb-1 text-dark">Move-More Planner</h3>
              <p class="text-muted mb-0">Nearby parks &amp; weekday ideas</p>
            </div>
          </router-link>
        </div>
      </div>
    </section>

    <!-- Footer -->
    <footer class="text-center text-muted py-4">
      © {{ new Date().getFullYear() }} SleepBuddy
    </footer>
  </div>
</template>

<script setup>
import { reactive, ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()
function goTo(target) {
  closeWizard()
  if (!target) return
  if (typeof target === 'string') {
    router.push(target)
  } else {
    router.push(target)
  }
}

const showWizard = ref(false)
const currentStepIndex = ref(0)
const answers = reactive({})

const steps = [
  {
    id: 'welcome',
    title: 'Hi there! 👋',
    prompt: 'I’m SleepBuddy. Let’s pick something fun for right now!',
    emoji: '🧸',
    theme: 'sunrise',
    options: [
      { value: 'start', label: 'Let’s go!', hint: 'We’ll choose together.', icon: '✨', tone: 'sun', next: 'mood' }
    ]
  },
  {
    id: 'mood',
    title: 'How are you feeling right now?',
    prompt: 'Tap the bubble that matches you.',
    emoji: '🌈',
    theme: 'rainbow',
    options: [
      { value: 'bouncy', label: 'Bouncy', hint: 'I have wiggles to spare!', icon: '🌞', tone: 'sun', next: 'activity' },
      { value: 'sleepy', label: 'Sleepy', hint: 'Ready to snuggle up.', icon: '🌙', tone: 'moon', next: 'activity' },
      { value: 'curious', label: 'Curious', hint: 'I want to explore something new!', icon: '🐻', tone: 'cloud', next: 'activity' }
    ]
  },
  {
    id: 'activity',
    title: 'What sounds nice next?',
    prompt: (state) => {
      const mood = state.mood
      if (mood === 'bouncy') return 'Lots of energy! Do you want to zoom around or slow things down?'
      if (mood === 'sleepy') return 'Feeling sleepy is okay. Want calm time or to check bedtime steps?'
      if (mood === 'curious') return 'Curious minds can move or relax. Pick the one that sounds fun!'
      return 'Choose what feels just right for you.'
    },
    emoji: '☁️',
    theme: 'twilight',
    options: () => [
      { value: 'move', label: 'Move & Groove', hint: 'Stretch, jump, and explore ideas.', icon: '🚀', tone: 'sun', next: 'summary' },
      { value: 'calm', label: 'Wind Down', hint: 'Stories, breathing, and sleepy sounds.', icon: '🌙', tone: 'moon', next: 'summary' },
      { value: 'routine', label: 'Check Routine', hint: 'Peek at our bedtime steps together.', icon: '🪥', tone: 'cloud', next: 'summary' }
    ]
  },
  {
    id: 'summary',
    title: 'Your sleepy plan! 🎉',
    prompt: 'Here’s what I picked for you.',
    emoji: '⭐',
    theme: 'starlight',
    kind: 'summary'
  }
]

const moodLines = {
  bouncy: 'You’re feeling bouncy — let’s channel that super energy!',
  sleepy: 'Sleepy snuggles incoming — calming ideas are on the way.',
  curious: 'Curious minds can try something new and cozy.'
}

const activityLines = {
  move: 'Let’s pick some Daytime Energy quests or a Move-More adventure!',
  calm: 'Let’s wind down with cozy stories and gentle wind-down moves.',
  routine: 'Let’s peek at your bedtime steps together to stay on track.'
}

const moduleCatalog = {
  move: {
    title: 'Move-More Planner',
    shortLabel: 'Move-More Planner',
    description: 'Jump into playful movement ideas indoors and outdoors.',
    route: { path: '/children/move-more' },
    icon: '🚀',
    tone: 'sun'
  },
  calm: {
    title: 'Healthy Sleep Habits',
    shortLabel: 'Healthy Sleep Habits',
    description: 'Snuggle up with bedtime stories, breathing, and calm music.',
    route: { path: '/children/sleep-habits' },
    icon: '🌙',
    tone: 'moon'
  },
  routine: {
    title: 'Bedtime Routine Coach',
    shortLabel: 'Bedtime Routine Coach',
    description: 'Check each bedtime step with friendly reminders.',
    route: { path: '/children/routine-coach' },
    icon: '🪥',
    tone: 'cloud'
  },
  winddown: {
    title: 'Wind-Down Moves',
    shortLabel: 'Wind-Down Moves',
    description: 'Pick 3 gentle stretches and games to slow your body for sleep.',
    route: { path: '/children/move-more/sleep-boost', query: { autoPick: 'winddown' } },
    icon: '🌜',
    tone: 'moon'
  },
  daytime: {
    title: 'Daytime Energy Quests',
    shortLabel: 'Daytime Energy Quests',
    description: 'Pick 4 fun bursts to use up energy and sleep better later.',
    route: { path: '/children/move-more/daytime', query: { autoPick: 'daytime' } },
    icon: '🎈',
    tone: 'sun'
  }
}

const stepsLength = steps.length
const currentStep = computed(() => steps[currentStepIndex.value] ?? null)
const currentThemeClass = computed(() =>
  currentStep.value ? `theme-${currentStep.value.theme || 'sunrise'}` : 'theme-sunrise'
)
const isSummaryStep = computed(() => currentStep.value?.kind === 'summary')
const isAtStart = computed(() => currentStepIndex.value === 0)
const progressPercent = computed(() =>
  Math.min(100, Math.round(((currentStepIndex.value + 1) / stepsLength) * 100))
)

const currentPrompt = computed(() => {
  const step = currentStep.value
  if (!step) return ''
  const prompt = step.prompt
  return typeof prompt === 'function' ? prompt(answers) : prompt
})

const currentOptions = computed(() => {
  const step = currentStep.value
  if (!step || !step.options) return []
  return typeof step.options === 'function' ? step.options(answers) : step.options
})

const summaryLines = computed(() => {
  const lines = []
  const mood = answers.mood
  const activity = answers.activity
  if (moodLines[mood]) lines.push(moodLines[mood])
  if (activityLines[activity]) lines.push(activityLines[activity])
  if (!lines.length) lines.push('Choose a card below to get started.')
  return lines
})

const recommendedModules = computed(() => {
  const picks = []
  const choice = answers.activity
  if (choice === 'move') {
    picks.push(
      moduleCatalog.daytime,
      moduleCatalog.move,
      moduleCatalog.routine
    )
  } else if (choice === 'calm') {
    picks.push(
      moduleCatalog.winddown,
      moduleCatalog.calm,
      moduleCatalog.routine
    )
  } else if (choice === 'routine') {
    picks.push(
      moduleCatalog.routine,
      moduleCatalog.winddown,
      moduleCatalog.calm
    )
  } else {
    picks.push(
      moduleCatalog.calm,
      moduleCatalog.routine,
      moduleCatalog.winddown
    )
  }
  return picks.filter(
    (module, index, arr) =>
      module && arr.findIndex((item) => item.title === module.title) === index
  )
})

function handleOption(option) {
  const step = currentStep.value
  if (!step) return
  if (!isSummaryStep.value) {
    answers[step.id] = option.value
  }
  advanceTo(option.next)
}

function advanceTo(targetId) {
  let nextIndex = -1
  if (targetId) {
    nextIndex = steps.findIndex((step) => step.id === targetId)
  }
  if (nextIndex === -1) {
    nextIndex = Math.min(currentStepIndex.value + 1, stepsLength - 1)
  }
  currentStepIndex.value = nextIndex
}

function goBack() {
  if (currentStepIndex.value === 0) return
  const leavingStep = steps[currentStepIndex.value]
  if (leavingStep && answers[leavingStep.id] !== undefined) {
    delete answers[leavingStep.id]
  }
  currentStepIndex.value -= 1
}

function restartFlow() {
  Object.keys(answers).forEach((key) => {
    delete answers[key]
  })
  currentStepIndex.value = 0
}

function closeWizard() {
  showWizard.value = false
}

function handleEsc(event) {
  if (event.key === 'Escape' && showWizard.value) {
    closeWizard()
  }
}

onMounted(() => {
  showWizard.value = true
  window.addEventListener('keydown', handleEsc)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleEsc)
})
</script>

<style scoped>
/* Overlay */
.wizard-overlay {
  position: fixed;
  inset: 0;
  background: rgba(12, 18, 31, 0.55);
  backdrop-filter: blur(6px);
  z-index: 1050;
}

/* Box + themes */
.wizard-box {
  width: min(680px, 92vw);
  min-height: min(560px, 92vh);
  border-radius: 32px;
  padding: 26px 28px 32px;
  box-shadow: 0 28px 70px rgba(17, 31, 63, 0.26);
  display: flex;
  flex-direction: column;
  gap: 20px;
  position: relative;
  color: #1b2442;
  font-family: 'Quicksand', 'Baloo 2', 'Poppins', sans-serif;
  background: var(--theme-bg, linear-gradient(180deg, #fef6e4 0%, #ffffff 100%));
  animation: floatIn 0.35s ease;
}

.theme-sunrise {
  --theme-bg: linear-gradient(180deg, #ffe9c9 0%, #fff6df 45%, #ffffff 100%);
}
.theme-rainbow {
  --theme-bg: linear-gradient(180deg, #f6e7ff 0%, #f4f9ff 55%, #ffffff 100%);
}
.theme-twilight {
  --theme-bg: linear-gradient(180deg, #e5edff 0%, #f7f9ff 60%, #ffffff 100%);
}
.theme-starlight {
  --theme-bg: linear-gradient(180deg, #e4ddff 0%, #f9f7ff 65%, #ffffff 100%);
}

/* Navigation */
.wizard-nav {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.nav-btn {
  background: rgba(255, 255, 255, 0.55);
  border: 1px solid rgba(31, 79, 255, 0.15);
  border-radius: 999px;
  padding: 8px 16px;
  font-weight: 600;
  font-size: 0.9rem;
  color: #1f2a54;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  transition: background 0.2s ease, transform 0.2s ease, color 0.2s ease;
}

.nav-btn:hover:not(:disabled),
.nav-btn:focus-visible:not(:disabled) {
  background: rgba(255, 255, 255, 0.85);
  transform: translateY(-2px);
}

.nav-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.nav-label {
  display: none;
}

.progress-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.progress-bar-track {
  width: 160px;
  height: 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.55);
  overflow: hidden;
}

.progress-bar-fill {
  height: 100%;
  background: linear-gradient(90deg, #5ca4ff 0%, #4255ff 100%);
  transition: width 0.3s ease;
}

.progress-dots {
  display: flex;
  gap: 6px;
}

.progress-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: rgba(66, 85, 255, 0.2);
  transition: transform 0.3s ease, background 0.3s ease;
}

.progress-dot.active {
  background: #4255ff;
  transform: scale(1.1);
}

/* Step */
.wizard-step {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.step-header {
  text-align: center;
  display: grid;
  gap: 12px;
}

.step-emoji {
  font-size: 2.6rem;
  line-height: 1;
}

.step-title {
  font-weight: 800;
  font-size: 1.75rem;
  margin: 0;
  text-wrap: balance;
}

.step-prompt {
  font-size: 1rem;
  color: #465371;
  margin: 0;
  text-wrap: pretty;
}

/* Options */
.options-grid {
  display: grid;
  gap: 16px;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
}

.option-card {
  position: relative;
  text-align: left;
  border: 2px solid transparent;
  border-radius: 22px;
  padding: 18px 20px;
  background: var(--tone-bg, #ffffff);
  color: #1f2937;
  box-shadow: 0 14px 28px rgba(31, 45, 83, 0.12);
  cursor: pointer;
  transition:
    transform 0.22s ease,
    box-shadow 0.22s ease,
    border-color 0.22s ease;
}

.option-icon {
  font-size: 2rem;
  margin-bottom: 12px;
}

.option-label {
  font-weight: 700;
  font-size: 1.1rem;
  margin-bottom: 6px;
}

.option-hint {
  font-size: 0.95rem;
  color: #5f6b85;
  margin: 0;
}

/* Option tones */
.tone-sun {
  --tone-bg: linear-gradient(180deg, #fff6d8 0%, #ffeac2 100%);
  --tone-shadow: rgba(255, 182, 73, 0.32);
}
.tone-moon {
  --tone-bg: linear-gradient(180deg, #f1f4ff 0%, #e5ecff 100%);
  --tone-shadow: rgba(92, 120, 255, 0.32);
}
.tone-cloud {
  --tone-bg: linear-gradient(180deg, #f0fbff 0%, #dff5ff 100%);
  --tone-shadow: rgba(76, 196, 255, 0.32);
}

.option-card:hover,
.option-card:focus-visible {
  transform: translateY(-6px);
  box-shadow: 0 18px 40px var(--tone-shadow, rgba(31, 79, 255, 0.24));
}

.option-card.active {
  border-color: rgba(66, 85, 255, 0.6);
  box-shadow: 0 20px 48px var(--tone-shadow, rgba(66, 85, 255, 0.28));
}

/* Summary */
.summary-panel {
  display: grid;
  gap: 20px;
  text-align: center;
}

.summary-line {
  margin: 0;
  font-size: 1.05rem;
  color: #334160;
  font-weight: 600;
}

.recommend-grid {
  display: grid;
  gap: 16px;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
}

.recommend-card {
  border-radius: 22px;
  padding: 20px 18px 22px;
  background: var(--tone-bg, #ffffff);
  box-shadow: 0 14px 34px rgba(24, 40, 78, 0.16);
  display: grid;
  gap: 12px;
}

.recommend-icon {
  font-size: 2.2rem;
  margin: 0 auto;
}

.recommend-title {
  font-size: 1.15rem;
  font-weight: 700;
  margin: 0;
}

.recommend-copy {
  font-size: 0.95rem;
  color: #566384;
  margin: 0;
}

.recommend-btn {
  border: none;
  border-radius: 999px;
  padding: 10px 14px;
  font-weight: 700;
  background: linear-gradient(90deg, #5ca4ff 0%, #4255ff 100%);
  color: #fff;
  cursor: pointer;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.recommend-btn:hover,
.recommend-btn:focus-visible {
  transform: translateY(-3px);
  box-shadow: 0 12px 30px rgba(66, 85, 255, 0.25);
}

.restart-btn {
  justify-self: center;
  border: 1px solid rgba(31, 79, 255, 0.2);
  background: rgba(255, 255, 255, 0.75);
  border-radius: 999px;
  padding: 10px 20px;
  font-weight: 600;
  color: #1f2a54;
  transition: background 0.2s ease, transform 0.2s ease;
}

.restart-btn:hover,
.restart-btn:focus-visible {
  background: rgba(255, 255, 255, 0.9);
  transform: translateY(-2px);
}

/* Helpers */
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  border: 0;
}

/* Module cards */
.card-tile {
  transition: transform 0.18s ease, box-shadow 0.18s ease;
  border-radius: 1rem;
}

.card-tile:hover {
  transform: translateY(-2px);
  box-shadow: 0 0.75rem 1.25rem rgba(0, 0, 0, 0.08);
}

.emoji {
  font-size: 1.6rem;
}

/* Animations */
@keyframes floatIn {
  from {
    opacity: 0;
    transform: translateY(24px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.slide-fade-enter-active,
.slide-fade-leave-active {
  transition: opacity 0.28s ease, transform 0.28s ease;
}

.slide-fade-enter-from,
.slide-fade-leave-to {
  opacity: 0;
  transform: translateY(16px);
}

/* Responsive adjustments */
@media (max-width: 640px) {
  .wizard-box {
    padding: 22px 20px 28px;
    border-radius: 26px;
  }
  .wizard-nav {
    flex-direction: column;
    align-items: stretch;
  }
  .nav-btn {
    justify-content: center;
  }
  .nav-label {
    display: inline;
  }
  .progress-wrap {
    order: -1;
  }
  .options-grid {
    grid-template-columns: 1fr;
  }
  .recommend-grid {
    grid-template-columns: 1fr;
  }
}

@media (prefers-reduced-motion: reduce) {
  .wizard-box,
  .progress-dot,
  .option-card,
  .recommend-btn,
  .restart-btn,
  .slide-fade-enter-active,
  .slide-fade-leave-active {
    animation: none !important;
    transition: none !important;
  }
}
</style>
