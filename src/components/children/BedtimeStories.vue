<template>
  <div class="card story-shell p-4">
    <div class="header d-flex align-items-center justify-content-between flex-wrap gap-3 mb-4">
      <div>
        <h3 class="h6 mb-1 text-uppercase text-muted fw-semibold letter-spaced">Bedtime Stories</h3>
        <h2 class="h4 fw-bold mb-0">Curl up with classic tales</h2>
      </div>
      <div v-if="resumeStory" class="resume-chip d-flex align-items-center gap-3">
        <div class="resume-icon">{{ resumeStory.cover?.icon || '⭐' }}</div>
        <div class="small">
          <div class="text-uppercase text-muted letter-spaced mb-1">Continue</div>
          <div class="fw-semibold">{{ resumeStory.title }}</div>
          <div class="text-muted">{{ resumeStory.duration }} · Ages {{ resumeStory.ageRange }}</div>
        </div>
        <button
          type="button"
          class="btn btn-primary btn-sm"
          @click="resumeLastSession"
        >
          Resume {{ lastSession.mode === 'listen' ? 'listening' : 'reading' }}
        </button>
      </div>
    </div>
    

    <div class="row g-4">
      <div
        v-for="story in stories"
        :key="story.id"
        class="col-12 col-md-6 col-lg-6"
      >
        <article class="story-card h-100">
          <div class="story-cover" :style="coverStyle(story)">
            <span class="cover-icon">{{ story.cover?.icon || '⭐' }}</span>
          </div>
          <div class="story-body">
            <div class="badges d-flex align-items-center justify-content-between mb-2">
              <span class="badge rounded-pill bg-soft-primary text-primary">Ages {{ story.ageRange }}</span>
              <span class="badge rounded-pill bg-soft-muted">{{ story.duration }}</span>
            </div>
            <h3 class="story-title">{{ story.title }}</h3>
            <p class="story-author small text-muted mb-2">by {{ story.author }}</p>
            <p class="story-summary mb-3">{{ story.summary }}</p>
            <div class="story-actions d-flex gap-2">
              <button
                type="button"
                class="btn btn-outline-primary btn-sm flex-grow-1"
                @click="openStory(story, 'read')"
              >
                Read
              </button>
              <button
                type="button"
                class="btn btn-primary btn-sm flex-grow-1"
                @click="openStory(story, 'listen')"
              >
                Listen
              </button>
            </div>
            <p v-if="loadErrors[story.id]" class="text-danger small mt-3 mb-0">
              {{ loadErrors[story.id] }}
            </p>
          </div>
        </article>
      </div>
    </div>
  </div>

  <transition name="story-modal">
    <div
      v-if="modalOpen && activeStoryMeta"
      class="modal-overlay"
      role="dialog"
      aria-modal="true"
      :aria-label="`${activeStoryMeta.title} bedtime story`"
      @click.self="closeModal"
    >
      <div class="modal-card">
        <header class="modal-header">
          <div class="d-flex align-items-center gap-3">
            <div class="modal-icon" :style="coverStyle(activeStoryMeta)">
              <span>{{ activeStoryMeta.cover?.icon || '⭐' }}</span>
            </div>
            <div>
              <div class="text-uppercase text-muted letter-spaced small mb-1">Bedtime Story</div>
              <h3 class="modal-title mb-1">{{ activeStoryMeta.title }}</h3>
              <div class="text-muted small">
                {{ activeStoryMeta.duration }} · Ages {{ activeStoryMeta.ageRange }} ·
                {{ activeStoryMeta.author }}
              </div>
            </div>
          </div>
          <button type="button" class="btn-close-modal" @click="closeModal" aria-label="Close story">
            &times;
          </button>
        </header>

        <nav class="modal-tabs">
          <button
            type="button"
            class="tab-btn"
            :class="{ active: viewMode === 'read' }"
            @click="setViewMode('read')"
          >
            Read
          </button>
          <button
            type="button"
            class="tab-btn"
            :class="{ active: viewMode === 'listen' }"
            @click="setViewMode('listen')"
            :disabled="!speech.supported"
          >
            Listen
            <span v-if="!speech.supported" class="badge rounded-pill bg-soft-muted ms-2">
              Not supported on this device
            </span>
          </button>
        </nav>

        <section v-if="viewMode === 'read'" class="modal-body scrollable">
          <div v-if="isActiveStoryLoading" class="loading-state">
            <div class="spinner-border text-primary spinner-border-sm me-2" role="status"></div>
            <span class="text-muted small">Fetching story from Project Gutenberg…</span>
          </div>
          <div v-else-if="activeStoryContent" class="story-content">
            <p
              v-for="(paragraph, index) in activeStoryContent.paragraphs"
              :key="index"
              class="story-paragraph"
            >
              {{ paragraph }}
            </p>
          </div>
          <p v-else class="text-danger small">Sorry, this story could not be loaded right now.</p>
        </section>

        <section v-else class="modal-body listen-area">
          <div v-if="isActiveStoryLoading" class="loading-state">
            <div class="spinner-border text-primary spinner-border-sm me-2" role="status"></div>
            <span class="text-muted small">Preparing narration…</span>
          </div>
          <div v-else-if="activeStoryContent" class="listen-card">
            <div class="listen-hero" :style="coverStyle(activeStoryMeta)">
              <span>{{ activeStoryMeta.cover?.icon || '⭐' }}</span>
            </div>
            <p class="listen-summary text-muted">
              Based on the Project Gutenberg edition:
              <a :href="activeStoryContent.source" target="_blank" rel="noopener noreferrer">
                {{ activeStoryMeta.title }}
              </a>
            </p>
            <div v-if="voiceNotice" class="voice-note">
              <div class="voice-note-heading">{{ voiceNotice.heading }}</div>
              <p class="mb-2">{{ voiceNotice.description }}</p>
              <ul v-if="voiceNotice.bullets" class="voice-note-list mb-2">
                <li v-for="(item, idx) in voiceNotice.bullets" :key="idx">
                  {{ item }}
                </li>
              </ul>
              <a
                v-if="voiceNotice.link"
                :href="voiceNotice.link.href"
                target="_blank"
                rel="noopener noreferrer"
                class="voice-note-link"
              >
                {{ voiceNotice.link.label }}
              </a>
            </div>
            <div class="listen-controls">
              <div v-if="speech.supported && speech.voices.length" class="voice-select">
                <label
                  class="small text-muted mb-1"
                  :for="`voice-select-${activeStoryMeta.id}`"
                >
                  Narrator voice
                </label>
                <select
                  :id="`voice-select-${activeStoryMeta.id}`"
                  class="form-select form-select-sm"
                  v-model="speech.selectedVoice"
                >
                  <option
                    v-for="voice in speech.voices"
                    :key="voice.voiceURI"
                    :value="voice.voiceURI"
                  >
                    {{ voiceLabel(voice) }}
                  </option>
                </select>
              </div>
              <button
                type="button"
                class="btn btn-primary btn-lg w-100"
                :disabled="!speech.supported"
                @click="toggleSpeech"
              >
                <span v-if="!speech.supported">Speech not supported</span>
                <span v-else-if="speech.speaking && !speech.paused">Pause narration</span>
                <span v-else-if="speech.paused">Resume narration</span>
                <span v-else>Play narration</span>
              </button>
              <div class="progress-stack">
                <div class="progress-label d-flex justify-content-between small text-muted">
                  <span>{{ speechTimeLabel }}</span>
                  <span>{{ speechPercentageLabel }}</span>
                </div>
                <div class="progress">
                  <div
                    class="progress-bar"
                    role="progressbar"
                    :style="{ width: `${speech.progress * 100}%` }"
                    :aria-valuenow="Math.round(speech.progress * 100)"
                    aria-valuemin="0"
                    aria-valuemax="100"
                  ></div>
                </div>
              </div>
              <div class="listen-actions d-flex gap-2">
                <button
                  type="button"
                  class="btn btn-outline-secondary btn-sm flex-grow-1"
                  :disabled="!speech.supported"
                  @click="restartSpeech"
                >
                  Restart
                </button>
                <button
                  type="button"
                  class="btn btn-outline-secondary btn-sm flex-grow-1"
                  :disabled="!speech.supported"
                  @click="stopSpeech"
                >
                  Stop
                </button>
              </div>
              <div class="listen-transcript">
                <p
                  v-for="(paragraph, index) in activeStoryContent.paragraphs"
                  :key="index"
                  :class="['listen-paragraph', { active: speech.currentParagraphIndex === index }]"
                >
                  {{ paragraph }}
                </p>
              </div>
            </div>
          </div>
          <p v-else class="text-danger small">Sorry, this story could not be loaded right now.</p>
        </section>

        <footer class="modal-footer d-flex justify-content-between align-items-center">
          <div class="small text-muted">
            Text sourced from Project Gutenberg. Stories are in the public domain.
          </div>
          <button type="button" class="btn btn-outline-secondary btn-sm" @click="closeModal">
            Close
          </button>
        </footer>
      </div>
    </div>
  </transition>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import stories from '@/data/gutenbergStories'

