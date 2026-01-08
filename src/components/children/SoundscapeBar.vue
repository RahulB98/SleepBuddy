<template>
  <div class="card p-4 mx-auto">
    <div class="d-flex align-items-center justify-content-between mb-3">
      <h3 class="h6 mb-0">Soundscapes</h3>
      <div class="text-muted small">Pick one background sound</div>
    </div>

    <!-- 3×2 grid -->
    <div class="row g-3">
      <div v-for="t in tracks" :key="t.id" class="col-12 col-md-6 col-lg-4">
        <button
          class="tile w-100 text-start"
          :class="{ active: currentId === t.id }"
          @click="toggleTrack(t)"
        >
          <div class="d-flex align-items-center gap-3">
            <div class="emoji">{{ t.emoji }}</div>
            <div class="flex-grow-1">
              <div class="title">{{ t.title }}</div>
              <div class="subtitle">{{ t.subtitle }}</div>
            </div>
            <div class="state ms-auto">
              <span v-if="currentId === t.id && isPlaying">⏸</span>
              <span v-else>▶️</span>
            </div>
          </div>
        </button>
      </div>
    </div>

    <!-- Controls -->
    <div class="d-flex align-items-center gap-3 mt-4 flex-wrap">
      <button class="btn btn-outline-secondary btn-sm" @click="stopAll" :disabled="!currentId">
        Stop
      </button>
      <div class="d-flex align-items-center gap-2">
        <label class="small text-muted">Volume</label>
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          v-model.number="volume"
          style="width: 160px"
        />
        <span class="small text-muted">{{ Math.round(volume * 100) }}%</span>
      </div>
      <div class="d-flex align-items-center gap-2 ms-auto">
        <div class="form-check mb-0">
          <input class="form-check-input" type="checkbox" id="loop" v-model="loop" />
          <label class="form-check-label small" for="loop">Loop</label>
        </div>
        <button
          v-if="isPlaying && currentVideoSrc && (!videoVisible || videoDocked)"
          class="btn btn-outline-primary btn-sm"
          @click="showVideo"
        >
          Open Video
        </button>
      </div>
    </div>
  </div>

  <transition name="video-overlay">
    <div
      v-if="videoVisible && currentVideoSrc"
      class="video-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Soundscape video"
      @click.self="minimizeVideo"
    >
      <div class="video-surface">
        <div class="video-actions">
          <button
            type="button"
            class="btn-action"
            @click="minimizeVideo"
            aria-label="Minimize video"
          >
            &#9472;
          </button>
          <button type="button" class="btn-action" @click="hideVideo" aria-label="Close video">
            &times;
          </button>
        </div>
        <video
          :key="currentId"
          :src="currentVideoSrc"
          class="stage-video"
          autoplay
          muted
          loop
          playsinline
        ></video>
      </div>
    </div>
  </transition>

  <transition name="video-dock">
    <div
      v-if="videoDocked && currentVideoSrc"
      class="video-dock"
      role="status"
      aria-live="polite"
    >
      <div class="dock-surface">
        <button type="button" class="btn-dock" @click="showVideo" aria-label="Expand video">
          &#9723;
        </button>
        <button type="button" class="btn-dock" @click="hideVideo" aria-label="Close video">
          &times;
        </button>
        <video
          :key="currentId"
          :src="currentVideoSrc"
          class="stage-video"
          autoplay
          muted
          loop
          playsinline
        ></video>
      </div>
    </div>
  </transition>

</template>

<script setup>
// Single-Audio player with 6 selectable tracks (looping)
import { ref, watch, onBeforeUnmount, computed } from 'vue'

// Map your files placed under /public/audio/
const tracks = [
  {
    id: 'rain',
    title: 'Rain',
    subtitle: 'steady rainfall',
    file: '/audio/sleepy-rain.mp3',
    videoFile: 'Rain.mp4',
    emoji: '🌧️',
  },
  {
    id: 'piano',
    title: 'Soft Piano',
    subtitle: 'gentle keys',
    file: '/audio/sleepy-piano.mp3',
    videoFile: 'Piano.mp4',
    emoji: '🎹',
  },
  {
    id: 'marimba',
    title: 'Marimba Chimes',
    subtitle: 'soft percussive',
    file: '/audio/sleepy-arimba.mp3',
    videoFile: 'Chimes.mp4',
    emoji: '🪘',
  },
  {
    id: 'night',
    title: '9PM Night',
    subtitle: 'calm night air',
    file: '/audio/sleepy-9pm.mp3',
    videoFile: 'Night.mp4',
    emoji: '🌙',
  },
  {
    id: 'med',
    title: 'Meditation Pad',
    subtitle: 'warm drone',
    file: '/audio/sleepy-meditation.mp3',
    videoFile: 'Meditation pad.mp4',
    emoji: '🧘',
  },
  {
    id: 'relax',
    title: 'Deep Relax',
    subtitle: 'slow ambience',
    file: '/audio/sleepy-rerlax.mp3',
    videoFile: 'Deep Relax.mp4',
    emoji: '😴',
  },
]

const audio = new Audio()
audio.preload = 'auto'

const currentId = ref('')
const isPlaying = ref(false)
const volume = ref(0.5)
const loop = ref(true)

const currentTrack = computed(() => tracks.find((track) => track.id === currentId.value) || null)
const currentVideoSrc = computed(() => {
  if (!currentTrack.value?.videoFile) return ''
  return `/meditation/${encodeURIComponent(currentTrack.value.videoFile)}`
})
const videoVisible = ref(false)
const videoDocked = ref(false)

audio.loop = loop.value
audio.volume = volume.value

