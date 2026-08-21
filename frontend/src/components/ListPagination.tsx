type ListPaginationProps = {
  currentPage: number
  totalPages: number
  onChange: (page: number) => void
  label: string
}

function ListPagination({
  currentPage,
  totalPages,
  onChange,
  label,
}: ListPaginationProps) {
  if (totalPages <= 1) return null

  return (
    <nav className="list-pagination" aria-label={label}>
      <button
        type="button"
        onClick={() => onChange(Math.max(1, currentPage - 1))}
        disabled={currentPage === 1}
      >
        上一页
      </button>
      <div className="list-pagination__pages">
        {Array.from({ length: totalPages }, (_, index) => index + 1).map(
          (pageNumber) => (
            <button
              type="button"
              key={pageNumber}
              className={pageNumber === currentPage ? 'is-current' : ''}
              aria-current={pageNumber === currentPage ? 'page' : undefined}
              onClick={() => onChange(pageNumber)}
            >
              {pageNumber}
            </button>
          ),
        )}
      </div>
      <button
        type="button"
        onClick={() => onChange(Math.min(totalPages, currentPage + 1))}
        disabled={currentPage === totalPages}
      >
        下一页
      </button>
    </nav>
  )
}

export default ListPagination
