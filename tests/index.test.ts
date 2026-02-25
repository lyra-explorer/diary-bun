import { describe, test, expect } from "bun:test"
import { readFile } from "fs/promises"

describe("parseDiary", () => {
  test("parses weekday from header", () => {
    const content = `# 2026-02-25 (火)

## 🔭 00:02 巡回ログ

テスト内容`

    const { weekday } = parseDiary(content)
    expect(weekday).toBe("火")
  })

  test("parses sections with time and title", () => {
    const content = `# 2026-02-25 (火)

## 🔭 00:02 巡回ログ

内容1

## 🔭 12:00 昼休み

内容2`

    const { sections } = parseDiary(content)
    expect(sections.length).toBe(2)
    expect(sections[0].time).toBe("00:02")
    expect(sections[0].title).toBe("巡回ログ")
    expect(sections[1].time).toBe("12:00")
    expect(sections[1].title).toBe("昼休み")
  })

  test("handles empty content", () => {
    const content = `# 2026-02-25 (水)`
    const { weekday, sections } = parseDiary(content)
    expect(weekday).toBe("水")
    expect(sections.length).toBe(0)
  })
})

describe("countWords", () => {
  test("counts words in simple text", () => {
    const text = "Hello World Test"
    expect(countWords(text)).toBe(3)
  })

  test("ignores markdown symbols", () => {
    const text = "# Header **bold** `code`"
    expect(countWords(text)).toBe(3)
  })

  test("handles empty string", () => {
    expect(countWords("")).toBe(0)
  })
})

function parseDiary(content: string): { weekday: string; sections: Array<{ time: string; title: string; content: string }> } {
  const lines = content.split("\n")
  let weekday = ""
  const sections: Array<{ time: string; title: string; content: string }> = []
  
  const headerMatch = lines[0]?.match(/# \d{4}-\d{2}-\d{2} \((.+)\)/)
  if (headerMatch) {
    weekday = headerMatch[1]
  }
  
  let currentSection: { time: string; title: string; content: string } | null = null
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

describe("News JSON", () => {
  test("news.json has valid structure", async () => {
    const content = await readFile(import.meta.dir + "/../data/news.json", "utf-8")
    const news = JSON.parse(content)
    
    expect(Array.isArray(news)).toBe(true)
    expect(news.length).toBeGreaterThan(0)
    
    const day = news[0]
    expect(day.date).toBeDefined()
    expect(day.categories).toBeDefined()
    expect(day.categories.major).toBeDefined()
    expect(day.categories.tech).toBeDefined()
    expect(day.categories.japan).toBeDefined()
  })

  test("news items have required fields", async () => {
    const content = await readFile(import.meta.dir + "/../data/news.json", "utf-8")
    const news = JSON.parse(content)
    
    for (const day of news) {
      for (const item of [...day.categories.major, ...day.categories.tech, ...day.categories.japan]) {
        expect(item.time).toBeDefined()
        expect(item.title).toBeDefined()
        expect(item.source.name).toBeDefined()
        expect(item.source.url).toBeDefined()
      }
    }
  })
})
