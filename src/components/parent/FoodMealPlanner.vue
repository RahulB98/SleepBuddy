<script setup>
import { ref, computed, onMounted } from 'vue'
import Papa from 'papaparse'

// ===== CSV path (place in public/data). Update if you renamed the file. =====
const CSV_URL = encodeURI('/data/Children_Foods.csv')

// ===== State =====
const rows = ref([])
const loading = ref(true)
const error = ref('')

const nameCol = ref('')      // Detected food name column
const allNames = ref([])     // Unique food names for datalist

// UI controls
const newFood = ref('')      // Selected food name to add
const items = ref([])        // [{ name, grams }]

// ===== NEW: Meal filter state =====
const selectedMeal = ref('all') // 'all' | 'breakfast' | 'lunch' | 'dinner'
const namesByMeal = ref({ breakfast: [], lunch: [], dinner: [], all: [] })

// ===== Helpers =====
const normalizeHeader = h => String(h ?? '').trim()
const isNonEmpty = v => v !== null && v !== undefined && String(v).trim() !== ''
const toNum = v => {
  const n = Number(v)
  return Number.isFinite(n) ? n : NaN
}

// Try to detect the food-name column
function detectNameCol(sample) {
  const candidates = ['FoodName', 'Food name', 'Food', 'Name']
  const keys = Object.keys(sample || {})
  for (const k of candidates) if (keys.includes(k)) return k
  // fallback: first non-numeric-looking column
  return keys.find(k => isNaN(toNum(sample[k]))) || keys[0]
}

// Detect numeric nutrient columns (per 100 g) by sampling
function detectNumericColumns(list, excludeKeys) {
  const keys = Object.keys(list[0] || {})
  const numerics = []
  for (const k of keys) {
    if (excludeKeys.has(k)) continue
    const take = list.slice(0, 20)
    const count = take.reduce((acc, r) => acc + (Number.isFinite(toNum(r[k])) ? 1 : 0), 0)
    if (count >= Math.max(3, Math.ceil(take.length / 2))) numerics.push(k)
  }
  return numerics
}

function getRowByName(name) {
  return rows.value.find(r => String(r[nameCol.value]).trim() === String(name).trim()) || null
}

// ===== NEW: Hard-coded meal groups (names exactly as in your screenshots) =====
const BF_LIST = [
  'Apple (raw, with skin)',
  'Banana (raw)',
  'Egg (boiled)',
  'Yogurt (plain, low-fat)',
  'Whole-wheat bread',
  'Cow’s milk (2%)',
  'Fortified oat cereal (ready-to-eat)',
  'Fruit salad (mixed)',
  'Cheddar cheese',
  'Orange (raw)',
  'Strawberries (raw)'
]
const LU_LIST = [
  'Chicken breast (cooked)',
  'Chicken & vegetable stir-fry (noodles omitted)',
  'Lean beef (cooked, 90% lean)',
  'Brown rice (cooked)',
  'Hummus (plain)',
  'Broccoli (raw)',
  'Lentils (boiled)',
  'Tofu (firm, calcium-set)',
  'Tofu–veggie noodle bowl (noodles optional)',
  'Vegetable bacon pizza (slice, composite est.)',
  'Whole-wheat bread' // 三明治/主食可午餐
]
const DI_LIST = [
  'Salmon (baked)',
  'Tuna (canned in water, drained)',
  'Whole-wheat spaghetti with tomato–lentil sauce',
  'Sweet potato (orange, raw)',
  'Spinach (raw)',
  'Carrot (raw)',
  'Brown rice (cooked)',   // 晚餐配饭
  'Broccoli (raw)'         // 晚餐配菜
]

