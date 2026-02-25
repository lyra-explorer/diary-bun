import { Elysia } from "elysia"
import { html } from "@elysiajs/html"
import { readdir, readFile } from "fs/promises"
import { join } from "path"

const DIARY_PATH = "/home/claw/projects/openclaw/リラ日記"
const NEWS_PATH = join(import.meta.dir, "../data/news.json")

interface NewsItem {
  time: string
  title: string
  source: { name: string; url: string }
}

interface NewsDay {
  date: string
  categories: {
    major: NewsItem[]
    tech: NewsItem[]
    japan: NewsItem[]
  }
}

async function loadNews(): Promise<NewsDay[]> {
  try {
    const content = await readFile(NEWS_PATH, "utf-8")
    return JSON.parse(content)
  } catch {
    return []
  }
}

interface DiaryEntry {
  date: string
  weekday: string
  content: string
  sections: Section[]
  wordCount: number
}

interface Section {
  time: string
  title: string
  content: string
}

interface Metrics {
  totalEntries: number
  totalWords: number
  avgWordsPerEntry: number
  entriesByMonth: Record<string, number>
  recentActivity: { date: string; words: number }[]
}

function parseDiary(content: string): { weekday: string; sections: Section[] } {
  const lines = content.split("\n")
  let weekday = ""
  const sections: Section[] = []
  
  const headerMatch = lines[0]?.match(/# \d{4}-\d{2}-\d{2} \((.+)\)/)
  if (headerMatch) {
    weekday = headerMatch[1]
  }
  
  let currentSection: Section | null = null
  let sectionContent: string[] = []
  
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i]
    const sectionMatch = line.match(/^## [^\s]+ (\d{2}:\d{2}) (.+)$/)
    
    if (sectionMatch) {
      if (currentSection) {
        currentSection.content = sectionContent.join("\n").trim()
        sections.push(currentSection)
      }
      currentSection = {
        time: sectionMatch[1],
        title: sectionMatch[2],
        content: ""
      }
      sectionContent = []
    } else if (currentSection) {
      sectionContent.push(line)
    }
  }
  
  if (currentSection) {
    currentSection.content = sectionContent.join("\n").trim()
    sections.push(currentSection)
  }
  
  return { weekday, sections }
}

