import React, { useEffect, useRef, useState } from 'react'
import { AlertTriangle, BookOpen, Check, ExternalLink, FileUp, ImagePlus, Loader2, Plus, Search, UploadCloud, X } from 'lucide-react'
import { BookCover } from '@/components/BookCover'
import { DialogModal } from '@/components/ui/DialogModal'
import { cn, formatFileSize } from '@/lib/utils'
import { ApiError } from '@/services/api'
import {
  lookupBookByIsbn,
  searchPublicDomainBooks,
  type IsbnBookMetadata,
  type PublicDomainBookResult,
  type SaveAdminBookInput,
} from '@/services/acervoService'
import type { Book, BookAccessMode, BookFormat, CatalogCategory } from '@/types/arandu'

interface BookFormModalProps {
  open: boolean
  onClose: () => void
  editingBook: Book | null
  categories: CatalogCategory[]
  onCreateCategory: (name: string) => Promise<CatalogCategory>
  onSave: (payload: SaveAdminBookInput, editingId?: string) => Promise<void>
}

const CLASSIC_BRAZILIAN_AUTHORS = [
  'Machado de Assis',
  'José de Alencar',
  'Aluísio Azevedo',
  'Castro Alves',
  'Bernardo Guimarães',
  'Joaquim Manuel de Macedo',
  'Lima Barreto',
] as const

function isValidIsbnFormat(raw: string): boolean {
  const code = raw.replace(/[-\s]/g, '').toUpperCase()
  if (code.length === 10 && /^\d{9}[\dX]$/.test(code)) {
    const sum = code
      .split('')
      .reduce((acc, ch, idx) => acc + (10 - idx) * (ch === 'X' ? 10 : Number(ch)), 0)
    return sum % 11 === 0
  }
  if (code.length === 13 && /^(978|979)\d{10}$/.test(code)) {
    const sum = code
      .split('')
      .reduce((acc, ch, idx) => acc + Number(ch) * (idx % 2 === 0 ? 1 : 3), 0)
    return sum % 10 === 0
  }
  return false
}

