<template>
  <div>
    <!-- Hero -->
    <section class="hero-hero d-flex align-items-center">
      <div class="container text-center">
        <h1 class="display-3 fw-bold text-white text-shadow">Sleep-Buddy</h1>
        <p class="lead text-white-50 text-shadow">Better bedtime habits for kids & families</p>
      </div>
    </section>

    <!-- 💥 Explosive Button -->
    <div class="text-center my-5">
      <button class="boom-btn" @click="openIntro">
        💥 Curious what we do? Click me! 💥
      </button>
    </div>

    <!-- Two modules -->
    <section class="container py-5">
      <div class="row g-4 justify-content-center">
        <div class="col-md-5">
          <router-link to="/parent" class="card card-select text-decoration-none h-100">
            <div class="card-body text-center p-5">
              <div class="emoji mb-2">👨‍👩‍👧</div>
              <h2 class="h3 text-dark mb-2">Parent</h2>
              <p class="text-muted mb-0">Guidance, routines & reminders</p>
            </div>
          </router-link>
        </div>
        <div class="col-md-5">
          <router-link to="/children" class="card card-select text-decoration-none h-100">
            <div class="card-body text-center p-5">
              <div class="emoji mb-2">🌙</div>
              <h2 class="h3 text-dark mb-2">Children</h2>
              <p class="text-muted mb-0">Stories, meditation & activities</p>
            </div>
          </router-link>
        </div>
      </div>
    </section>

    <!-- Footer -->
    <footer class="text-center text-muted py-4">
      © {{ new Date().getFullYear() }} SleepBuddy
    </footer>

    <!-- 🌙 Quick Start Guide Modal -->
    <div v-if="showIntro" class="intro-modal" @click.self="closeIntro">
      <div class="intro-content" role="dialog" aria-modal="true" aria-labelledby="introTitle">
        <button class="intro-close" @click="closeIntro" aria-label="Close">×</button>

        <h2 id="introTitle" class="mb-2">🌟 Welcome to SleepBuddy!</h2>
        <p class="text-muted mb-3">A 1-minute tour to get you started.</p>

        <!-- Target Audience -->
        <div class="qs-section">
          <h3 class="qs-heading">🎯 Target Audience</h3>
          <p>
            <b>SleepBuddy is designed for busy parents</b> who want an easier way to help their
            children build healthy, consistent sleep habits — without adding more stress to daily life.
          </p>
        </div>

        <!-- Children -->
        <div class="qs-section">
          <h3 class="qs-heading">👧 Children</h3>
          <ol class="qs-list">
            <li><b>Healthy Sleep Habits</b>
              <ul>
                <li><b>Bedtime Stories</b> — calming audio stories to wind down.</li>
                <li><b>Guided Meditation</b> — short, soothing tracks for faster sleep.</li>
              </ul>
            </li>
            <li><b>Bedtime Routine Coach</b>
              <ul>
                <li><b>Routine Builder</b> — personalise steps (bath → brush → screens off → story).</li>
                <li><b>Printable Checklist</b> — one-click PDF to tick off nightly.</li>
              </ul>
            </li>
            <li><b>Move-More Fun Zone</b>
              <ul>
                <li><b>Playground Finder</b> — find nearby parks for daytime activity.</li>
                <li><b>Activity Suggestions</b> — fun ideas with simple intensity/time cues.</li>
              </ul>
            </li>
          </ol>
        </div>

        <!-- Parent -->
        <div class="qs-section">
          <h3 class="qs-heading">👨‍👩‍👧 Parent</h3>
          <ol class="qs-list">
            <li><b>Benefits of Meditation for Children</b>
              <ul>
                <li>Why it helps mood, focus, and sleep.</li>
                <li>Do’s & Don’ts for calm, age-friendly practice.</li>
              </ul>
            </li>
            <li><b>Nutritional Intake Recommendations</b>
              <ul>
                <li><b>Child Intake Advisor</b> — enter basics → get tailored guidance.</li>
                <li><b>Meal Planner</b> — browse foods, check nutrition, plan balanced meals.</li>
              </ul>
            </li>
            <li><b>Parent Dashboard (simplified)</b>
              <ul>
                <li><b>Age Group Filter</b> — pick 2–3, 4–8, 9–13, or 14–18.</li>
                <li><b>Two charts</b> — <i>Nutrition vs ADG</i> & <i>Daily Movement</i>.</li>
                <li><b>Tips panel</b> — age-specific, actionable guidance.</li>
                <li><b>Playground link</b> — open nearby playground map.</li>
              </ul>
            </li>
          </ol>
        </div>

        <div class="qs-actions">
          <button class="cta-btn" @click="closeIntro">Got it!</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'

const showIntro = ref(false)

const openIntro = () => {
  showIntro.value = true
  document.body.style.overflow = 'hidden'
}
const closeIntro = () => {
  showIntro.value = false
  document.body.style.overflow = ''
}

const onKeydown = (e) => {
  if (e.key === 'Escape' && showIntro.value) closeIntro()
}
onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>
