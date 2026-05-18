/**
 * parseQuestionCSV — parses a standard CSV file where each row is:
 *
 *   Question, Option1, Option2, ..., OptionN, CorrectOption
 *
 * Rules:
 *  - Standard RFC 4180 CSV: comma-delimited, fields may be quoted with "
 *  - First column  = question text
 *  - Last column   = correct answer (must match one of the options, case-insensitive)
 *  - Middle columns = options (minimum 2 required)
 *  - First row is treated as a header if it looks like one (starts with "question" case-insensitive) — skipped
 *  - Blank rows are skipped
 *  - Returns { rows: [{question, options[], correctOpt}], errors: [{line, msg}] }
 */

/** Parse a single CSV line respecting quoted fields */
function parseCSVLine(line) {
  const fields = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        // Escaped quote inside quoted field
        current += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  fields.push(current.trim())
  return fields
}

export function parseQuestionCSV(csvText) {
  const rows   = []
  const errors = []

  const lines = csvText.split(/\r?\n/)
  let firstDataLine = true

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim()
    if (!raw) continue

    const fields = parseCSVLine(raw)

    // Skip header row (first non-empty row that starts with "question" or "q")
    if (firstDataLine) {
      firstDataLine = false
      const first = fields[0].toLowerCase()
      if (first === 'question' || first === 'q' || first === 'questions') continue
    }

    if (fields.length < 4) {
      errors.push({ line: i + 1, msg: `Only ${fields.length} column(s) — need at least 4 (question, opt1, opt2, correct).` })
      continue
    }

    const question    = fields[0]
    const correctText = fields[fields.length - 1]
    const options     = fields.slice(1, -1)

    if (!question) {
      errors.push({ line: i + 1, msg: 'Question text is empty.' })
      continue
    }
    if (options.length < 2) {
      errors.push({ line: i + 1, msg: `Only ${options.length} option(s) found — need at least 2.` })
      continue
    }

    const correctOpt = options.findIndex(
      o => o.toLowerCase() === correctText.toLowerCase()
    )
    if (correctOpt === -1) {
      errors.push({ line: i + 1, msg: `Correct answer "${correctText}" doesn't match any option: [${options.join(', ')}].` })
      continue
    }

    rows.push({ question, options, correctOpt })
  }

  return { rows, errors }
}

export const CSV_EXAMPLE =
`Question,Option1,Option2,Option3,Option4,CorrectOption
Who is the father of the nation?,Nehru,Gandhi,Ambedkar,Tilak,Gandhi
What is the speed of light?,300 km/s,3000 km/s,300000 km/s,30000 km/s,300000 km/s
Which planet is closest to the Sun?,Earth,Mars,Mercury,Venus,Mercury
How many sides does a hexagon have?,5,6,7,8,6
"Which language is used for web styling?",HTML,CSS,JavaScript,Python,CSS`
