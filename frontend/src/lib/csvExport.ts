export type CsvColumn<Row> = {
  header: string
  value: (row: Row) => unknown
}

function formatLocalDate(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function formatCell(value: unknown) {
  if (value === null || value === undefined) return ''

  let text = String(value)

  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`
  }

  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }

  return text
}

export function exportCsv<Row>(
  filenamePrefix: string,
  rows: readonly Row[],
  columns: readonly CsvColumn<Row>[],
) {
  const header = columns.map((column) => formatCell(column.header)).join(',')
  const body = rows.map((row) =>
    columns.map((column) => formatCell(column.value(row))).join(','),
  )
  const csv = [header, ...body].join('\r\n')
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = url
  link.download = `${filenamePrefix}_${formatLocalDate(new Date())}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