// ===== Load CSV =====
onMounted(async () => {
  try {
    const res = await fetch(CSV_URL, { cache: 'no-store' })
    if (!res.ok) throw new Error(`HTTP ${res.status} – failed to fetch CSV`)
    const text = await res.text()
    const parsed = Papa.parse(text, {
      header: true,
      dynamicTyping: true,
      skipEmptyLines: true,
      delimiter: '',
      transformHeader: normalizeHeader
    })
    if (parsed.errors?.length) throw new Error(`CSV parse error: ${parsed.errors[0].message || 'unknown'}`)
    rows.value = parsed.data
    if (!rows.value.length) throw new Error('CSV loaded but has no rows.')

    // Detect name column and build datalist
    nameCol.value = detectNameCol(rows.value[0])
    const names = Array.from(new Set(
      rows.value.map(r => String(r[nameCol.value]).trim()).filter(isNonEmpty)
    )).sort()
    allNames.value = names

    // ===== NEW: Build meal index from hard-coded lists (only keep names that exist in CSV) =====
    const inCSV = new Set(allNames.value)
    const B = BF_LIST.filter(n => inCSV.has(n)).sort()
    const L = LU_LIST.filter(n => inCSV.has(n)).sort()
    const D = DI_LIST.filter(n => inCSV.has(n)).sort()
    namesByMeal.value = {
      breakfast: B,
      lunch: L,
      dinner: D,
      all: allNames.value.slice()
    }
  } catch (e) {
    error.value = String(e?.message || e)
  } finally {
    loading.value = false
  }
})

// ===== Picker actions =====
function addFood() {
  if (!isNonEmpty(newFood.value)) return
  const name = String(newFood.value).trim()
  if (!allNames.value.includes(name)) return
  const existed = items.value.find(it => it.name === name)
  if (existed) {
    existed.grams = existed.grams + 50
  } else {
    items.value.push({ name, grams: 100 })
  }
  newFood.value = ''
}

function removeFood(index) {
  items.value.splice(index, 1)
}

// ===== Nutrient math =====
const excludeMeta = computed(() => new Set([nameCol.value, 'Vegan (Yes/No)', 'Recommended age range']))
const nutrientCols = computed(() => {
  if (!rows.value.length) return []
  return detectNumericColumns(rows.value, excludeMeta.value)
})

// Common keys (best-effort detection among possible variants)
function findFirstExisting(candidates) {
  return candidates.find(c => nutrientCols.value.includes(c)) || null
}
const K_ENERGY = computed(() => findFirstExisting(['Energy (kcal/day)', 'Energy (kcal/100g)', 'Energy (kcal)']))
const K_PROTEIN = computed(() => findFirstExisting(['Protein (Recommended Dietary Intake) (g/day)', 'Protein (g/100g)', 'Protein (g)']))
const K_SUGARS  = computed(() => findFirstExisting(['Sugars (WHO recommended maximum) (g/day)', 'Sugars (g/100g)', 'Sugars (g)']))

// Totals per nutrient across all items (sum(value_per_100g × grams / 100))
const totals = computed(() => {
  const total = {}
  for (const col of nutrientCols.value) total[col] = 0
  for (const it of items.value) {
    const row = getRowByName(it.name)
    if (!row) continue
    const factor = Number(it.grams) / 100
    for (const col of nutrientCols.value) {
      const v = toNum(row[col])
      if (Number.isFinite(v)) total[col] += v * factor
    }
  }
  return total
})

// 统计卡（总是显示：即使还没添加食物，也显示 0）
const statCards = computed(() => {
  const cards = []
  if (K_ENERGY.value) cards.push({ label: 'Energy',  key: K_ENERGY.value,  unit: '', accent: 'energy', icon: 'bolt' })
  if (K_PROTEIN.value) cards.push({ label: 'Protein', key: K_PROTEIN.value, unit: '', accent: 'protein', icon: 'muscle' })
  if (K_SUGARS.value)  cards.push({ label: 'Sugars',  key: K_SUGARS.value,  unit: '', accent: 'sugars', icon: 'candy' })
  return cards
})

function fmt(x) {
  const n = Number(x)
  if (!Number.isFinite(n)) return '0'
  return Math.abs(n - Math.round(n)) < 1e-9 ? String(Math.round(n)) : n.toFixed(2)
}

// ===== NEW: names to display for current meal =====
const visibleNames = computed(() => {
  if (selectedMeal.value === 'all') return namesByMeal.value.all
  return namesByMeal.value[selectedMeal.value] || []
})
</script>

