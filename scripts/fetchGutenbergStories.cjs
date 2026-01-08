/* eslint-disable no-console */
const fs = require('fs')
const path = require('path')

const stories = [
  { id: 'peter-rabbit', gutenbergId: 14838 },
  { id: 'benjamin-bunny', gutenbergId: 14407 },
  { id: 'jemima-puddleduck', gutenbergId: 14814 },
  { id: 'tom-kitten', gutenbergId: 14837 },
  { id: 'mrs-tiggy-winkle', gutenbergId: 15137 },
  { id: 'squirrel-nutkin', gutenbergId: 14872 },
  { id: 'mr-jeremy-fisher', gutenbergId: 15077 },
  { id: 'flopsy-bunnies', gutenbergId: 14220 },
]

async function fetchJson(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Failed ${res.status} ${url}`)
  return res.json()
}

async function fetchText(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Failed text ${res.status} ${url}`)
  return res.text()
}

function cleanText(text) {
  text = text.replace(/\r\n/g, '\n')
  const startMatch = text.match(/\*\*\*\s*START OF[^]*?\n/i)
  if (startMatch) {
    text = text.slice(text.indexOf(startMatch[0]) + startMatch[0].length)
  }
  const endMatch = text.match(/\*\*\*\s*END OF/i)
  if (endMatch) {
    text = text.slice(0, text.indexOf(endMatch[0]))
  }
  text = text.trim()
  const paragraphs = text
    .split(/\n\s*\n/g)
    .map((p) => p.replace(/[\t ]+/g, ' ').trim())
    .filter(Boolean)
  const filtered = paragraphs.filter((p) => {
    const lower = p.toLowerCase()
    if (lower.includes('project gutenberg')) return false
    if (lower.includes('gutenberg license')) return false
    if (lower.includes('frederick warne')) return false
    if (lower.includes('printed and bound')) return false
    if (lower.includes('registered office')) return false
    if (lower.startsWith('[illustration')) return false
    if (lower.startsWith('illustration')) return false
    if (lower.startsWith('the project gutenberg')) return false
    if (lower.startsWith('this ebook is for the use')) return false
    if (lower.startsWith('end of the project gutenberg')) return false
    const letters = p.replace(/[^a-z]/gi, '')
    if (letters.length > 0) {
      const upper = letters.replace(/[a-z]/g, '').length
      if (upper / letters.length > 0.85 && letters.length < 40) return false
    }
    return true
  })
  return filtered
}

async function run() {
  const baseDir = path.join(process.cwd(), 'public', 'stories')
  if (!fs.existsSync(baseDir)) fs.mkdirSync(baseDir, { recursive: true })
  for (const story of stories) {
    try {
      const meta = await fetchJson(`https://gutendex.com/books/${story.gutenbergId}/`)
      const formats = meta.formats || {}
      const textUrl =
        formats['text/plain; charset=utf-8'] ||
        formats['text/plain; charset=us-ascii'] ||
        formats['text/plain']
      if (!textUrl) throw new Error('No plain text format')
      const raw = await fetchText(textUrl)
      const paragraphs = cleanText(raw)
      const data = {
        id: story.id,
        gutenbergId: story.gutenbergId,
        title: meta.title,
        author: Array.isArray(meta.authors) && meta.authors[0] ? meta.authors[0].name : 'Unknown',
        source: `https://www.gutenberg.org/ebooks/${story.gutenbergId}`,
        paragraphCount: paragraphs.length,
        paragraphs,
      }
      const filePath = path.join(baseDir, `${story.id}.json`)
      fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8')
      console.log(`Saved ${story.id} (${paragraphs.length} paragraphs)`)
    } catch (err) {
      console.error('Error for', story.id, err.message)
    }
  }
}

run()