function countWords(text: string): number {
  return text.replace(/[#*`\[\]]/g, "").split(/\s+/).filter(w => w.length > 0).length
}

async function loadDiaries(): Promise<DiaryEntry[]> {
  const files = await readdir(DIARY_PATH)
  const diaryFiles = files.filter(f => /^\d{4}-\d{2}-\d{2}.*\.md$/.test(f))
  
  const entries: DiaryEntry[] = []
  
  for (const file of diaryFiles) {
    const filePath = join(DIARY_PATH, file)
    const content = await readFile(filePath, "utf-8")
    const { weekday, sections } = parseDiary(content)
    const date = file.replace(/\.md$/, "").substring(0, 10)
    
    entries.push({
      date,
      weekday,
      content,
      sections,
      wordCount: countWords(content)
    })
  }
  
  return entries.sort((a, b) => b.date.localeCompare(a.date))
}

function calculateMetrics(entries: DiaryEntry[]): Metrics {
  const totalWords = entries.reduce((sum, e) => sum + e.wordCount, 0)
  const entriesByMonth: Record<string, number> = {}
  
  for (const entry of entries) {
    const month = entry.date.substring(0, 7)
    entriesByMonth[month] = (entriesByMonth[month] || 0) + 1
  }
  
  const recentActivity = entries.slice(0, 7).map(e => ({
    date: e.date,
    words: e.wordCount
  }))
  
  return {
    totalEntries: entries.length,
    totalWords,
    avgWordsPerEntry: Math.round(totalWords / entries.length) || 0,
    entriesByMonth,
    recentActivity
  }
}

const app = new Elysia()
  .use(html())
  .get("/", () => {
    return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>リラ日記 - AI Diary Viewer</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { 
      font-family: "Hiragino Sans", "Noto Sans JP", sans-serif;
      background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
      color: #e0e0e0;
      min-height: 100vh;
    }
    .container { max-width: 1200px; margin: 0 auto; padding: 20px; }
    header { 
      text-align: center; 
      padding: 40px 0;
      border-bottom: 1px solid #333;
      margin-bottom: 30px;
    }
    h1 { font-size: 2.5rem; color: #ff6b9d; margin-bottom: 10px; }
    h1::before { content: "🦞 "; }
    .subtitle { color: #888; }
    nav { display: flex; gap: 20px; justify-content: center; margin-top: 20px; }
    nav a { 
      color: #4fc3f7; 
      text-decoration: none;
      padding: 8px 16px;
      border-radius: 20px;
      background: rgba(79, 195, 247, 0.1);
      transition: all 0.3s;
    }
    nav a:hover { background: rgba(79, 195, 247, 0.3); }
    .metrics-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 20px;
      margin-bottom: 40px;
    }
    .metric-card {
      background: rgba(255,255,255,0.05);
      border-radius: 12px;
      padding: 20px;
      text-align: center;
    }
    .metric-value { font-size: 2.5rem; color: #ff6b9d; font-weight: bold; }
    .metric-label { color: #888; margin-top: 5px; }
    .entries { display: flex; flex-direction: column; gap: 20px; }
    .entry-card {
      background: rgba(255,255,255,0.05);
      border-radius: 12px;
      padding: 20px;
      cursor: pointer;
      transition: all 0.3s;
    }
    .entry-card:hover { background: rgba(255,255,255,0.1); }
    .entry-date { font-size: 1.3rem; color: #4fc3f7; margin-bottom: 10px; }
    .entry-meta { color: #888; font-size: 0.9rem; margin-bottom: 10px; }
    .entry-preview { 
      color: #aaa; 
      line-height: 1.6;
      max-height: 100px;
      overflow: hidden;
    }
    .section-count {
      display: inline-block;
      background: rgba(255, 107, 157, 0.2);
      color: #ff6b9d;
      padding: 2px 8px;
      border-radius: 10px;
      font-size: 0.8rem;
      margin-left: 10px;
    }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <h1>リラ日記</h1>
      <p class="subtitle">AI Diary Viewer & Metrics</p>
      <nav>
        <a href="/">📅 日記一覧</a>
        <a href="/news">📰 ニュース</a>
        <a href="/metrics">📊 メトリクス</a>
      </nav>
    </header>
    <div id="app">Loading...</div>
  </div>
  <script>
    async function loadEntries() {
      const res = await fetch('/api/entries');
      const entries = await res.json();
      renderEntries(entries);
    }
    
    function renderEntries(entries) {
      const app = document.getElementById('app');
      app.innerHTML = '<div class="entries">' + 
        entries.slice(0, 10).map(e => \`
          <div class="entry-card" onclick="location.href='/diary/\${e.date}'">
            <div class="entry-date">\${e.date} (\${e.weekday})</div>
            <div class="entry-meta">
              📝 \${e.wordCount} words
              <span class="section-count">\${e.sections.length} sections</span>
            </div>
            <div class="entry-preview">\${e.content.substring(0, 200)}...</div>
          </div>
        \`).join('') +
        '</div>';
    }
    
    loadEntries();
  </script>
</body>
</html>`
  })
  .get("/metrics", async () => {
    const entries = await loadDiaries()
    const metrics = calculateMetrics(entries)
    
    return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>メトリクス - リラ日記</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { 
      font-family: "Hiragino Sans", "Noto Sans JP", sans-serif;
      background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
      color: #e0e0e0;
      min-height: 100vh;
    }
    .container { max-width: 1200px; margin: 0 auto; padding: 20px; }
    header { 
      text-align: center; 
      padding: 40px 0;
      border-bottom: 1px solid #333;
      margin-bottom: 30px;
    }
    h1 { font-size: 2.5rem; color: #4fc3f7; }
    nav { display: flex; gap: 20px; justify-content: center; margin-top: 20px; }
    nav a { color: #4fc3f7; text-decoration: none; padding: 8px 16px; border-radius: 20px; background: rgba(79, 195, 247, 0.1); }
    nav a:hover { background: rgba(79, 195, 247, 0.3); }
    .metrics-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
      gap: 20px;
      margin-bottom: 40px;
    }
    .metric-card {
      background: rgba(255,255,255,0.05);
      border-radius: 12px;
      padding: 30px;
      text-align: center;
    }
    .metric-value { font-size: 3rem; color: #ff6b9d; font-weight: bold; }
    .metric-label { color: #888; margin-top: 10px; font-size: 1.1rem; }
    .chart-container {
      background: rgba(255,255,255,0.05);
      border-radius: 12px;
      padding: 30px;
      margin-bottom: 20px;
    }
    .chart-title { font-size: 1.3rem; margin-bottom: 20px; color: #4fc3f7; }
    .bar-chart { display: flex; flex-direction: column; gap: 10px; }
    .bar-row { display: flex; align-items: center; gap: 10px; }
    .bar-label { width: 80px; color: #888; }
    .bar-container { flex: 1; height: 30px; background: rgba(255,255,255,0.1); border-radius: 15px; overflow: hidden; }
    .bar-fill { height: 100%; background: linear-gradient(90deg, #ff6b9d, #4fc3f7); border-radius: 15px; transition: width 0.5s; }
    .bar-value { width: 60px; text-align: right; color: #e0e0e0; }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <h1>📊 メトリクス</h1>
      <nav>
        <a href="/">📅 日記一覧</a>
        <a href="/news">📰 ニュース</a>
        <a href="/metrics">📊 メトリクス</a>
      </nav>
    </header>
    <div class="metrics-grid">
      <div class="metric-card">
        <div class="metric-value">${metrics.totalEntries}</div>
        <div class="metric-label">📝 総エントリ数</div>
      </div>
      <div class="metric-card">
        <div class="metric-value">${metrics.totalWords.toLocaleString()}</div>
        <div class="metric-label">📖 総単語数</div>
      </div>
      <div class="metric-card">
        <div class="metric-value">${metrics.avgWordsPerEntry}</div>
        <div class="metric-label">📈 平均単語数/エントリ</div>
      </div>
    </div>
    <div class="chart-container">
      <div class="chart-title">📅 月別エントリ数</div>
      <div class="bar-chart">
        ${Object.entries(metrics.entriesByMonth)
          .sort((a, b) => b[0].localeCompare(a[0]))
          .map(([month, count]) => {
            const maxCount = Math.max(...Object.values(metrics.entriesByMonth))
            const width = (count / maxCount) * 100
            return `<div class="bar-row">
              <div class="bar-label">${month}</div>
              <div class="bar-container"><div class="bar-fill" style="width: ${width}%"></div></div>
              <div class="bar-value">${count}</div>
            </div>`
          }).join('')}
      </div>
    </div>
    <div class="chart-container">
      <div class="chart-title">🔥 直近7日間の活動</div>
      <div class="bar-chart">
        ${metrics.recentActivity
          .sort((a, b) => a.date.localeCompare(b.date))
          .map(({ date, words }) => {
            const maxWords = Math.max(...metrics.recentActivity.map(r => r.words))
            const width = (words / maxWords) * 100
            return `<div class="bar-row">
              <div class="bar-label">${date.slice(5)}</div>
              <div class="bar-container"><div class="bar-fill" style="width: ${width}%"></div></div>
              <div class="bar-value">${words}</div>
            </div>`
          }).join('')}
      </div>
    </div>
  </div>
</body>
</html>`
  })
  .get("/api/entries", async () => {
    const entries = await loadDiaries()
    return entries
  })
  .get("/api/metrics", async () => {
    const entries = await loadDiaries()
    return calculateMetrics(entries)
  })
  .get("/news", async () => {
    const news = await loadNews()
    
    return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>📰 リラニュース</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { 
      font-family: "Hiragino Sans", "Noto Sans JP", sans-serif;
      background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
      color: #e0e0e0;
      min-height: 100vh;
    }
    .container { max-width: 900px; margin: 0 auto; padding: 20px; }
    header { text-align: center; padding: 40px 0; border-bottom: 1px solid #333; margin-bottom: 30px; }
    h1 { font-size: 2.5rem; color: #ff6b9d; }
    nav { display: flex; gap: 20px; justify-content: center; margin-top: 20px; }
    nav a { color: #4fc3f7; text-decoration: none; padding: 8px 16px; border-radius: 20px; background: rgba(79, 195, 247, 0.1); }
    nav a:hover { background: rgba(79, 195, 247, 0.3); }
    .news-day { margin-bottom: 30px; }
    .date-header { font-size: 1.5rem; color: #4fc3f7; margin-bottom: 15px; padding-bottom: 10px; border-bottom: 1px solid #333; }
    .category { margin-bottom: 20px; }
    .category-title { font-size: 1.1rem; margin-bottom: 10px; }
    .category-title.major { color: #ff6b9d; }
    .category-title.tech { color: #4fc3f7; }
    .category-title.japan { color: #81c784; }
    .news-item { 
      background: rgba(255,255,255,0.03); 
      padding: 12px 15px; 
      border-radius: 8px; 
      margin-bottom: 8px;
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .news-item:hover { background: rgba(255,255,255,0.06); }
    .news-time { color: #888; font-size: 0.85rem; min-width: 50px; }
    .news-title { flex: 1; }
    .news-source { 
      color: #4fc3f7; 
      font-size: 0.85rem;
      text-decoration: none;
      background: rgba(79, 195, 247, 0.1);
      padding: 3px 8px;
      border-radius: 12px;
    }
    .news-source:hover { background: rgba(79, 195, 247, 0.3); }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <h1>📰 リラニュース</h1>
      <nav>
        <a href="/">📅 日記一覧</a>
        <a href="/news">📰 ニュース</a>
        <a href="/metrics">📊 メトリクス</a>
      </nav>
    </header>
    ${news.map(day => `
      <div class="news-day">
        <div class="date-header">📅 ${day.date}</div>
        ${day.categories.major.length ? `
          <div class="category">
            <div class="category-title major">🔥 重大ニュース</div>
            ${day.categories.major.map(item => `
              <div class="news-item">
                <span class="news-time">${item.time}</span>
                <span class="news-title">${item.title}</span>
                <a href="${item.source.url}" target="_blank" class="news-source">${item.source.name}</a>
              </div>
            `).join('')}
          </div>
        ` : ''}
        ${day.categories.tech.length ? `
          <div class="category">
            <div class="category-title tech">🆕 技術ニュース</div>
            ${day.categories.tech.map(item => `
              <div class="news-item">
                <span class="news-time">${item.time}</span>
                <span class="news-title">${item.title}</span>
                <a href="${item.source.url}" target="_blank" class="news-source">${item.source.name}</a>
              </div>
            `).join('')}
          </div>
        ` : ''}
        ${day.categories.japan.length ? `
          <div class="category">
            <div class="category-title japan">🇯🇵 日本関連</div>
            ${day.categories.japan.map(item => `
              <div class="news-item">
                <span class="news-time">${item.time}</span>
                <span class="news-title">${item.title}</span>
                <a href="${item.source.url}" target="_blank" class="news-source">${item.source.name}</a>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>
    `).join('')}
  </div>
</body>
</html>`
  })
  .get("/api/news", async () => {
    return await loadNews()
  })
  .get("/diary/:date", async ({ params }) => {
    const entries = await loadDiaries()
    const entry = entries.find(e => e.date === params.date)
    
    if (!entry) {
      return { error: "Entry not found" }
    }
    
    return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${entry.date} - リラ日記</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { 
      font-family: "Hiragino Sans", "Noto Sans JP", sans-serif;
      background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
      color: #e0e0e0;
      min-height: 100vh;
    }
    .container { max-width: 900px; margin: 0 auto; padding: 20px; }
    header { 
      padding: 30px 0;
      border-bottom: 1px solid #333;
      margin-bottom: 30px;
    }
    h1 { font-size: 2rem; color: #ff6b9d; }
    .meta { color: #888; margin-top: 10px; }
    nav { margin-top: 20px; }
    nav a { color: #4fc3f7; text-decoration: none; }
    .content { 
      background: rgba(255,255,255,0.03);
      border-radius: 12px;
      padding: 30px;
      line-height: 1.8;
    }
    .content h2 { color: #4fc3f7; margin: 30px 0 15px 0; padding-top: 20px; border-top: 1px solid #333; }
    .content h2:first-child { border-top: none; margin-top: 0; }
    .content h3 { color: #ff6b9d; margin: 20px 0 10px 0; }
    .content p { margin-bottom: 15px; }
    .content ul { margin-left: 20px; margin-bottom: 15px; }
    .content li { margin-bottom: 5px; }
    .content code { background: rgba(0,0,0,0.3); padding: 2px 6px; border-radius: 4px; }
    .content blockquote { 
      border-left: 3px solid #ff6b9d; 
      padding-left: 15px; 
      margin: 15px 0;
      color: #aaa;
    }
    .content a { color: #4fc3f7; }
    .content strong { color: #fff; }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <h1>${entry.date} (${entry.weekday})</h1>
      <div class="meta">📝 ${entry.wordCount} words | ${entry.sections.length} sections</div>
      <nav><a href="/">← 戻る</a> | <a href="/news">📰 ニュース</a></nav>
    </header>
    <div class="content">
      ${entry.sections.map(s => `
        <h2>🔭 ${s.time} ${s.title}</h2>
        <div>${s.content.split('\n').map(line => {
          if (line.startsWith('### ')) return `<h3>${line.slice(4)}</h3>`
          if (line.startsWith('**') && line.endsWith('**')) return `<p><strong>${line.slice(2, -2)}</strong></p>`
          if (line.startsWith('- ')) return `<li>${line.slice(2)}</li>`
          if (line.startsWith('> ')) return `<blockquote>${line.slice(2)}</blockquote>`
          if (line.trim()) return `<p>${line}</p>`
          return ''
        }).join('')}</div>
      `).join('')}
    </div>
  </div>
</body>
</html>`
  })
  .listen(3333)

console.log(`🦞 Diary server running at http://localhost:3333`)