const STORAGE_KEY = 'sleepbuddy:last-story'

const modalOpen = ref(false)
const viewMode = ref('read')
const activeStoryId = ref('')
const storyContentMap = reactive({})
const loadingState = reactive({})
const loadErrors = reactive({})

const lastSession = reactive({
  id: '',
  mode: 'read',
})

const speech = reactive({
  supported: typeof window !== 'undefined' && 'speechSynthesis' in window,
  speaking: false,
  paused: false,
  progress: 0,
  elapsedMs: 0,
  totalMs: 0,
  voices: [],
  selectedVoice: '',
  currentParagraphIndex: -1,
})

let utterance = null
let speechStart = 0
let lastBoundaryTime = 0

const activeStoryMeta = computed(() => stories.find((story) => story.id === activeStoryId.value) || null)
const activeStoryContent = computed(() => storyContentMap[activeStoryId.value] || null)
const isActiveStoryLoading = computed(() => loadingState[activeStoryId.value])

const resumeStory = computed(() => stories.find((story) => story.id === lastSession.id) || null)

const speechTimeLabel = computed(() => {
  if (!speech.supported) return 'Voice not available'
  const elapsed = Math.floor(speech.elapsedMs / 1000)
  const total = Math.max(Math.floor(speech.totalMs / 1000), 1)
  return `${formatTime(elapsed)} / ${formatTime(total)}`
})

