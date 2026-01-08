<script setup>
import { ref, computed, onMounted, watch, onBeforeUnmount, nextTick } from 'vue'
import Papa from 'papaparse'
import { Chart, BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend } from 'chart.js'
Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend)

// CSV
const CSV_URL = encodeURI('/data/3_12y_by_Age_Weight_Sex___Recommended_Intakes__Sugars___WHO_recommended_max_.csv')

// ---------- State ----------
const rows = ref([])
const loading = ref(true)
const error = ref('')

// Dropdowns
const sexOptions = ['Boys', 'Girls']
const ageOptions = ref([])
const weightOptions = ref([])
const sex = ref('Boys')
const age = ref(null)
const weight = ref(null)

// Helpers
const isNonEmpty = v => v !== null && v !== undefined && String(v).trim() !== ''
const normalizeHeader = h => String(h ?? '').trim()

// ---------- Load CSV ----------
onMounted(async () => {
  try {
    const res = await fetch(CSV_URL, { cache: 'no-store' })
    if (!res.ok) throw new Error(`HTTP ${res.status} – failed to fetch CSV.`)

    const text = await res.text()
    const parsed = Papa.parse(text, {
      header: true, dynamicTyping: true, skipEmptyLines: true, delimiter: '', transformHeader: normalizeHeader,
    })
    if (parsed.errors?.length) throw new Error(`CSV parse error: ${parsed.errors[0].message || 'unknown'}`)

    const data = parsed.data
    if (!Array.isArray(data) || data.length === 0) throw new Error('CSV loaded but has no data rows.')

    const cols = Object.keys(data[0] || {})
    const required = ['Age (years)', 'Sex', 'Weight (kg)']
    const missing = required.filter(c => !cols.includes(c))
    if (missing.length) throw new Error(`CSV is missing required columns: ${missing.join(', ')}`)

    rows.value = data

    const ages = Array.from(new Set(rows.value.map(r => Number(r['Age (years)']))))
      .filter(Number.isFinite).sort((a,b)=>a-b)
    if (!ages.length) throw new Error('No age values found in CSV.')
    ageOptions.value = ages
    age.value = ages.includes(6) ? 6 : ages[0]
  } catch (e) {
    error.value = String(e?.message || e)
  } finally {
    loading.value = false
  }
})

// ---------- Selections ----------
const candidates = computed(() =>
  rows.value.filter(r =>
    Number(r['Age (years)']) === Number(age.value) &&
    String(r['Sex']).trim() === sex.value
  )
)
watch([age, sex, candidates], () => {
  const weights = Array.from(new Set(candidates.value.map(r => Number(r['Weight (kg)']))))
    .filter(Number.isFinite).sort((a,b)=>a-b)
  weightOptions.value = weights
  if (!weights.length) { weight.value = null; return }
  if (!weights.includes(Number(weight.value))) {
    weight.value = weights[Math.floor(weights.length/2)]
  }
}, { immediate: true })

const match = computed(() => {
  if (!candidates.value.length || weight.value == null) return null
  return candidates.value.find(r => Number(r['Weight (kg)']) === Number(weight.value)) || null
})

// ---------- Stat cards (with icons) ----------
const statCards = computed(() => {
  if (!match.value) return []
  return [
    { key: 'Energy (kcal/day)', label: 'Energy', unit: 'kcal/day', accent: 'energy', icon: 'bolt' },
    { key: 'Protein (Recommended Dietary Intake) (g/day)', label: 'Protein (RDI)', unit: 'g/day', accent: 'protein', icon: 'muscle' },
    { key: 'Sugars (WHO recommended maximum) (g/day)', label: 'Sugars (WHO max)', unit: 'g/day', accent: 'sugars', icon: 'candy' },
  ]
  .map(c => ({ ...c, value: match.value[c.key] }))
  .filter(c => isNonEmpty(c.value))
})