watch(volume, (v) => {
  audio.volume = v
})
watch(loop, (v) => {
  audio.loop = v
})
watch(isPlaying, (playing) => {
  if (!playing) {
    videoVisible.value = false
    videoDocked.value = false
  }
})
watch(currentVideoSrc, (src) => {
  if (!src) {
    videoVisible.value = false
    videoDocked.value = false
  }
})

function playTrack(t) {
  if (!t) return
  // if switching track
  if (currentId.value !== t.id) {
    currentId.value = t.id
    audio.src = t.file
  }
  videoDocked.value = false
  videoVisible.value = true
  audio.loop = loop.value
  audio.volume = volume.value
  audio
    .play()
    .then(() => {
      isPlaying.value = true
    })
    .catch(() => {
      // autoplay may be blocked; user must click again
      isPlaying.value = false
    })
}

function pause() {
  audio.pause()
  isPlaying.value = false
  videoVisible.value = false
  videoDocked.value = false
}

function stopAll() {
  audio.pause()
  audio.currentTime = 0
  isPlaying.value = false
  currentId.value = ''
  videoVisible.value = false
  videoDocked.value = false
}

function toggleTrack(t) {
  // same track: toggle play/pause
  if (currentId.value === t.id) {
    isPlaying.value ? pause() : playTrack(t)
  } else {
    playTrack(t)
  }
}

// keep UI in sync when user pauses via system controls
audio.addEventListener('pause', () => {
  isPlaying.value = false
})
audio.addEventListener('play', () => {
  isPlaying.value = true
})

onBeforeUnmount(() => {
  audio.pause()
})

function showVideo() {
  if (!currentVideoSrc.value) return
  videoVisible.value = true
  videoDocked.value = false
}

function hideVideo() {
  videoVisible.value = false
  videoDocked.value = false
}

function minimizeVideo() {
  videoVisible.value = false
  videoDocked.value = true
}
</script>

<style scoped>
.tile {
  border: 1px solid #edf1f7;
  border-radius: 14px;
  padding: 14px 16px;
  background: #fff;
  transition:
    transform 0.15s ease,
    box-shadow 0.15s ease,
    border-color 0.15s ease;
}
.tile:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 14px rgba(16, 24, 40, 0.06);
}
.tile.active {
  border-color: #cfe3ff;
  box-shadow: 0 8px 18px rgba(88, 133, 255, 0.12);
  background: linear-gradient(180deg, #f7fbff 0%, #ffffff 60%);
}
.emoji {
  font-size: 28px;
  width: 36px;
  text-align: center;
}
.title {
  font-weight: 600;
  line-height: 1.1;
}
.subtitle {
  font-size: 12px;
  color: #6b7280;
}
.state {
  font-size: 18px;
  opacity: 0.8;
}

.stage-video {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
}
.video-overlay {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(15, 23, 42, 0.65);
  backdrop-filter: blur(6px);
  z-index: 1050;
}
.video-surface {
  position: relative;
  width: min(900px, 94vw);
  aspect-ratio: 16 / 9;
  max-height: min(78vh, 58vw);
  border-radius: 24px;
  overflow: hidden;
  background: #000;
  box-shadow: 0 20px 48px rgba(15, 23, 42, 0.4);
}
.video-actions {
  position: absolute;
  top: 16px;
  right: 16px;
  display: flex;
  gap: 10px;
  z-index: 2;
}
.btn-action {
  border: none;
  width: 40px;
  height: 40px;
  border-radius: 999px;
  font-size: 22px;
  line-height: 1;
  display: grid;
  place-items: center;
  background: rgba(0, 0, 0, 0.48);
  color: #fff;
  cursor: pointer;
  transition: background 0.2s ease;
}
.btn-action:hover {
  background: rgba(0, 0, 0, 0.72);
}
.video-overlay-enter-active,
.video-overlay-leave-active {
  transition: opacity 0.24s ease;
}
.video-overlay-enter-active .video-surface,
.video-overlay-leave-active .video-surface {
  transition: transform 0.24s ease, opacity 0.24s ease;
}
.video-overlay-enter-from,
.video-overlay-leave-to {
  opacity: 0;
}
.video-overlay-enter-from .video-surface,
.video-overlay-leave-to .video-surface {
  transform: scale(0.92);
  opacity: 0.6;
}
.video-dock {
  position: fixed;
  right: min(24px, 4vw);
  bottom: min(24px, 4vw);
  z-index: 1040;
}
.dock-surface {
  position: relative;
  width: min(320px, 45vw);
  max-width: 360px;
  aspect-ratio: 16 / 9;
  border-radius: 18px;
  overflow: hidden;
  box-shadow: 0 12px 28px rgba(15, 23, 42, 0.26);
  background: #000;
}
.dock-surface .stage-video {
  pointer-events: none;
}
.btn-dock {
  position: absolute;
  top: 10px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  border: none;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  font-size: 18px;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background 0.2s ease;
  z-index: 2;
}
.btn-dock:first-of-type {
  right: 48px;
}
.btn-dock:last-of-type {
  right: 10px;
}
.btn-dock:hover {
  background: rgba(0, 0, 0, 0.75);
}
.video-dock-enter-active,
.video-dock-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.video-dock-enter-from,
.video-dock-leave-to {
  opacity: 0;
  transform: translateY(12px) scale(0.95);
}

@media (max-width: 768px) {
  .video-overlay {
    padding: 16px;
  }
  .video-surface {
    width: 100%;
    max-width: 100%;
    border-radius: 18px;
  }
  .dock-surface {
    width: min(80vw, 320px);
    border-radius: 14px;
  }
}
</style>