const speechPercentageLabel = computed(() => `${Math.round(speech.progress * 100)}%`)

const voiceNotice = computed(() => {
  if (!speech.supported) {
    return {
      heading: 'Heads up',
      description:
        'Narration needs a browser that supports speech. Try the latest Chrome, Edge, or Safari, or listen on a device that provides text-to-speech.',
    link: null,
  }
}
if (speech.supported && speech.voices.length === 0) {
  return {
      heading: 'Heads up',
      description:
        'We could not find any English narrator voices on this device. Add a system voice pack, then reload the page.',
      bullets: [
        'Windows: Settings → Time & language → Speech → Add voices (choose English).',
        'macOS: System Settings → Accessibility → Spoken Content → System Voice.',
        'iOS / iPadOS: Settings → Accessibility → Spoken Content → Voices.',
      ],
      link: null,
    }
  }
  return {
    heading: 'Heads up',
    description:
      'Narration uses the voices installed on this device. If you do not hear anything, add an English voice pack or switch to the Read tab.',
    link: {
      href: 'https://www.google.com/search?q=Add+English+voice+pack+to+browser',
      label: 'Find voice installation steps',
    },
  }
})

watch(modalOpen, (value) => {
  if (!value) {
    stopSpeech()
  }
})

watch(viewMode, (mode, previous) => {
  if (!modalOpen.value || !activeStoryMeta.value) return
  persistLastSession(activeStoryMeta.value.id, mode)
  if (mode === 'listen') {
    if (speech.supported) {
      nextTick(() => startSpeech(true))
    }
  } else if (previous === 'listen') {
    stopSpeech()
  }
})