// ---------- Table rows（已不使用表格展示，保留给图表数据源） ----------
const tableRows = computed(() => {
  if (!match.value) return []
  const meta = new Set(['Age (years)', 'Sex', 'Weight (kg)'])
  const keys = Object.keys(match.value).filter(k => !meta.has(k) && isNonEmpty(match.value[k]))
  return keys.map(k => ({ label: k, value: match.value[k] }))
})

/* ===== 单位选择 + 水平条形图（按单位分组 & 动态配色） ===== */
const unitOptions = [
  { label: 'Energy (kcal/day)',  key: 'kcal/day' },
  { label: 'Macros (g/day)',     key: 'g/day' },
  { label: 'Micros (mg/day)',    key: 'mg/day' },
  { label: 'Vitamin A (µg RAE/day)', key: 'µg RAE/day' },
  { label: 'Micros (µg/day)',    key: 'µg/day' }, // 除 RAE 外的 µg
]
const selectedUnit = ref('mg/day')

function labelMatchesUnit(label, unitKey) {
  const L = String(label)
  if (unitKey === 'µg RAE/day') return /\(.*?µg\s*RAE\/day.*?\)/i.test(L) || /µg\s*RAE\/day/i.test(L)
  if (unitKey === 'µg/day')     return /\(.*?µg\/day.*?\)/i.test(L) && !/RAE/i.test(L)
  return new RegExp(`\\(${unitKey.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&')}\\)`, 'i').test(L)
}

function parseAmountToNumber(raw) {
  if (raw == null) return NaN
  const s = String(raw).trim()
  const rangeMatch = s.match(/(\d+(?:\.\d+)?)\s*[–-]\s*(\d+(?:\.\d+)?)/)
  if (rangeMatch) {
    const a = parseFloat(rangeMatch[1]); const b = parseFloat(rangeMatch[2])
    return (a + b) / 2
  }
  const numMatch = s.match(/(\d+(?:\.\d+)?)/)
  if (numMatch) return parseFloat(numMatch[1])
  return NaN
}

const unitChartData = computed(() => {
  const key = selectedUnit.value
  const rows = (tableRows.value || [])
    .filter(r => labelMatchesUnit(r.label, key) && isNonEmpty(r.value))
    .map(r => ({
      label: r.label.replace(/\s*\(.*?\)\s*/g, m => (m.includes(key) ? '' : m)).trim(),
      value: parseAmountToNumber(r.value)
    }))
    .filter(x => Number.isFinite(x.value))
    .sort((a, b) => b.value - a.value)
  return rows
})

// —— 动态配色：根据单位返回一套颜色 —— //
function paletteForUnit(unit) {
  switch (unit) {
    case 'kcal/day':    // indigo
      return { bg: 'rgba(99,102,241,0.45)', border: 'rgba(99,102,241,0.95)', hbg: 'rgba(99,102,241,0.65)', hbd: 'rgba(99,102,241,1)' }
    case 'g/day':       // teal
      return { bg: 'rgba(45,212,191,0.45)', border: 'rgba(13,148,136,0.95)', hbg: 'rgba(45,212,191,0.65)', hbd: 'rgba(13,148,136,1)' }
    case 'mg/day':      // violet
      return { bg: 'rgba(139,92,246,0.45)', border: 'rgba(109,40,217,0.95)', hbg: 'rgba(139,92,246,0.65)', hbd: 'rgba(109,40,217,1)' }
    case 'µg/day':      // rose
      return { bg: 'rgba(244,63,94,0.45)', border: 'rgba(190,18,60,0.95)', hbg: 'rgba(244,63,94,0.65)', hbd: 'rgba(190,18,60,1)' }
    case 'µg RAE/day':  // amber
      return { bg: 'rgba(251,191,36,0.45)', border: 'rgba(217,119,6,0.95)', hbg: 'rgba(251,191,36,0.65)', hbd: 'rgba(217,119,6,1)' }
    default:            // slate
      return { bg: 'rgba(148,163,184,0.45)', border: 'rgba(71,85,105,0.95)', hbg: 'rgba(148,163,184,0.65)', hbd: 'rgba(71,85,105,1)' }
  }
}