<template>
  <div class="meal">
    <!-- Fancy Header + Picker（延续 CIA 视觉） -->
    <div class="card panel shadow-soft rounded-4 mb-4 header-card">
      <div class="card-body">
        <div class="d-flex align-items-center justify-content-between flex-wrap gap-3">
          <div class="title-wrap">
            <h3 class="title-gradient">Meal Planner</h3>
            <div class="title-underline"></div>
            <p class="text-muted small mt-2 mb-0">
              Build a meal by selecting foods and setting serving sizes (in grams). Totals update automatically.
            </p>
          </div>

          <span class="badge gradient-badge">
            {{ items.length }} item{{ items.length === 1 ? '' : 's' }} selected
          </span>
        </div>

        <div class="row g-4 mt-3">
          <!-- Left: picker -->
          <div class="col-12 col-lg-5">
            <div class="filter-card">
              <!-- NEW: meal tabs -->
              <div class="meal-tabs btn-group w-100 mb-2" role="group" aria-label="Meal tabs">
                <input type="radio" class="btn-check" id="tabAll" value="all" v-model="selectedMeal" />
                <label class="btn btn-outline-secondary btn-sm" for="tabAll">All</label>

                <input type="radio" class="btn-check" id="tabBf" value="breakfast" v-model="selectedMeal" />
                <label class="btn btn-outline-secondary btn-sm" for="tabBf">
                  Breakfast <span class="badge bg-light text-muted ms-1">{{ namesByMeal.breakfast.length }}</span>
                </label>

                <input type="radio" class="btn-check" id="tabLu" value="lunch" v-model="selectedMeal" />
                <label class="btn btn-outline-secondary btn-sm" for="tabLu">
                  Lunch <span class="badge bg-light text-muted ms-1">{{ namesByMeal.lunch.length }}</span>
                </label>

                <input type="radio" class="btn-check" id="tabDi" value="dinner" v-model="selectedMeal" />
                <label class="btn btn-outline-secondary btn-sm" for="tabDi">
                  Dinner <span class="badge bg-light text-muted ms-1">{{ namesByMeal.dinner.length }}</span>
                </label>
              </div>

              <label class="form-label">Pick a food</label>
              <div class="input-group">
                <input
                  class="form-control stylish filter-input"
                  list="foods"
                  v-model.trim="newFood"
                  :placeholder="selectedMeal==='all' ? 'Type or choose from the list…' : 'Choose from this meal…'"
                  :disabled="loading || !!error || !visibleNames.length"
                />
                <button class="btn btn-primary add-btn" type="button" @click="addFood" :disabled="!newFood">Add</button>
              </div>
              <datalist id="foods">
                <!-- NEW: use visibleNames instead of allNames -->
                <option v-for="n in visibleNames" :key="n" :value="n" />
              </datalist>
            </div>
          </div>

          <!-- Right: current meal -->
          <div class="col-12 col-lg-7">
            <div class="filter-card">
              <label class="form-label">Current meal</label>
              <div class="selected-list scroll-area">
                <div
                  v-for="(it, idx) in items"
                  :key="it.name"
                  class="sel-item hover-lift"
                >
                  <div class="sel-name">{{ it.name }}</div>
                  <div class="sel-controls">
                    <label class="small me-2">grams</label>
                    <input
                      type="number"
                      class="form-control form-control-sm stylish w-90"
                      min="0"
                      step="10"
                      v-model.number="it.grams"
                    />
                    <button class="btn btn-outline-danger btn-sm ms-2" @click="removeFood(idx)">Remove</button>
                  </div>
                </div>

                <div v-if="!items.length" class="empty small text-muted">
                  No foods selected yet — add an item from the left to get started.
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>

    <!-- Loading / Error -->
    <div v-if="loading" class="loading">Loading…</div>
    <div v-else-if="error" class="alert alert-danger border-0 shadow-soft rounded-4">{{ error }}</div>

    <!-- Stat cards（总是显示：即使 0） -->
    <div v-else class="row g-3">
      <div v-for="(c, i) in statCards" :key="c.key" class="col-12 col-md-4">
        <div class="card stat rounded-4 h-100 hover-lift" :data-accent="c.accent">
          <div class="card-body d-flex align-items-start gap-3">
            <div class="stat-icon-wrap">
              <!-- inline SVG icons: 与 CIA 一致 -->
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
                {{ fmt(totals[c.key]) }}
                <span class="stat-unit" v-if="c.unit">{{ c.unit }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Totals table（恢复为“之前的表格”） -->
    <div v-if="!loading && !error" class="card panel shadow-soft rounded-4 mt-4">
      <div class="card-body">
        <div class="d-flex align-items-center justify-content-between mb-3">
          <h4 class="h6 fw-bold mb-0">Meal totals</h4>
          <span class="badge bg-light text-muted border">{{ items.length }} items</span>
        </div>

        <div class="table-wrap">
          <table class="table align-middle table-hover mb-0">
            <thead>
              <tr>
                <th>Nutrient (per 100 g column)</th>
                <th class="text-end">Total</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="!nutrientCols.length">
                <td colspan="2" class="text-muted">No numeric nutrient columns detected in the dataset.</td>
              </tr>
              <tr v-for="col in nutrientCols" :key="col">
                <td class="label-cell">{{ col }}</td>
                <td class="text-end"><span class="value">{{ fmt(totals[col]) }}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

  </div>
</template>

<style scoped>
/* 可选：为 tabs 增加一点间距 */
.meal-tabs .btn + .btn { margin-left: .5rem; }

/* ===== Theme tokens (aligned with Child Intake Advisor) ===== */
:root {
  --sb-bg: #ffffff;
  --sb-line: #e9edf3;
  --sb-text-muted: #6b7280;
  --sb-indigo: #6366f1;
  --sb-teal: #14b8a6;
  --sb-rose: #f43f5e;
  --sb-shadow: 0 6px 20px rgba(17, 24, 39, 0.08);
  --sb-shadow-hover: 0 10px 28px rgba(17, 24, 39, 0.14);

  /* Cards theme for stat cards */
  --energy-bg: #eef2ff;   --energy-text: #3730a3; /* indigo */
  --protein-bg: #ecfeff;  --protein-text: #115e59;/* teal */
  --sugars-bg: #fff1f2;   --sugars-text: #9f1239; /* rose */

  /* Header gradient (match CIA) */
  --hdr-from: #eef2ff;
  --hdr-to: #fefce8;
}

.panel { background: var(--sb-bg); border: 1px solid var(--sb-line); }
.shadow-soft { box-shadow: var(--sb-shadow); }
.loading { color: var(--sb-text-muted); }

/* ---------- Fancy header (match CIA) ---------- */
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

/* ---------- Filter cards (match CIA) ---------- */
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
.filter-input {
  background: #ffffffcc;
  border-radius: 12px;
  border: 1px solid rgba(99,102,241,.2);
  transition: border-color .2s ease, box-shadow .2s ease, transform .08s ease;
}
.filter-input:focus {
  border-color: #4f46e5;
  box-shadow: 0 0 0 .2rem rgba(79,70,229,.15);
  transform: translateY(-1px);
}
.form-label { font-weight: 600; color: #475569; }
.add-btn {
  border-top-right-radius: 12px !important;
  border-bottom-right-radius: 12px !important;
}

/* ---------- Selected items list ---------- */
.scroll-area { max-height: 260px; overflow: auto; }
.selected-list {
  border: 1px dashed var(--sb-line);
  border-radius: .75rem;
  padding: .75rem;
  min-height: 56px;
  background: #fff;
}
.sel-item {
  display: flex; align-items: center; justify-content: space-between;
  border: 1px solid var(--sb-line);
  border-radius: .75rem; padding: .5rem .75rem; background: #fff;
  margin-bottom: .5rem;
  transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease;
}
.sel-item:last-child { margin-bottom: 0; }
.sel-item:hover { transform: translateY(-2px); box-shadow: var(--sb-shadow-hover); }
.sel-name { font-weight: 600; margin-right: .75rem; }
.sel-controls { display: flex; align-items: center; }
.w-90 { width: 90px; }
.empty { padding: .25rem .5rem; }

/* ---------- Stat cards (match CIA exactly) ---------- */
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

/* Icons (match CIA) */
.stat-icon-wrap {
  width: 40px; height: 40px; border-radius: 12px;
  display: grid; place-items: center;
}
.stat[data-accent="energy"]  .stat-icon-wrap { background: #e0e7ff; color: #4f46e5; }
.stat[data-accent="protein"] .stat-icon-wrap { background: #ccfbf1; color: #0f766e; }
.stat[data-accent="sugars"]  .stat-icon-wrap { background: #ffe4e6; color: #be123c; }
.stat-icon { width: 22px; height: 22px; display: block; }

/* ---------- Table ---------- */
.table-wrap { border: 1px solid var(--sb-line); border-radius: .75rem; overflow: hidden; }
.table thead th { background: #f8fafc; position: sticky; top: 0; z-index: 1; }
.table tbody tr:hover { background: #fafcff; }
.label-cell { font-weight: 600; }
.value { font-variant-numeric: tabular-nums; }
.badge.border { border: 1px solid var(--sb-line) !important; }
</style>