function coverStyle(story) {
  return {
    background: story.cover?.gradient || 'linear-gradient(135deg, #cfd9ff 0%, #f8fbff 100%)',
  }
}

function persistLastSession(id, mode) {
  lastSession.id = id
  lastSession.mode = mode
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ id, mode }))
  } catch {
    // ignore storage errors
  }
}

function loadLastSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw)
    if (parsed?.id) {
      lastSession.id = parsed.id
      lastSession.mode = parsed.mode === 'listen' ? 'listen' : 'read'
    }
  } catch {
    // ignore storage issues
  }
}

function resumeLastSession() {
  if (!resumeStory.value) return
  openStory(resumeStory.value, lastSession.mode)
}

async function openStory(story, mode = 'read') {
  if (!story) return
  if (!storyContentMap[story.id]) {
    await loadStory(story)
  }
  if (!storyContentMap[story.id]) {
    return
  }
  stopSpeech()
  activeStoryId.value = story.id
  viewMode.value = mode === 'listen' && speech.supported ? 'listen' : 'read'
  modalOpen.value = true
  persistLastSession(story.id, viewMode.value)
  if (viewMode.value === 'listen') {
    nextTick(() => startSpeech(true))
  }
}

async function loadStory(story) {
  if (!story || loadingState[story.id]) return
  loadingState[story.id] = true
  loadErrors[story.id] = ''
  try {
    const res = await fetch(story.source)
    if (!res.ok) throw new Error('Story file not found')
    const payload = await res.json()
    const paragraphs = Array.isArray(payload.paragraphs) ? payload.paragraphs : []
    const joiner = '\n\n'
    const text = paragraphs.join(joiner)
    const paragraphOffsets = []
    let cursor = 0
    paragraphs.forEach((paragraph, index) => {
      const length = paragraph.length
      paragraphOffsets.push({ index, start: cursor, end: cursor + length })
      cursor += length + joiner.length
    })
    storyContentMap[story.id] = {
      ...payload,
      paragraphs,
      text,
      paragraphOffsets,
      source: payload.source || `https://www.gutenberg.org/ebooks/${story.gutenbergId || story.id}`,
    }
  } catch (error) {
    console.error('Story load failed', story.id, error)
    loadErrors[story.id] =
      'We could not reach the story right now. Please check your connection and try again.'
  } finally {
    loadingState[story.id] = false
  }
}

function setViewMode(mode) {
  if (viewMode.value === mode) return
  if (mode === 'listen' && !speech.supported) return
  viewMode.value = mode
}

function closeModal() {
  modalOpen.value = false
  activeStoryId.value = ''
}

function stopSpeech() {
  if (!speech.supported) return
  window.speechSynthesis.cancel()
  utterance = null
  speech.speaking = false
  speech.paused = false
  speech.progress = 0
  speech.elapsedMs = 0
  speech.totalMs = 0
  speechStart = 0
  lastBoundaryTime = 0
  speech.currentParagraphIndex = -1
}

function restartSpeech() {
  if (!speech.supported) return
  stopSpeech()
  startSpeech(true)
}

function toggleSpeech() {
  if (!speech.supported) return
  if (speech.speaking && !speech.paused) {
    window.speechSynthesis.pause()
    speech.paused = true
    return
  }
  if (speech.paused) {
    window.speechSynthesis.resume()
    speech.paused = false
    return
  }
  startSpeech()
}