let unitChart = null
function renderUnitChart() {
  const canvas = document.getElementById('unitChart')
  if (!canvas) return

  const rows = unitChartData.value
  if (!rows.length) {
    if (unitChart) { unitChart.destroy(); unitChart = null }
    return
  }

  const pal = paletteForUnit(selectedUnit.value)
  const data = {
    labels: rows.map(x => x.label),
    datasets: [{
      label: `Recommended (${selectedUnit.value})`,
      data: rows.map(x => x.value),
      borderWidth: 1,
      backgroundColor: pal.bg,
      borderColor: pal.border,
      hoverBackgroundColor: pal.hbg,
      hoverBorderColor: pal.hbd,
    }]
  }

  const options = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    scales: { x: { beginAtZero: true, ticks: { precision: 0 } } },
    plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => `${ctx.raw} ${selectedUnit.value}` } } }
  }

  if (unitChart) unitChart.destroy()
  unitChart = new Chart(canvas, { type: 'bar', data, options })
}

// 保证首次就能看到图
onMounted(async () => { await nextTick(); renderUnitChart() })
watch([tableRows, selectedUnit, match], async () => { await nextTick(); renderUnitChart() })
onBeforeUnmount(() => { if (unitChart) { unitChart.destroy(); unitChart = null } })
</script>

