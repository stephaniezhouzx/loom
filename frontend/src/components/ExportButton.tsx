type ExportButtonProps = {
  onExport: () => void
  disabled?: boolean
  label?: string
}

function ExportButton({
  onExport,
  disabled = false,
  label = '导出',
}: ExportButtonProps) {
  return (
    <button
      type="button"
      className="data-export-button"
      onClick={onExport}
      disabled={disabled}
      title="导出当前筛选结果"
    >
      ↓ {label}
    </button>
  )
}

export default ExportButton