function startSpeech(auto = false) {
  if (!speech.supported || !activeStoryContent.value) return
  const text = activeStoryContent.value.text
  if (!text) return
  stopSpeech()
  utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = 'en-US'
  const availableVoices = window.speechSynthesis.getVoices()
  if (speech.selectedVoice) {
    const chosen =
      availableVoices.find((voice) => voice.voiceURI === speech.selectedVoice) || null
    if (chosen) {
      utterance.voice = chosen
      utterance.lang = chosen.lang || utterance.lang
    }
  }
  utterance.rate = 0.95
  speech.totalMs = computeEstimatedDuration(text)
  speech.elapsedMs = 0
  speech.progress = 0
  speech.currentParagraphIndex =
    activeStoryContent.value.paragraphOffsets?.[0]?.index ?? -1

  utterance.onstart = () => {
    speech.speaking = true
    speech.paused = false
    speechStart = performance.now()
    lastBoundaryTime = speechStart
    persistLastSession(activeStoryMeta.value?.id || '', 'listen')
  }
  utterance.onend = () => {
    speech.speaking = false
    speech.paused = false
    speech.progress = 1
    speech.elapsedMs = speech.totalMs
     const offsets = activeStoryContent.value?.paragraphOffsets || []
     if (offsets.length) {
       speech.currentParagraphIndex = offsets[offsets.length - 1].index
     }
  }
  utterance.onpause = () => {
    speech.paused = true
    speech.elapsedMs = Math.min(performance.now() - speechStart, speech.totalMs)
  }
  utterance.onresume = () => {
    speech.paused = false
    speechStart = performance.now() - speech.elapsedMs
  }
  utterance.onerror = () => {
    speech.speaking = false
    speech.paused = false
  }
  utterance.onboundary = (event) => {
    if (event.charIndex != null && text.length) {
      speech.progress = Math.min(event.charIndex / text.length, 0.999)
      const offsets = activeStoryContent.value?.paragraphOffsets || []
      if (offsets.length) {
        const target = event.charIndex
        let index = offsets.length - 1
        for (let i = 0; i < offsets.length; i += 1) {
          if (target < offsets[i].end + 1) {
            index = offsets[i].index
            break
          }
        }
        speech.currentParagraphIndex = index
      }
    }
    const now = performance.now()
    speech.elapsedMs = Math.min(now - speechStart, speech.totalMs)
    lastBoundaryTime = now
  }

  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(utterance)

  if (!auto) {
    persistLastSession(activeStoryMeta.value?.id || '', 'listen')
  }
}

function computeEstimatedDuration(text) {
  const words = text.split(/\s+/).filter(Boolean).length
  const wordsPerMinute = 140
  return Math.max((words / wordsPerMinute) * 60000, 60000)
}

function refreshVoices() {
  if (!speech.supported) return
  const available = window.speechSynthesis.getVoices()
  if (!available || !available.length) {
    setTimeout(refreshVoices, 250)
    return
  }
  const preferredVendors = ['Microsoft', 'Google', 'Apple', 'Natural', 'Jenny', 'Guy']
  const filtered = available
    .filter((voice) => voice.lang && voice.lang.toLowerCase().startsWith('en'))
    .map((voice) => {
      const priority = preferredVendors.some((token) =>
        voice.name.toLowerCase().includes(token.toLowerCase()),
      )
        ? 0
        : 1
      return { voice, priority }
    })
    .sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority
      return a.voice.name.localeCompare(b.voice.name)
    })
    .map((entry) => entry.voice)

  speech.voices = filtered
  if (!speech.selectedVoice && filtered.length) {
    speech.selectedVoice = filtered[0].voiceURI
  } else if (
    speech.selectedVoice &&
    !filtered.some((voice) => voice.voiceURI === speech.selectedVoice)
  ) {
    speech.selectedVoice = filtered.length ? filtered[0].voiceURI : ''
  }
}