export function BookFormModal({
  open,
  onClose,
  editingBook,
  categories,
  onCreateCategory,
  onSave,
}: BookFormModalProps) {
  const [title, setTitle] = useState('')
  const [authorsText, setAuthorsText] = useState('')
  const [publisherName, setPublisherName] = useState('')
  const [isbn, setIsbn] = useState('')
  const [year, setYear] = useState(String(new Date().getFullYear()))
  const [quantityTotal, setQuantityTotal] = useState('3')
  const [synopsis, setSynopsis] = useState('')
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([])
  const [accessMode, setAccessMode] = useState<BookAccessMode>('public_domain')
  const [visible, setVisible] = useState(true)

  const [digitalFile, setDigitalFile] = useState<File | null>(null)
  const [fileName, setFileName] = useState('')
  const [fileSize, setFileSize] = useState('')
  const [format, setFormat] = useState<BookFormat>('PDF')

  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | undefined>(undefined)

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  // Criação inline de categoria
  const [showNewCategory, setShowNewCategory] = useState(false)
  const [newCategoryName, setNewCategoryName] = useState('')
  const [creatingCategory, setCreatingCategory] = useState(false)
  const [categoryError, setCategoryError] = useState('')

  // Busca externa opcional (Internet Archive)
  const [showExternalSearch, setShowExternalSearch] = useState(false)
  const [externalQuery, setExternalQuery] = useState('')
  const [externalLoading, setExternalLoading] = useState(false)
  const [externalError, setExternalError] = useState('')
  const [externalResults, setExternalResults] = useState<PublicDomainBookResult[]>([])
  const [externalSearched, setExternalSearched] = useState(false)
  const [selectedExternalBook, setSelectedExternalBook] = useState<PublicDomainBookResult | null>(null)
  const [externalFileUrl, setExternalFileUrl] = useState<string | null>(null)
  const [externalCoverUrl, setExternalCoverUrl] = useState<string | null>(null)

  // Consulta de metadados por ISBN (Google Books)
  const [isbnLoading, setIsbnLoading] = useState(false)
  const [isbnError, setIsbnError] = useState('')
  const [isbnResult, setIsbnResult] = useState<IsbnBookMetadata | null>(null)

  const blobUrlRef = useRef<string | null>(null)

  const revokeBlobCover = () => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current)
      blobUrlRef.current = null
    }
  }

  useEffect(() => {
    return () => {
      revokeBlobCover()
    }
  }, [])

  useEffect(() => {
    if (!open) return
    revokeBlobCover()
    setDigitalFile(null)
    setCoverFile(null)
    setShowNewCategory(false)
    setNewCategoryName('')
    setCategoryError('')
    setShowExternalSearch(false)
    setExternalQuery('')
    setExternalError('')
    setExternalResults([])
    setExternalSearched(false)
    setSelectedExternalBook(null)
    setExternalFileUrl(null)
    setExternalCoverUrl(null)
    setIsbnLoading(false)
    setIsbnError('')
    setIsbnResult(null)
    setError('')

    if (editingBook) {
      setTitle(editingBook.title)
      setAuthorsText(editingBook.author === 'Autor não informado' ? '' : editingBook.author)
      setPublisherName(editingBook.publisherName || '')
      setIsbn(editingBook.isbn || '')
      setYear(String(editingBook.year))
      setQuantityTotal(String(editingBook.quantityTotal ?? 1))
      setSynopsis(
        editingBook.synopsis === 'Sinopse ainda não informada para esta obra.'
          ? ''
          : editingBook.synopsis,
      )
      const initialIds =
        editingBook.categoryIds && editingBook.categoryIds.length > 0
          ? editingBook.categoryIds
          : editingBook.categoryId
            ? [editingBook.categoryId]
            : []
      setSelectedCategoryIds(initialIds)
      setFormat(editingBook.format)
      setAccessMode(editingBook.accessMode)
      setVisible(editingBook.visible)
      setFileName(editingBook.hasFile ? editingBook.fileName : '')
      setFileSize(editingBook.hasFile ? editingBook.fileSize : '')
      setCoverPreviewUrl(editingBook.coverUrl)
    } else {
      setTitle('')
      setAuthorsText('')
      setPublisherName('')
      setIsbn('')
      setYear(String(new Date().getFullYear()))
      setQuantityTotal('3')
      setSynopsis('')
      setSelectedCategoryIds([])
      setFormat('PDF')
      setAccessMode('public_domain')
      setVisible(true)
      setFileName('')
      setFileSize('')
      setCoverPreviewUrl(undefined)
    }
  }, [editingBook, open])

  useEffect(() => {
    if (!open || categories.length === 0) return
    setSelectedCategoryIds((prev) => (prev.length > 0 ? prev : [categories[0].id]))
  }, [categories, open])

  const toggleCategory = (id: string) => {
    setSelectedCategoryIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
    if (error) setError('')
  }

  const handleFilePick = (file: File) => {
    const lowerName = file.name.toLowerCase()
    const isEpub = lowerName.endsWith('.epub')
    const isPdf = lowerName.endsWith('.pdf')

    if (!isPdf && !isEpub) {
      setError('Selecione um arquivo .pdf ou .epub válido.')
      return
    }
    if (isEpub && accessMode === 'temporary_loan') {
      setError('Obras em aluguel temporário precisam estar em PDF para leitura no navegador.')
      return
    }

    setDigitalFile(file)
    setExternalFileUrl(null)
    setFormat(isEpub ? 'EPUB' : 'PDF')
    setFileName(file.name)
    setFileSize(formatFileSize(file.size))
    setError('')
  }

  const handleCoverPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    revokeBlobCover()
    const nextUrl = URL.createObjectURL(file)
    blobUrlRef.current = nextUrl
    setCoverFile(file)
    setExternalCoverUrl(null)
    setCoverPreviewUrl(nextUrl)
  }

  const handleExternalSearch = async (overrideQuery?: string) => {
    const term = (overrideQuery ?? externalQuery).trim()
    if (overrideQuery !== undefined) {
      setExternalQuery(overrideQuery)
    }
    if (term.length < 2) {
      setExternalError('Informe pelo menos 2 caracteres para buscar por título ou autor.')
      return
    }
    setExternalError('')
    setExternalLoading(true)
    setExternalSearched(true)
    try {
      const { results } = await searchPublicDomainBooks(term)
      setExternalResults(results)
    } catch (err) {
      setExternalResults([])
      setExternalError(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível consultar o Internet Archive agora.',
      )
    } finally {
      setExternalLoading(false)
    }
  }

  const handleSelectExternalBook = (item: PublicDomainBookResult) => {
    revokeBlobCover()
    setTitle(item.title)
    if (item.authorsText) {
      setAuthorsText(item.authorsText)
    }
    if (item.year) {
      setYear(String(item.year))
    }
    if (item.synopsis) {
      setSynopsis(item.synopsis)
    }
    setDigitalFile(null)
    setCoverFile(null)
    setExternalFileUrl(item.fileUrl)
    setExternalCoverUrl(item.coverUrl || null)
    setFormat('PDF')
    setFileName(`${item.identifier}.pdf (Internet Archive)`)
    setFileSize(item.fileSizeText)
    setCoverPreviewUrl(item.coverUrl || undefined)
    setSelectedExternalBook(item)
    setShowExternalSearch(false)
    setError('')
  }

  const handleIsbnLookup = async () => {
    const trimmed = isbn.trim()
    if (!trimmed) {
      setIsbnError('Informe um ISBN-10 ou ISBN-13 para consultar.')
      return
    }
    if (!isValidIsbnFormat(trimmed)) {
      setIsbnError('ISBN inválido. Verifique os dígitos (ISBN-10 ou ISBN-13).')
      return
    }
    setIsbnError('')
    setIsbnLoading(true)
    setIsbnResult(null)
    try {
      const metadata = await lookupBookByIsbn(trimmed)
      setIsbnResult(metadata)
    } catch (err) {
      setIsbnError(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível consultar o Google Books por ISBN agora.',
      )
    } finally {
      setIsbnLoading(false)
    }
  }

  const hasFilledMetadataFields = Boolean(
    title.trim() || authorsText.trim() || publisherName.trim() || synopsis.trim(),
  )

  const handleApplyIsbnMetadata = (overwriteExisting: boolean) => {
    if (!isbnResult) return
    setIsbn(isbnResult.isbn)
    if (isbnResult.title && (overwriteExisting || !title.trim())) {
      setTitle(isbnResult.title)
    }
    if (isbnResult.authorsText && (overwriteExisting || !authorsText.trim())) {
      setAuthorsText(isbnResult.authorsText)
    }
    if (isbnResult.publisherName && (overwriteExisting || !publisherName.trim())) {
      setPublisherName(isbnResult.publisherName)
    }
    if (isbnResult.year) {
      const currentDefaultYear = String(new Date().getFullYear())
      if (overwriteExisting || !year.trim() || year === currentDefaultYear) {
        setYear(String(isbnResult.year))
      }
    }
    if (isbnResult.synopsis && (overwriteExisting || !synopsis.trim())) {
      setSynopsis(isbnResult.synopsis)
    }
    if (isbnResult.coverUrl && (overwriteExisting || (!coverFile && !coverPreviewUrl))) {
      revokeBlobCover()
      setCoverFile(null)
      setExternalCoverUrl(isbnResult.coverUrl)
      setCoverPreviewUrl(isbnResult.coverUrl)
    }
    setIsbnResult(null)
    setError('')
  }

  const handleQuickCreateCategory = async () => {
    const trimmed = newCategoryName.trim()
    if (!trimmed) {
      setCategoryError('Informe o nome da categoria.')
      return
    }
    setCategoryError('')
    setCreatingCategory(true)
    try {
      const created = await onCreateCategory(trimmed)
      setSelectedCategoryIds((prev) => (prev.includes(created.id) ? prev : [...prev, created.id]))
      setNewCategoryName('')
      setShowNewCategory(false)
    } catch (err) {
      setCategoryError(
        err instanceof ApiError ? err.message : 'Não foi possível criar a categoria.',
      )
    } finally {
      setCreatingCategory(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!title.trim() || !authorsText.trim()) {
      setError('Informe ao menos título e autor da obra.')
      return
    }
    if (selectedCategoryIds.length === 0) {
      setError('Selecione ou crie pelo menos uma categoria/gênero para classificar a obra.')
      return
    }
    if (accessMode === 'temporary_loan' && format === 'EPUB') {
      setError('Obras em aluguel temporário devem estar em PDF para leitura no navegador.')
      return
    }

    const parsedYear = Number.parseInt(year, 10)
    const resolvedYear =
      Number.isFinite(parsedYear) && parsedYear >= 1500 && parsedYear <= 2100
        ? parsedYear
        : new Date().getFullYear()

    const parsedQty = Number.parseInt(quantityTotal, 10)
    const resolvedQty = Number.isFinite(parsedQty) && parsedQty >= 1 ? parsedQty : 1

    setError('')
    setSubmitting(true)
    try {
      await onSave(
        {
          title: title.trim(),
          authorsText: authorsText.trim(),
          publisherName: publisherName.trim(),
          categoryId: selectedCategoryIds[0],
          categoryIds: selectedCategoryIds,
          isbn: isbn.trim() || undefined,
          year: resolvedYear,
          synopsis: synopsis.trim() || undefined,
          accessMode,
          visible,
          quantityTotal: resolvedQty,
          digitalFile,
          coverFile,
          externalFileUrl,
          externalCoverUrl,
        },
        editingBook?.id,
      )
      onClose()
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível salvar a obra no servidor.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const titleMissing = Boolean(error && !title.trim())
  const authorMissing = Boolean(error && !authorsText.trim())

  return (
    <DialogModal
      open={open}
      onClose={onClose}
      labelledBy="modal-book-title"
      maxWidthClass="max-w-4xl"
      className="flex max-h-[90vh] flex-col overflow-hidden p-0"
    >
      <div className="flex shrink-0 items-start justify-between gap-4 border-b border-separator px-5 py-4 sm:px-6">
        <div>
          <h2 id="modal-book-title" className="text-xl font-bold text-foreground">
            {editingBook ? 'Editar obra do acervo' : 'Publicar novo livro digital'}
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Domínio público aceita PDF ou EPUB (download direto). Aluguel temporário exige PDF
            (leitura no navegador).
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar modal"
          className="rounded-md p-1.5 text-muted hover:bg-default hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
        {!editingBook && (
          <div className="rounded-md border border-border bg-surface-secondary p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-brilliant-azure-600" />
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    Pesquisar clássico brasileiro no Internet Archive (opcional)
                  </p>
                  <p className="text-[11px] text-muted">
                    Preenche metadados e PDF para revisão antes da publicação.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowExternalSearch((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-field border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-default"
              >
                <Search className="h-3.5 w-3.5" />
                {showExternalSearch ? 'Ocultar busca' : 'Buscar obra'}
              </button>
            </div>

            {selectedExternalBook && (
              <div className="mt-3 rounded-md border border-brilliant-azure-300 bg-brilliant-azure-50/60 p-3 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <p className="font-semibold text-foreground">
                      Obra selecionada: {selectedExternalBook.title} ({selectedExternalBook.identifier})
                    </p>
                    <p className="text-[11px] text-muted">
                      Fonte:{' '}
                      <a
                        href={selectedExternalBook.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-0.5 font-medium text-brilliant-azure-700 underline"
                      >
                        {selectedExternalBook.source}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      {selectedExternalBook.licenseUrl && (
                        <>
                          {' '}
                          • Licença informada:{' '}
                          <a
                            href={selectedExternalBook.licenseUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="font-medium underline"
                          >
                            ver licença
                          </a>
                        </>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedExternalBook(null)
                      setExternalFileUrl(null)
                      setExternalCoverUrl(null)
                      setFileName('')
                      setFileSize('')
                    }}
                    className="text-[11px] font-semibold text-muted underline hover:text-foreground"
                  >
                    Remover anexo externo
                  </button>
                </div>
                <p className="mt-2 flex items-start gap-1.5 text-[11px] font-medium text-shadow-grey-800">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                  <span>{selectedExternalBook.rightsWarning}</span>
                </p>
              </div>
            )}

            {showExternalSearch && (
              <div className="mt-3 space-y-3 border-t border-separator pt-3">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={externalQuery}
                    onChange={(e) => setExternalQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        void handleExternalSearch()
                      }
                    }}
                    placeholder="Ex.: Dom Casmurro ou Machado de Assis"
                    className="h-9 flex-1 rounded-field border border-border bg-background px-3 text-xs text-foreground focus-visible:outline-focus"
                  />
                  <button
                    type="button"
                    disabled={externalLoading}
                    onClick={() => void handleExternalSearch()}
                    className="inline-flex items-center gap-1.5 rounded-field bg-shadow-grey px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-accent hover:text-accent-foreground disabled:opacity-60"
                  >
                    {externalLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Search className="h-3.5 w-3.5" />
                    )}
                    Pesquisar
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-muted">Autores clássicos:</span>
                  {CLASSIC_BRAZILIAN_AUTHORS.map((authorName) => (
                    <button
                      key={authorName}
                      type="button"
                      disabled={externalLoading}
                      onClick={() => void handleExternalSearch(authorName)}
                      className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-medium text-foreground hover:bg-default disabled:opacity-60"
                    >
                      {authorName}
                    </button>
                  ))}
                </div>

                {externalError && (
                  <p className="rounded-md bg-watermelon-50 px-3 py-2 text-xs font-medium text-watermelon-700">
                    {externalError}
                  </p>
                )}

                {!externalLoading && externalSearched && !externalError && externalResults.length === 0 && (
                  <p className="text-xs text-muted">
                    Nenhum PDF em português encontrado para essa busca no Internet Archive.
                  </p>
                )}

                {externalResults.length > 0 && (
                  <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                    {externalResults.map((item) => {
                      const isSelected = selectedExternalBook?.identifier === item.identifier
                      return (
                        <div
                          key={item.identifier}
                          className="flex items-start gap-3 rounded-md border border-border bg-surface p-2.5 text-xs"
                        >
                          {item.coverUrl ? (
                            <img
                              src={item.coverUrl}
                              alt={`Capa de ${item.title}`}
                              className="h-16 w-11 shrink-0 rounded-xs border border-border object-cover"
                            />
                          ) : (
                            <div className="flex h-16 w-11 shrink-0 items-center justify-center rounded-xs border border-border bg-surface-secondary text-[10px] text-muted">
                              PDF
                            </div>
                          )}
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="truncate font-semibold text-foreground">{item.title}</p>
                            <p className="truncate text-[11px] text-muted">
                              {item.authorsText || 'Autor não informado'}
                              {item.year ? ` • ${item.year}` : ''} • {item.format} ({item.fileSizeText})
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                              <span className="rounded-sm bg-surface-secondary px-1.5 py-0.5 font-mono text-muted">
                                ID: {item.identifier}
                              </span>
                              {item.isBrazilianReferenceAuthor && (
                                <span className="rounded-sm bg-light-green/70 px-1.5 py-0.5 font-semibold text-shadow-grey">
                                  Autor clássico BR{item.authorDeathYear ? ` (†${item.authorDeathYear})` : ''}
                                </span>
                              )}
                              <span
                                className={cn(
                                  'rounded-sm px-1.5 py-0.5 font-medium',
                                  item.hasOpenLicenseHint
                                    ? 'bg-brilliant-azure-50 text-brilliant-azure-800'
                                    : 'bg-amber-50 text-amber-800',
                                )}
                              >
                                {item.hasOpenLicenseHint
                                  ? 'Licença aberta na fonte (conferir edição)'
                                  : 'Sem licença explícita — conferir direitos'}
                              </span>
                              <a
                                href={item.sourceUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-0.5 text-brilliant-azure-700 underline"
                              >
                                Ver na fonte
                                <ExternalLink className="h-2.5 w-2.5" />
                              </a>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleSelectExternalBook(item)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-field border border-border bg-surface-secondary px-2.5 py-1.5 text-[11px] font-semibold text-foreground hover:bg-default"
                          >
                            {isSelected && <Check className="h-3 w-3 text-brilliant-azure-600" />}
                            {isSelected ? 'Selecionado' : 'Usar no formulário'}
                          </button>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
        <div className="grid gap-5 md:grid-cols-12">
          <div className="space-y-3.5 md:col-span-8">
            <div>
              <label htmlFor="book-title" className="text-xs font-semibold text-foreground">
                Título da obra *
              </label>
              <input
                id="book-title"
                required
                aria-invalid={titleMissing}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value)
                  if (error) setError('')
                }}
                placeholder="Ex.: Memórias Póstumas de Brás Cubas"
                className={cn(
                  'mt-1 h-10 w-full rounded-field border bg-background px-3.5 text-sm text-foreground focus-visible:outline-focus',
                  titleMissing ? 'border-watermelon-500' : 'border-border',
                )}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="book-author" className="text-xs font-semibold text-foreground">
                  Autor(es) * <span className="font-normal text-muted">(separe por vírgula)</span>
                </label>
                <input
                  id="book-author"
                  required
                  aria-invalid={authorMissing}
                  value={authorsText}
                  onChange={(e) => {
                    setAuthorsText(e.target.value)
                    if (error) setError('')
                  }}
                  placeholder="Ex.: Machado de Assis"
                  className={cn(
                    'mt-1 h-10 w-full rounded-field border bg-background px-3.5 text-sm text-foreground focus-visible:outline-focus',
                    authorMissing ? 'border-watermelon-500' : 'border-border',
                  )}
                />
              </div>
              <div>
                <label htmlFor="book-isbn" className="text-xs font-semibold text-foreground">
                  ISBN (opcional)
                </label>
                <div className="mt-1 flex gap-1.5">
                  <input
                    id="book-isbn"
                    value={isbn}
                    onChange={(e) => {
                      setIsbn(e.target.value)
                      if (isbnError) setIsbnError('')
                    }}
                    placeholder="978-85-359-0277-8"
                    className="h-10 min-w-0 flex-1 rounded-field border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-focus"
                  />
                  <button
                    type="button"
                    disabled={isbnLoading}
                    onClick={() => void handleIsbnLookup()}
                    className="inline-flex h-10 shrink-0 items-center gap-1 rounded-field border border-border bg-surface-secondary px-2.5 text-xs font-semibold text-foreground hover:bg-default disabled:opacity-60"
                  >
                    {isbnLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Search className="h-3.5 w-3.5" />
                    )}
                    Consultar
                  </button>
                </div>
                {isbnError && (
                  <p className="mt-1 text-[11px] font-medium text-watermelon-700">{isbnError}</p>
                )}
              </div>
            </div>

            {isbnResult && (
              <div className="rounded-md border border-border bg-surface-secondary p-3 text-xs">
                <div className="flex items-start gap-3">
                  {isbnResult.coverUrl && (
                    <img
                      src={isbnResult.coverUrl}
                      alt={`Capa de ${isbnResult.title}`}
                      className="h-16 w-11 shrink-0 rounded-xs border border-border object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-foreground">
                        {isbnResult.title || 'Título não informado'}
                      </p>
                      <button
                        type="button"
                        onClick={() => setIsbnResult(null)}
                        aria-label="Descartar resultado do ISBN"
                        className="rounded p-0.5 text-muted hover:bg-default hover:text-foreground"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="text-[11px] text-muted">
                      {isbnResult.authorsText || 'Autor não informado'}
                      {isbnResult.publisherName ? ` • ${isbnResult.publisherName}` : ''}
                      {isbnResult.year ? ` • ${isbnResult.year}` : ''}
                    </p>
                    {isbnResult.synopsis && (
                      <p className="line-clamp-2 text-[11px] text-muted">{isbnResult.synopsis}</p>
                    )}
                    <p className="flex items-start gap-1 pt-0.5 text-[10px] font-medium text-amber-800">
                      <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-amber-600" />
                      <span>{isbnResult.rightsWarning}</span>
                    </p>
                  </div>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center justify-end gap-2 border-t border-separator pt-2">
                  {hasFilledMetadataFields ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleApplyIsbnMetadata(false)}
                        className="rounded-field border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-foreground hover:bg-default"
                      >
                        Preencher apenas vazios
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyIsbnMetadata(true)}
                        className="rounded-field bg-shadow-grey px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-accent hover:text-accent-foreground"
                      >
                        Substituir preenchidos
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleApplyIsbnMetadata(false)}
                      className="rounded-field bg-shadow-grey px-3 py-1 text-[11px] font-semibold text-white hover:bg-accent hover:text-accent-foreground"
                    >
                      Aplicar dados no formulário
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="book-publisher" className="text-xs font-semibold text-foreground">
                  Editora (opcional)
                </label>
                <input
                  id="book-publisher"
                  value={publisherName}
                  onChange={(e) => setPublisherName(e.target.value)}
                  placeholder="Ex.: Companhia das Letras"
                  className="mt-1 h-10 w-full rounded-field border border-border bg-background px-3.5 text-sm text-foreground focus-visible:outline-focus"
                />
              </div>
              <div>
                <label htmlFor="book-year" className="text-xs font-semibold text-foreground">
                  Ano de publicação *
                </label>
                <input
                  id="book-year"
                  type="number"
                  min={1500}
                  max={2100}
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  className="mt-1 h-10 w-full rounded-field border border-border bg-background px-3.5 text-sm tabular-nums text-foreground focus-visible:outline-focus"
                />
              </div>
              <div>
                <label htmlFor="book-qty" className="text-xs font-semibold text-foreground">
                  Licenças / Exemplares *
                </label>
                <input
                  id="book-qty"
                  type="number"
                  min={1}
                  max={999}
                  value={quantityTotal}
                  onChange={(e) => setQuantityTotal(e.target.value)}
                  className="mt-1 h-10 w-full rounded-field border border-border bg-background px-3.5 text-sm tabular-nums text-foreground focus-visible:outline-focus"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <span className="text-xs font-semibold text-foreground">Modalidade de acesso</span>
                <div role="group" aria-label="Modalidade de acesso" className="mt-1.5 grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    aria-pressed={accessMode === 'public_domain'}
                    onClick={() => {
                      setAccessMode('public_domain')
                      if (error) setError('')
                    }}
                    className={cn(
                      'rounded-field border px-2.5 py-2 text-xs font-semibold transition-colors',
                      accessMode === 'public_domain'
                        ? 'border-shadow-grey bg-shadow-grey text-white'
                        : 'border-border bg-surface-secondary text-foreground hover:bg-default',
                    )}
                  >
                    Domínio público
                  </button>
                  <button
                    type="button"
                    aria-pressed={accessMode === 'temporary_loan'}
                    onClick={() => {
                      setAccessMode('temporary_loan')
                      if (error) setError('')
                    }}
                    className={cn(
                      'rounded-field border px-2.5 py-2 text-xs font-semibold transition-colors',
                      accessMode === 'temporary_loan'
                        ? 'border-shadow-grey bg-shadow-grey text-white'
                        : 'border-border bg-surface-secondary text-foreground hover:bg-default',
                    )}
                  >
                    Aluguel temporário
                  </button>
                </div>
              </div>

              <div>
                <span className="text-xs font-semibold text-foreground">Visibilidade</span>
                <div role="group" aria-label="Visibilidade no catálogo" className="mt-1.5 grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    aria-pressed={visible}
                    onClick={() => setVisible(true)}
                    className={cn(
                      'rounded-field border px-2.5 py-2 text-xs font-semibold transition-colors',
                      visible
                        ? 'border-shadow-grey bg-light-green/70 text-shadow-grey'
                        : 'border-border bg-surface-secondary text-muted hover:text-foreground',
                    )}
                  >
                    Visível no catálogo
                  </button>
                  <button
                    type="button"
                    aria-pressed={!visible}
                    onClick={() => setVisible(false)}
                    className={cn(
                      'rounded-field border px-2.5 py-2 text-xs font-semibold transition-colors',
                      !visible
                        ? 'border-shadow-grey bg-default text-foreground'
                        : 'border-border bg-surface-secondary text-muted hover:text-foreground',
                    )}
                  >
                    Rascunho oculto
                  </button>
                </div>
              </div>
            </div>

            {/* Múltiplas categorias/gêneros + criação inline */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">
                  Categorias / Gêneros *
                  <span className="ml-1.5 font-normal text-muted">
                    ({selectedCategoryIds.length}{' '}
                    {selectedCategoryIds.length === 1 ? 'selecionada' : 'selecionadas'})
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowNewCategory((prev) => !prev)
                    setCategoryError('')
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-brilliant-azure-700 hover:underline"
                >
                  <Plus className="h-3 w-3" />
                  {showNewCategory ? 'Cancelar' : 'Nova categoria'}
                </button>
              </div>

              {categories.length === 0 ? (
                <p className="mt-1.5 rounded-field border border-dashed border-border bg-surface-secondary px-3 py-2.5 text-xs text-muted">
                  Nenhuma categoria cadastrada ainda. Clique em &ldquo;Nova categoria&rdquo; para criar.
                </p>
              ) : (
                <div
                  role="group"
                  aria-label="Selecionar uma ou mais categorias ou gêneros"
                  className="mt-1.5 flex max-h-36 flex-wrap gap-1.5 overflow-y-auto rounded-field border border-border bg-background p-2.5"
                >
                  {categories.map((cat) => {
                    const selected = selectedCategoryIds.includes(cat.id)
                    const isPrimary = selectedCategoryIds[0] === cat.id
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleCategory(cat.id)}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-focus',
                          selected
                            ? 'border-shadow-grey bg-shadow-grey font-semibold text-white'
                            : 'border-border bg-surface-secondary text-foreground hover:bg-default',
                        )}
                      >
                        {selected && <Check className="h-3 w-3 shrink-0" />}
                        <span>{cat.name}</span>
                        {isPrimary && selectedCategoryIds.length > 1 && (
                          <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-semibold">
                            principal
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              )}
              <p className="mt-1 text-[11px] text-muted">
                Você pode marcar mais de um gênero. A primeira selecionada fica como categoria principal.
              </p>

              {showNewCategory && (
                <div className="mt-2 flex flex-col gap-2 rounded-field border border-border bg-surface-secondary p-3 sm:flex-row">
                  <input
                    type="text"
                    value={newCategoryName}
                    onChange={(e) => {
                      setNewCategoryName(e.target.value)
                      if (categoryError) setCategoryError('')
                    }}
                    placeholder="Ex.: Literatura Brasileira"
                    aria-label="Nome da nova categoria"
                    className="h-9 flex-1 rounded-field border border-border bg-background px-3 text-xs text-foreground focus-visible:outline-focus"
                  />
                  <button
                    type="button"
                    disabled={creatingCategory}
                    onClick={() => void handleQuickCreateCategory()}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-field bg-shadow-grey px-3.5 text-xs font-semibold text-white hover:bg-accent hover:text-accent-foreground disabled:opacity-60"
                  >
                    {creatingCategory && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Criar
                  </button>
                </div>
              )}
              {categoryError && (
                <p role="alert" className="mt-1 text-xs font-medium text-watermelon-700">
                  {categoryError}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="book-synopsis" className="text-xs font-semibold text-foreground">
                Sinopse
              </label>
              <textarea
                id="book-synopsis"
                rows={3}
                value={synopsis}
                onChange={(e) => setSynopsis(e.target.value)}
                placeholder="Resumo da obra para os estudantes..."
                className="mt-1 w-full rounded-field border border-border bg-background p-3 text-sm text-foreground focus-visible:outline-focus"
              />
            </div>

            {/* Upload real de PDF / EPUB */}
            <div className="rounded-lg border border-dashed border-border bg-surface-secondary p-3.5 text-center">
              <UploadCloud className="mx-auto h-5 w-5 text-brilliant-azure-600" />
              {fileName ? (
                <p className="mt-1.5 text-xs font-semibold text-foreground">
                  {fileName} <span className="text-muted">({format} • {fileSize})</span>
                </p>
              ) : (
                <p className="mt-1.5 text-xs text-muted">
                  {accessMode === 'temporary_loan' ? (
                    <>
                      Envie um arquivo <strong>.pdf</strong> válido (máx. 25 MB) para leitura no
                      navegador.
                    </>
                  ) : (
                    <>
                      Envie um arquivo <strong>.pdf</strong> ou <strong>.epub</strong> válido (máx.
                      25 MB) para download direto.
                    </>
                  )}
                </p>
              )}

              <div className="mt-2.5 flex flex-wrap justify-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-default">
                  <FileUp className="h-3.5 w-3.5" />
                  {fileName ? 'Trocar arquivo' : 'Escolher arquivo'}
                  <input
                    type="file"
                    accept={accessMode === 'temporary_loan' ? '.pdf' : '.pdf,.epub'}
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) handleFilePick(f)
                    }}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Pré-visualização 2:3 */}
          <div className="space-y-3 md:col-span-4">
            <span className="text-xs font-semibold text-foreground">Pré-visualização (2:3)</span>
            <div className="mx-auto max-w-[175px]">
              <BookCover
                title={title.trim() || 'Título da Obra'}
                author={authorsText.trim() || 'Autor(a)'}
                coverUrl={coverPreviewUrl}
                format={format}
                tone={editingBook?.fallbackTone || 'shadow'}
                size="sm"
              />
            </div>

            <label className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-border bg-surface-secondary px-3 py-2 text-xs font-semibold text-foreground hover:bg-default">
              <ImagePlus className="h-3.5 w-3.5" />
              {coverPreviewUrl ? 'Trocar capa' : 'Enviar imagem de capa'}
              <input type="file" accept="image/*" onChange={handleCoverPick} className="sr-only" />
            </label>
          </div>
        </div>

          {error && (
            <p role="alert" className="rounded-md bg-watermelon-50 px-3 py-2 text-xs font-semibold text-watermelon-700">
              {error}
            </p>
          )}
        </div>

        <div className="flex shrink-0 justify-end gap-2 border-t border-separator bg-surface px-5 py-4 sm:px-6">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-field border border-border bg-surface-secondary px-4 py-2 text-sm font-semibold text-foreground hover:bg-default disabled:opacity-60"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-field bg-shadow-grey px-5 py-2 text-sm font-semibold text-white hover:bg-accent hover:text-accent-foreground disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {editingBook ? 'Salvar alterações' : 'Publicar obra'}
          </button>
        </div>
      </form>
    </DialogModal>
  )
}