<template>
  <div class="cia">
    <!-- Fancy Header + Filters -->
    <div class="card panel shadow-soft rounded-4 mb-4 header-card">
      <div class="card-body">
        <div class="d-flex align-items-center justify-content-between flex-wrap gap-3">
          <div class="title-wrap">
            <h3 class="title-gradient">Child Intake Advisor</h3>
            <div class="title-underline"></div>
            <p class="text-muted small mt-2 mb-0">
              Select <b>sex</b>, <b>age</b>, and <b>weight</b> to view the daily recommended intakes.
            </p>
          </div>

          <!-- Summary badge -->
          <span v-if="match" class="badge gradient-badge">
            Age {{ age }} · {{ sex }} · {{ weight }} kg
          </span>
        </div>

        <!-- Filter cards -->
        <div class="row g-3 mt-3">
          <div class="col-12 col-md-4">
            <div class="filter-card">
              <label class="form-label">Sex</label>
              <select class="form-select stylish filter-select" v-model="sex" :disabled="loading" aria-label="Select sex">
                <option v-for="s in sexOptions" :key="s" :value="s">{{ s }}</option>
              </select>
            </div>
          </div>

          <div class="col-6 col-md-4">
            <div class="filter-card">
              <label class="form-label">Age (years)</label>
              <select class="form-select stylish filter-select" v-model="age" :disabled="loading || !ageOptions.length" aria-label="Select age">
                <option v-for="a in ageOptions" :key="a" :value="a">{{ a }}</option>
              </select>
            </div>
          </div>

          <div class="col-6 col-md-4">
            <div class="filter-card">
              <label class="form-label">Weight (kg)</label>
              <select class="form-select stylish filter-select" v-model="weight" :disabled="loading || !weightOptions.length" aria-label="Select weight">
                <option v-for="w in weightOptions" :key="w" :value="w">{{ w }}</option>
              </select>
            </div>
          </div>
        </div>

      </div>
    </div>

    <!-- Status -->
    <div v-if="loading" class="loading">Loading…</div>
    <div v-else-if="error" class="alert alert-danger border-0 shadow-soft rounded-4">{{ error }}</div>

    <!-- Results -->
    <div v-else>
      <div v-if="!match" class="alert alert-warning border-0 shadow-soft rounded-4">
        No matching row. Check that the selected age & sex exist in the CSV.
      </div>

      <!-- Stat cards with icons -->
      <div v-else class="row g-3">
        <div v-for="(c, i) in statCards" :key="i" class="col-12 col-md-4">
          <div class="stat card rounded-4 h-100 hover-lift" :data-accent="c.accent">
            <div class="card-body d-flex align-items-start gap-3">
              <div class="stat-icon-wrap">
                <!-- inline SVG icons -->
                <svg v-if="c.icon==='bolt'" class="stat-icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z" fill="currentColor"/>
                </svg>
                <svg v-else-if="c.icon==='muscle'" class="stat-icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M9 3c1.1 0 2 .9 2 2v2h2a6 6 0 016 6v1a4 4 0 01-4 4h-3l-1 3H9l1-3H8a5 5 0 01-5-5v-1a6 6 0 016-6h0V5c0-1.1.9-2 2-2z" fill="currentColor"/>
                </svg>
                <svg v-else-if="c.icon==='candy'" class="stat-icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 7a5 5 0 015 5 5 5 0 11-5-5zm8 1l-2 1 1 2 2-1-1-2zM4 15l2-1-1-2-2 1 1 2z" fill="currentColor"/>
                </svg>
              </div>
              <div class="flex-1">
                <div class="stat-label">{{ c.label }}</div>
                <div class="stat-value">
                  {{ c.value }} <span v-if="c.unit" class="stat-unit">{{ c.unit }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Unit selector + chart -->
      <div class="card panel shadow-soft rounded-4 mt-4" v-if="match">
        <div class="card-body">
          <div class="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
            <h4 class="h6 fw-bold mb-0">Nutrients by Unit</h4>
            <div class="d-flex align-items-center gap-2">
              <label class="form-label mb-0 small text-muted">Unit</label>
              <select class="form-select stylish" v-model="selectedUnit" style="min-width: 220px;">
                <option v-for="u in unitOptions" :key="u.key" :value="u.key">{{ u.label }}</option>
              </select>
            </div>
          </div>
          <div class="chart-wrap">
            <canvas id="unitChart"></canvas>
          </div>
        </div>
      </div>

    </div>
  </div>
</template>

<style scoped>
:root {
  --sb-bg: #ffffff;
  --sb-line: #e9edf3;
  --sb-text-muted: #6b7280;
  --sb-indigo: #6366f1;
  --sb-teal: #14b8a6;
  --sb-rose: #f43f5e;
  --sb-shadow: 0 6px 20px rgba(17, 24, 39, 0.08);
  --sb-shadow-hover: 0 10px 28px rgba(17, 24, 39, 0.14);

  /* Cards theme */
  --energy-bg: #eef2ff;   --energy-text: #3730a3; /* indigo */
  --protein-bg: #ecfeff;  --protein-text: #115e59;/* teal */
  --sugars-bg: #fff1f2;   --sugars-text: #9f1239; /* rose */

  /* Header gradient */
  --hdr-from: #eef2ff;
  --hdr-to: #fefce8;
}

.panel { background: var(--sb-bg); border: 1px solid var(--sb-line); }
.shadow-soft { box-shadow: var(--sb-shadow); }
.loading { color: var(--sb-text-muted); }


/* ---------- Fancy header ---------- */
.header-card {
  border: 1px solid rgba(99,102,241,0.12);
  background: linear-gradient(180deg, var(--hdr-from), #fff 35%, var(--hdr-to));
}

.title-wrap { position: relative; }
.title-gradient {
  font-weight: 800;
  letter-spacing: .2px;
  margin: 0;
  background: linear-gradient(90deg, #4f46e5, #06b6d4, #f59e0b);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 1px 0 rgba(0,0,0,0.04));
  animation: titleFade .45s ease-out both;
}
@keyframes titleFade {
  from { opacity: 0; transform: translateY(6px) scale(0.98); }
  to   { opacity: 1; transform: translateY(0) scale(1); }
}
.title-underline {
  height: 3px; width: 120px; border-radius: 999px;
  background: linear-gradient(90deg, #4f46e5, #06b6d4, #f59e0b);
  opacity: .35; margin-top: .35rem;
}
.gradient-badge {
  background: linear-gradient(90deg, rgba(79,70,229,.12), rgba(6,182,212,.12), rgba(245,158,11,.12));
  color: #334155; border: 1px solid rgba(99,102,241,.15);
  padding: .5rem .75rem; border-radius: 999px; font-weight: 600;
}

/* ---------- Filter cards ---------- */
.filter-card {
  border-radius: 16px;
  padding: .9rem;
  border: 1px solid rgba(148,163,184,.25);
  background:
    linear-gradient(#fff, #fff) padding-box,
    linear-gradient(90deg, rgba(99,102,241,.35), rgba(20,184,166,.35)) border-box;
  transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease;
}
.filter-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--sb-shadow-hover);
  border-color: rgba(99,102,241,.45);
}
.filter-select {
  background: #ffffffcc;
  border-radius: 12px;
  border: 1px solid rgba(99,102,241,.2);
  transition: border-color .2s ease, box-shadow .2s ease, transform .08s ease;
}
.filter-select:focus {
  border-color: #4f46e5;
  box-shadow: 0 0 0 .2rem rgba(79,70,229,.15);
  transform: translateY(-1px);
}
.form-label { font-weight: 600; color: #475569; }

/* ---------- Stat cards ---------- */
.stat { border: 1px solid var(--sb-line); border-radius: .75rem; transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease; }
.stat .stat-label { font-size: .85rem; color: var(--sb-text-muted); }
.stat .stat-value { font-size: 1.7rem; font-weight: 700; line-height: 1.1; }
.stat .stat-unit { margin-left: .25rem; font-size: .9rem; color: var(--sb-text-muted); font-weight: 500; }

.stat[data-accent="energy"]  { background: linear-gradient(180deg, var(--energy-bg), #fff); border-left: 6px solid var(--sb-indigo); }
.stat[data-accent="protein"] { background: linear-gradient(180deg, var(--protein-bg), #fff); border-left: 6px solid var(--sb-teal); }
.stat[data-accent="sugars"]  { background: linear-gradient(180deg, var(--sugars-bg), #fff); border-left: 6px solid var(--sb-rose); }

.stat[data-accent="energy"]  .stat-label { color: #4f46e5; }
.stat[data-accent="protein"] .stat-label { color: #0f766e; }
.stat[data-accent="sugars"]  .stat-label { color: #be123c; }

.stat[data-accent="energy"]  .stat-value { color: var(--energy-text); }
.stat[data-accent="protein"] .stat-value { color: var(--protein-text); }
.stat[data-accent="sugars"]  .stat-value { color: var(--sugars-text); }

.hover-lift:hover { transform: translateY(-3px) scale(1.015); box-shadow: var(--sb-shadow-hover); }

/* Icons */
.stat-icon-wrap {
  width: 40px; height: 40px; border-radius: 12px;
  display: grid; place-items: center;
}
.stat[data-accent="energy"]  .stat-icon-wrap { background: #e0e7ff; color: #4f46e5; }
.stat[data-accent="protein"] .stat-icon-wrap { background: #ccfbf1; color: #0f766e; }
.stat[data-accent="sugars"]  .stat-icon-wrap { background: #ffe4e6; color: #be123c; }
.stat-icon { width: 22px; height: 22px; display: block; }

/* ---------- Chart ---------- */
.chart-wrap {
  height: 360px; border: 1px solid var(--sb-line); border-radius: .75rem; padding: .5rem .75rem;
}

/* ---------- Utilities ---------- */
.form-select.stylish:focus {
  border-color: var(--sb-indigo);
  box-shadow: 0 0 0 0.2rem rgba(99,102,241,0.15);
  outline: none; transition: box-shadow .2s ease, border-color .2s ease;
}

@media (max-width: 576px) {
  .stat .stat-value { font-size: 1.5rem; }
}
</style>