function voiceLabel(voice) {
  if (!voice) return ''
  const lang = voice.lang ? voice.lang.split('-')[0] : ''
  return `${voice.name}${lang ? ` (${lang.toUpperCase()})` : ''}`
}

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

onMounted(() => {
  loadLastSession()
  if (speech.supported) {
    refreshVoices()
    if (typeof window !== 'undefined') {
      window.speechSynthesis.addEventListener('voiceschanged', refreshVoices)
    }
  }
  window.addEventListener('beforeunload', () => {
    stopSpeech()
  })
})

onBeforeUnmount(() => {
  stopSpeech()
  if (speech.supported && typeof window !== 'undefined') {
    window.speechSynthesis.removeEventListener('voiceschanged', refreshVoices)
  }
})

</script>

<style scoped>
.story-shell {
  border-radius: 18px;
  border: 1px solid #edf1f7;
  background: linear-gradient(180deg, #ffffff 0%, #f7fbff 100%);
}

.letter-spaced {
  letter-spacing: 0.08em;
}

.resume-chip {
  background: rgba(99, 102, 241, 0.12);
  padding: 10px 16px;
  border-radius: 999px;
}

.resume-icon {
  font-size: 28px;
}

.story-card {
  border-radius: 16px;
  border: 1px solid #edf1f7;
  overflow: hidden;
  background: #fff;
  box-shadow: 0 12px 32px rgba(28, 44, 82, 0.08);
  display: flex;
  flex-direction: column;
  height: 100%;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.story-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 22px 48px rgba(28, 44, 82, 0.12);
}

.story-cover {
  height: 150px;
  display: grid;
  place-items: center;
}

.cover-icon {
  font-size: 44px;
  filter: drop-shadow(0 6px 16px rgba(0, 0, 0, 0.18));
}

.story-body {
  padding: 20px 20px 22px;
  display: flex;
  flex-direction: column;
  flex-grow: 1;
}

.badges .badge {
  font-size: 0.75rem;
  font-weight: 600;
}

.bg-soft-primary {
  background: rgba(59, 130, 246, 0.16);
}
.bg-soft-muted {
  background: rgba(148, 163, 184, 0.16);
  color: #475569;
}

.story-title {
  font-size: 1.1rem;
  font-weight: 700;
  margin-bottom: 4px;
}

.story-summary {
  color: #566172;
  font-size: 0.96rem;
  flex-grow: 1;
}

.story-actions .btn {
  border-radius: 999px;
}

.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(9, 12, 20, 0.55);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: min(48px, 8vh) min(32px, 6vw);
  z-index: 1100;
}

.modal-card {
  width: min(880px, 100%);
  max-height: 90vh;
  border-radius: 24px;
  background: #fff;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 28px 60px rgba(18, 32, 72, 0.3);
}

.modal-header {
  padding: 24px 28px;
  border-bottom: 1px solid #eef1f7;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.modal-icon {
  width: 60px;
  height: 60px;
  border-radius: 18px;
  display: grid;
  place-items: center;
  font-size: 30px;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.35);
}

.modal-title {
  font-size: 1.35rem;
}

.btn-close-modal {
  border: none;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.12);
  font-size: 24px;
  line-height: 1;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background 0.2s ease;
}

.btn-close-modal:hover {
  background: rgba(15, 23, 42, 0.2);
}

.modal-tabs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  border-bottom: 1px solid #eef1f7;
}

.tab-btn {
  padding: 16px 20px;
  background: transparent;
  border: none;
  font-weight: 600;
  color: #4b5563;
  border-bottom: 3px solid transparent;
  transition: color 0.2s ease, border-color 0.2s ease;
}

.tab-btn.active {
  color: #2563eb;
  border-bottom-color: #2563eb;
}

.tab-btn:disabled {
  opacity: 0.55;
}

.modal-body {
  padding: 28px;
  flex: 1;
  overflow-y: auto;
}

.scrollable {
  background: linear-gradient(180deg, #ffffff 0%, #f8fbff 100%);
}

.loading-state {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 40px 0;
  justify-content: center;
}

.story-paragraph {
  font-size: 1rem;
  line-height: 1.7;
  color: #475569;
  margin-bottom: 16px;
}

.listen-area {
  background: linear-gradient(180deg, #f5f8ff 0%, #ffffff 70%);
  display: flex;
  align-items: center;
  justify-content: center;
}

.listen-card {
  width: min(520px, 100%);
  background: #fff;
  border-radius: 20px;
  box-shadow: 0 16px 40px rgba(29, 52, 121, 0.18);
  padding: 28px;
  display: grid;
  gap: 18px;
}

.listen-hero {
  width: 92px;
  height: 92px;
  border-radius: 24px;
  display: grid;
  place-items: center;
  font-size: 40px;
  margin: 0 auto;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.4);
}

.listen-summary {
  font-size: 0.95rem;
  margin-bottom: 0;
  text-align: center;
}

.listen-controls {
  display: grid;
  gap: 14px;
}

.voice-select {
  display: grid;
  gap: 4px;
}

.voice-note {
  border: 1px dashed rgba(59, 130, 246, 0.35);
  background: rgba(248, 250, 255, 0.9);
  border-radius: 16px;
  padding: 12px 16px;
  font-size: 0.9rem;
  color: #1d3b5c;
}

.voice-note-heading {
  font-weight: 600;
  margin-bottom: 6px;
}

.voice-note-list {
  padding-left: 18px;
}

.voice-note-link {
  font-weight: 600;
  color: #1f4fff;
  text-decoration: underline;
}

.voice-note-link:hover {
  color: #1536b6;
}

.listen-transcript {
  max-height: 220px;
  overflow-y: auto;
  padding: 14px 16px;
  border-radius: 16px;
  background: rgba(248, 250, 255, 0.85);
  border: 1px solid rgba(226, 232, 240, 0.6);
  display: grid;
  gap: 10px;
}

.listen-paragraph {
  font-size: 0.95rem;
  line-height: 1.6;
  color: #475569;
  margin: 0;
  padding-left: 8px;
  border-left: 2px solid transparent;
  transition: background 0.2s ease, border-color 0.2s ease;
}

.listen-paragraph.active {
  background: rgba(59, 130, 246, 0.12);
  border-left-color: #2563eb;
  color: #1f2937;
}

.progress-stack {
  display: grid;
  gap: 6px;
}

.progress {
  height: 10px;
  background: rgba(226, 232, 240, 0.8);
  border-radius: 999px;
  overflow: hidden;
}

.progress-bar {
  background: linear-gradient(90deg, #60a5fa 0%, #2563eb 100%);
}

.listen-actions .btn {
  border-radius: 999px;
}

.modal-footer {
  padding: 18px 24px;
  border-top: 1px solid #eef1f7;
  background: rgba(248, 251, 255, 0.85);
}

.story-modal-enter-active,
.story-modal-leave-active {
  transition: opacity 0.25s ease;
}

.story-modal-enter-from,
.story-modal-leave-to {
  opacity: 0;
}

.story-modal-enter-active .modal-card,
.story-modal-leave-active .modal-card {
  transition: transform 0.25s ease, opacity 0.25s ease;
}

.story-modal-enter-from .modal-card,
.story-modal-leave-to .modal-card {
  transform: translateY(18px);
  opacity: 0;
}

@media (max-width: 768px) {
  .story-shell {
    padding: 24px;
  }

  .resume-chip {
    width: 100%;
    justify-content: space-between;
  }

  .story-modal-enter-active,
  .story-modal-leave-active {
    transition-duration: 0.18s;
  }

  .modal-overlay {
    padding: 16px;
  }

  .modal-card {
    border-radius: 18px;
  }

  .modal-header,
  .modal-footer {
    padding-inline: 18px;
  }

  .modal-body {
    padding: 22px;
  }

  .story-actions {
    flex-direction: column;
  }
}
</style>
