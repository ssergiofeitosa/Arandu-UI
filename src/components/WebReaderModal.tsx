import React, { useCallback, useEffect, useRef, useState } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import {
  AlertCircle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  CornerDownLeft,
  Loader2,
  Maximize2,
  Minimize2,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { DialogModal } from '@/components/ui/DialogModal'
import { useApp } from '@/context/AppContext'
import { cn, formatFileSize } from '@/lib/utils'
import { ApiError } from '@/services/api'
import { fetchBookPdfForReader, type PdfDownloadProgress } from '@/services/emprestimoService'
import type { ReaderBookRef } from '@/types/arandu'

pdfjsLib.GlobalWorkerOptions.workerSrc = `${pdfWorkerUrl}?v=${pdfjsLib.version}`

interface WebReaderModalProps {
  open: boolean
  onClose: () => void
  book: ReaderBookRef | null
}

type ReaderTheme = 'light' | 'sepia' | 'dark'
type ReadingMode = 'paginated' | 'scroll'

const THEME_STYLES: Record<
  ReaderTheme,
  { label: string; surface: string; stage: string; muted: string; border: string; canvas?: string }
> = {
  light: {
    label: 'Claro',
    surface: 'bg-surface text-foreground',
    stage: 'bg-surface-secondary',
    muted: 'text-muted',
    border: 'border-border',
  },
  sepia: {
    label: 'Sépia',
    surface: 'bg-[#f6efe2] text-[#2b241d]',
    stage: 'bg-[#ebe1cf]',
    muted: 'text-[#5b4d3f]',
    border: 'border-[#dfd2bd]',
    canvas: 'sepia-[.35] brightness-[.96] contrast-[.98]',
  },
  dark: {
    label: 'Escuro',
    surface: 'bg-shadow-grey-900 text-shadow-grey-50',
    stage: 'bg-shadow-grey-950',
    muted: 'text-shadow-grey-300',
    border: 'border-shadow-grey-700',
    canvas: 'brightness-90 contrast-105',
  },
}

const MIN_SCALE = 0.75
const MAX_SCALE = 2.0
const DEFAULT_SCALE = 1.15
const READER_MODE_STORAGE_KEY = 'arandu_reader_mode'

function getProgressStorageKey(userKey: string, bookId: string): string {
  return `arandu_reader_progress:${userKey}:${bookId}`
}

function readSavedPage(storageKey: string): number {
  try {
    const raw = window.localStorage.getItem(storageKey)
    if (!raw) return 1
    const parsed = JSON.parse(raw) as { page?: unknown }
    const value = typeof parsed.page === 'number' ? Math.floor(parsed.page) : 1
    return Number.isFinite(value) && value >= 1 ? value : 1
  } catch {
    return 1
  }
}

function writeSavedPage(storageKey: string, page: number, totalPages: number): void {
  try {
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        page,
        totalPages,
        updatedAt: new Date().toISOString(),
      }),
    )
  } catch {
    // ignora restrições de armazenamento local
  }
}

function readSavedMode(): ReadingMode {
  try {
    const saved = window.localStorage.getItem(READER_MODE_STORAGE_KEY)
    return saved === 'scroll' ? 'scroll' : 'paginated'
  } catch {
    return 'paginated'
  }
}

interface PdfScrollPageProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy
  pageNumber: number
  totalPages: number
  bookTitle: string
  scale: number
  canvasClassName?: string
  mutedClassName: string
  borderClassName: string
  stageRef: React.RefObject<HTMLDivElement | null>
  fallbackSize: { width: number; height: number }
}

function PdfScrollPage({
  pdfDoc,
  pageNumber,
  totalPages,
  bookTitle,
  scale,
  canvasClassName,
  mutedClassName,
  borderClassName,
  stageRef,
  fallbackSize,
}: PdfScrollPageProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [shouldRender, setShouldRender] = useState(pageNumber <= 2)
  const [rendered, setRendered] = useState(false)
  const [pageSize, setPageSize] = useState(fallbackSize)

  useEffect(() => {
    setPageSize(fallbackSize)
    setRendered(false)
  }, [fallbackSize.height, fallbackSize.width])

  useEffect(() => {
    const el = wrapperRef.current
    const root = stageRef.current
    if (!el) return

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setShouldRender(true)
          }
        }
      },
      {
        root,
        rootMargin: '700px 0px',
      },
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [stageRef])

  useEffect(() => {
    if (!shouldRender) return

    let cancelled = false
    let renderTask: pdfjsLib.RenderTask | null = null

    pdfDoc
      .getPage(pageNumber)
      .then((pdfPage) => {
        if (cancelled) return
        const canvas = canvasRef.current
        if (!canvas) return

        const viewport = pdfPage.getViewport({ scale })
        const width = Math.floor(viewport.width)
        const height = Math.floor(viewport.height)
        setPageSize({ width, height })

        const outputScale = window.devicePixelRatio || 1
        const context = canvas.getContext('2d')
        if (!context) return

        canvas.width = Math.floor(viewport.width * outputScale)
        canvas.height = Math.floor(viewport.height * outputScale)
        canvas.style.width = `${width}px`
        canvas.style.height = `${height}px`

        const transform =
          outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined

        renderTask = pdfPage.render({
          canvas,
          canvasContext: context,
          transform,
          viewport,
        })
        return renderTask.promise
      })
      .then(() => {
        if (!cancelled) {
          setRendered(true)
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return
        if (
          err &&
          typeof err === 'object' &&
          'name' in err &&
          (err as { name?: string }).name === 'RenderingCancelledException'
        ) {
          return
        }
      })

    return () => {
      cancelled = true
      if (renderTask) {
        renderTask.cancel()
      }
    }
  }, [pageNumber, pdfDoc, scale, shouldRender])

  return (
    <div
      ref={wrapperRef}
      data-pdf-page={pageNumber}
      className="flex flex-col items-center gap-2"
    >
      <div
        className={cn(
          'relative inline-flex items-center justify-center rounded-xs border bg-white shadow-md',
          borderClassName,
        )}
        style={{
          minWidth: `${pageSize.width}px`,
          minHeight: `${pageSize.height}px`,
        }}
      >
        {!rendered && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 text-xs text-muted">
            <Loader2 className="h-4 w-4 animate-spin text-brilliant-azure-600" />
            <span>Página {pageNumber}...</span>
          </div>
        )}
        <canvas
          ref={canvasRef}
          onContextMenu={(e) => e.preventDefault()}
          aria-label={`Página ${pageNumber} de ${totalPages} de ${bookTitle}`}
          className={cn('block rounded-xs bg-white select-none', canvasClassName)}
        />
      </div>
      <span className={cn('text-[11px] font-medium tabular-nums', mutedClassName)}>
        Página {pageNumber} de {totalPages}
      </span>
    </div>
  )
}

export function WebReaderModal({ open, onClose, book }: WebReaderModalProps) {
  const { user } = useApp()
  const panelRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const pendingScrollPageRef = useRef<number | null>(null)

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null)
  const [numPages, setNumPages] = useState(0)
  const [page, setPage] = useState(1)
  const [pageInput, setPageInput] = useState('1')
  const [pageInputError, setPageInputError] = useState('')
  const [scale, setScale] = useState(DEFAULT_SCALE)
  const [theme, setTheme] = useState<ReaderTheme>('light')
  const [readingMode, setReadingMode] = useState<ReadingMode>(readSavedMode)
  const [isExpanded, setIsExpanded] = useState(false)
  const [restoredFromPage, setRestoredFromPage] = useState<number | null>(null)
  const [basePageRatio, setBasePageRatio] = useState<{ width: number; height: number }>({
    width: 612,
    height: 792,
  })

  const [loadingDoc, setLoadingDoc] = useState(false)
  const [loadingStage, setLoadingStage] = useState<'downloading' | 'parsing'>('downloading')
  const [downloadProgress, setDownloadProgress] = useState<PdfDownloadProgress | null>(null)
  const [renderingPage, setRenderingPage] = useState(false)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const bookId = book?.id
  const userStorageKey = String(user?.id || user?.userId || 'guest')
  const progressStorageKey = bookId ? getProgressStorageKey(userStorageKey, bookId) : null

  const scrollToPageInStage = useCallback((targetPage: number, behavior: ScrollBehavior = 'auto') => {
    const stage = stageRef.current
    if (!stage) return false
    const node = stage.querySelector<HTMLElement>(`[data-pdf-page="${targetPage}"]`)
    if (!node) return false
    node.scrollIntoView({ behavior, block: 'start' })
    return true
  }, [])

  // Sincroniza estado de tela cheia nativa do navegador
  useEffect(() => {
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) {
        setIsExpanded(false)
      }
    }
    document.addEventListener('fullscreenchange', onFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange)
  }, [])

  // Sai de tela cheia ao fechar o leitor
  useEffect(() => {
    if (!open) {
      setIsExpanded(false)
      if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
        void document.exitFullscreen().catch(() => {
          // ignora erro se já não estiver em fullscreen
        })
      }
    }
  }, [open])

  const handleToggleFullscreen = async () => {
    const nextExpanded = !isExpanded
    if (!nextExpanded) {
      setIsExpanded(false)
      if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
        try {
          await document.exitFullscreen()
        } catch {
          // ignora erro ao sair de fullscreen
        }
      }
      return
    }

    setIsExpanded(true)
    const panel = panelRef.current
    if (panel && typeof panel.requestFullscreen === 'function' && !document.fullscreenElement) {
      try {
        await panel.requestFullscreen()
      } catch {
        // mantém modo expandido via CSS quando o navegador bloqueia Fullscreen API
      }
    }
  }

  const handleReadingModeChange = (nextMode: ReadingMode) => {
    setReadingMode(nextMode)
    try {
      window.localStorage.setItem(READER_MODE_STORAGE_KEY, nextMode)
    } catch {
      // ignora restrição de storage
    }
    if (nextMode === 'scroll') {
      pendingScrollPageRef.current = page
    }
  }

  // Carrega o PDF autenticado (/api/livros/<uuid>/ler/) com progresso em tempo real
  useEffect(() => {
    if (!open || !bookId) {
      setPdfDoc(null)
      setNumPages(0)
      setError('')
      setDownloadProgress(null)
      setRestoredFromPage(null)
      return
    }

    let cancelled = false
    const controller = new AbortController()
    let loadedDoc: pdfjsLib.PDFDocumentProxy | null = null
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null

    setLoadingDoc(true)
    setLoadingStage('downloading')
    setDownloadProgress({ loaded: 0, total: null, percent: 0 })
    setError('')
    setPage(1)
    setPageInput('1')
    setPageInputError('')
    setScale(DEFAULT_SCALE)
    setPdfDoc(null)
    setNumPages(0)
    setRestoredFromPage(null)

    fetchBookPdfForReader(bookId, controller.signal, (progress) => {
      if (!cancelled) {
        setDownloadProgress(progress)
      }
    })
      .then(async (buffer) => {
        if (cancelled) return
        setLoadingStage('parsing')
        loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) })
        const doc = await loadingTask.promise
        if (cancelled) {
          await doc.cleanup()
          await loadingTask.destroy()
          return
        }

        // Mede proporção da 1ª página para placeholders precisos no modo rolagem
        try {
          const firstPage = await doc.getPage(1)
          const baseVp = firstPage.getViewport({ scale: 1 })
          if (!cancelled && baseVp.width > 0 && baseVp.height > 0) {
            setBasePageRatio({ width: baseVp.width, height: baseVp.height })
          }
        } catch {
          // usa proporção padrão
        }

        if (cancelled) return

        const savedPage = progressStorageKey ? readSavedPage(progressStorageKey) : 1
        const restored = Math.min(Math.max(1, savedPage), Math.max(1, doc.numPages))

        loadedDoc = doc
        setPdfDoc(doc)
        setNumPages(doc.numPages)
        setPage(restored)
        setPageInput(String(restored))
        setRestoredFromPage(restored > 1 ? restored : null)
        if (restored > 1) {
          pendingScrollPageRef.current = restored
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return
        if (err instanceof DOMException && err.name === 'AbortError') return
        setError(
          err instanceof ApiError
            ? err.message
            : 'Não foi possível carregar o PDF protegido desta obra.',
        )
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingDoc(false)
        }
      })

    return () => {
      cancelled = true
      controller.abort()
      if (loadedDoc) {
        void loadedDoc.cleanup().catch(() => {
          // ignora erro ao liberar páginas em cache
        })
      }
      if (loadingTask) {
        void loadingTask.destroy().catch(() => {
          // ignora erro ao abortar tarefa
        })
      }
    }
  }, [bookId, open, progressStorageKey, reloadKey])

  // Persiste a página atual em localStorage sempre que mudar
  useEffect(() => {
    if (!open || !progressStorageKey || loadingDoc || numPages <= 0) return
    writeSavedPage(progressStorageKey, page, numPages)
  }, [loadingDoc, numPages, open, page, progressStorageKey])

  // Mantém o campo de página sincronizado com a página ativa
  useEffect(() => {
    setPageInput(String(page))
  }, [page])

  // Posiciona na página alvo ao entrar no modo rolagem ou restaurar leitura
  useEffect(() => {
    if (!open || readingMode !== 'scroll' || !pdfDoc || numPages <= 0) return
    const target = pendingScrollPageRef.current
    if (!target) return
    const frame = window.requestAnimationFrame(() => {
      if (scrollToPageInStage(target, 'auto')) {
        pendingScrollPageRef.current = null
      }
    })
    return () => window.cancelAnimationFrame(frame)
  }, [numPages, open, pdfDoc, readingMode, scrollToPageInStage])

  // Atualiza a página atual conforme o usuário rola no modo "Rolagem"
  useEffect(() => {
    if (!open || readingMode !== 'scroll' || !pdfDoc || numPages <= 0) return
    const stage = stageRef.current
    if (!stage) return

    let rafId = 0
    const syncCurrentPageFromScroll = () => {
      rafId = 0
      const stageRect = stage.getBoundingClientRect()
      const anchorY = stageRect.top + stageRect.height * 0.28
      const nodes = stage.querySelectorAll<HTMLElement>('[data-pdf-page]')
      let bestPage = 1
      let bestDist = Number.POSITIVE_INFINITY

      nodes.forEach((node) => {
        const rect = node.getBoundingClientRect()
        const center = rect.top + rect.height / 2
        const dist = Math.abs(center - anchorY)
        if (dist < bestDist) {
          bestDist = dist
          const parsed = Number.parseInt(node.dataset.pdfPage || '1', 10)
          if (Number.isFinite(parsed)) {
            bestPage = parsed
          }
        }
      })

      setPage((prev) => (prev === bestPage ? prev : bestPage))
    }

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(syncCurrentPageFromScroll)
      }
    }

    stage.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      stage.removeEventListener('scroll', onScroll)
      if (rafId) window.cancelAnimationFrame(rafId)
    }
  }, [numPages, open, pdfDoc, readingMode])

  // Renderiza a página atual no <canvas> no modo "Passar página"
  useEffect(() => {
    if (!open || readingMode !== 'paginated' || !pdfDoc || page < 1 || page > numPages) return

    let cancelled = false
    let renderTask: pdfjsLib.RenderTask | null = null
    setRenderingPage(true)

    pdfDoc
      .getPage(page)
      .then((pdfPage) => {
        if (cancelled) return
        const canvas = canvasRef.current
        if (!canvas) return

        const viewport = pdfPage.getViewport({ scale })
        const outputScale = window.devicePixelRatio || 1
        const context = canvas.getContext('2d')
        if (!context) return

        canvas.width = Math.floor(viewport.width * outputScale)
        canvas.height = Math.floor(viewport.height * outputScale)
        canvas.style.width = `${Math.floor(viewport.width)}px`
        canvas.style.height = `${Math.floor(viewport.height)}px`

        const transform =
          outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined

        renderTask = pdfPage.render({
          canvas,
          canvasContext: context,
          transform,
          viewport,
        })
        return renderTask.promise
      })
      .then(() => {
        if (!cancelled && stageRef.current) {
          stageRef.current.scrollTop = 0
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return
        if (
          err &&
          typeof err === 'object' &&
          'name' in err &&
          (err as { name?: string }).name === 'RenderingCancelledException'
        ) {
          return
        }
        setError('Não foi possível renderizar esta página do PDF.')
      })
      .finally(() => {
        if (!cancelled) {
          setRenderingPage(false)
        }
      })

    return () => {
      cancelled = true
      if (renderTask) {
        renderTask.cancel()
      }
    }
  }, [numPages, open, page, pdfDoc, readingMode, scale])

  const goToPage = useCallback(
    (targetPage: number, smooth?: boolean) => {
      if (numPages <= 0) return
      const clamped = Math.min(Math.max(1, Math.floor(targetPage)), numPages)
      const useSmooth = smooth ?? Math.abs(clamped - page) <= 3
      setPage(clamped)
      setPageInput(String(clamped))
      setPageInputError('')
      setRestoredFromPage(null)
      if (readingMode === 'scroll') {
        scrollToPageInStage(clamped, useSmooth ? 'smooth' : 'auto')
      }
    },
    [numPages, page, readingMode, scrollToPageInStage],
  )

  const handleGoToPageSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (numPages <= 0) return
    const parsed = Number.parseInt(pageInput.trim(), 10)
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > numPages) {
      setPageInputError(`Informe de 1 a ${numPages}`)
      return
    }
    goToPage(parsed)
  }

  // Navegação por teclado (setas esquerda/direita no modo paginado)
  useEffect(() => {
    if (!open || numPages <= 1 || readingMode !== 'paginated') return

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        goToPage(page - 1)
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        goToPage(page + 1)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [goToPage, numPages, open, page, readingMode])

  if (!book) return null

  const themeStyle = THEME_STYLES[theme]
  const totalPages = Math.max(1, numPages)
  const scaledFallbackSize = {
    width: Math.max(240, Math.floor(basePageRatio.width * scale)),
    height: Math.max(320, Math.floor(basePageRatio.height * scale)),
  }
  const progressPercent =
    loadingStage === 'parsing'
      ? 96
      : downloadProgress?.percent !== null && downloadProgress?.percent !== undefined
        ? Math.min(95, downloadProgress.percent)
        : null

  return (
    <DialogModal
      open={open}
      onClose={onClose}
      labelledBy="web-reader-title"
      fullScreen={isExpanded}
      panelRef={panelRef}
      maxWidthClass="max-w-[96vw]"
      className={cn(
        'flex flex-col overflow-hidden p-0 transition-colors',
        isExpanded ? 'h-[100dvh] max-h-[100dvh]' : 'h-[92dvh] max-h-[94dvh] sm:h-[94dvh]',
        themeStyle.surface,
      )}
    >
      {/* Cabeçalho do leitor */}
      <div
        className={cn(
          'flex shrink-0 flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-5 sm:py-3.5',
          themeStyle.border,
        )}
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-brilliant-azure-600">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              {book.accessMode === 'public_domain'
                ? 'Leitura online • Domínio público'
                : 'Leitura protegida no navegador • Aluguel temporário'}
            </span>
            {restoredFromPage && !loadingDoc && (
              <span className="inline-flex items-center rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent-soft-ink">
                Retomado na pág. {restoredFromPage}
              </span>
            )}
          </div>
          <h2 id="web-reader-title" className="truncate text-base font-bold sm:text-lg">
            {book.title}
          </h2>
          <p className={cn('truncate text-xs', themeStyle.muted)}>{book.author}</p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleToggleFullscreen()}
            aria-pressed={isExpanded}
            aria-label={isExpanded ? 'Sair da tela cheia' : 'Expandir leitor em tela cheia'}
            title={isExpanded ? 'Sair da tela cheia' : 'Tela cheia'}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors hover:bg-black/10 focus-visible:outline-focus',
              themeStyle.border,
            )}
          >
            {isExpanded ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">{isExpanded ? 'Reduzir' : 'Tela cheia'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar leitor no navegador"
            className="rounded-md p-2 text-muted transition-colors hover:bg-black/10 hover:text-current focus-visible:outline-focus"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Barra de controles: modo de leitura, zoom e tema */}
      <div
        className={cn(
          'flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b px-4 py-2 text-xs sm:px-5 sm:py-2.5',
          themeStyle.border,
        )}
      >
        <div className="flex flex-wrap items-center gap-3">
          {/* Modo de leitura: Passar página vs Rolagem */}
          <div
            role="group"
            aria-label="Modo de leitura"
            className={cn('inline-flex items-center rounded-sm border p-0.5', themeStyle.border)}
          >
            <button
              type="button"
              onClick={() => handleReadingModeChange('paginated')}
              aria-pressed={readingMode === 'paginated'}
              className={cn(
                'inline-flex items-center gap-1 rounded-xs px-2.5 py-1 text-xs font-semibold transition-colors',
                readingMode === 'paginated'
                  ? 'bg-accent text-accent-foreground'
                  : themeStyle.muted,
              )}
            >
              <BookOpen className="h-3.5 w-3.5" />
              Passar página
            </button>
            <button
              type="button"
              onClick={() => handleReadingModeChange('scroll')}
              aria-pressed={readingMode === 'scroll'}
              className={cn(
                'inline-flex items-center gap-1 rounded-xs px-2.5 py-1 text-xs font-semibold transition-colors',
                readingMode === 'scroll'
                  ? 'bg-accent text-accent-foreground'
                  : themeStyle.muted,
              )}
            >
              <ScrollText className="h-3.5 w-3.5" />
              Rolagem
            </button>
          </div>

          {/* Controle de zoom */}
          <div className="flex items-center gap-1.5">
            <span className={cn('hidden font-medium sm:inline', themeStyle.muted)}>Zoom:</span>
            <button
              type="button"
              disabled={scale <= MIN_SCALE || loadingDoc || Boolean(error)}
              onClick={() =>
                setScale((s) => Math.max(MIN_SCALE, Math.round((s - 0.15) * 100) / 100))
              }
              aria-label="Diminuir zoom do PDF"
              className={cn(
                'inline-flex h-7 w-7 items-center justify-center rounded-sm border disabled:opacity-45',
                themeStyle.border,
              )}
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[4.5ch] text-center font-semibold tabular-nums">
              {Math.round(scale * 100)}%
            </span>
            <button
              type="button"
              disabled={scale >= MAX_SCALE || loadingDoc || Boolean(error)}
              onClick={() =>
                setScale((s) => Math.min(MAX_SCALE, Math.round((s + 0.15) * 100) / 100))
              }
              aria-label="Aumentar zoom do PDF"
              className={cn(
                'inline-flex h-7 w-7 items-center justify-center rounded-sm border disabled:opacity-45',
                themeStyle.border,
              )}
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Tema de leitura */}
        <div role="group" aria-label="Tema de leitura" className="flex items-center gap-1">
          {(Object.keys(THEME_STYLES) as ReaderTheme[]).map((key) => {
            const active = theme === key
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTheme(key)}
                aria-pressed={active}
                className={cn(
                  'rounded-sm border px-2.5 py-1 text-xs font-semibold transition-colors',
                  active
                    ? 'border-shadow-grey bg-accent text-accent-foreground'
                    : cn(themeStyle.border, themeStyle.muted),
                )}
              >
                {THEME_STYLES[key].label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Palco do PDF em Canvas */}
      <div
        ref={stageRef}
        className={cn(
          'relative min-h-0 flex-1 overflow-auto px-4 py-6 sm:px-8',
          themeStyle.stage,
        )}
      >
        {loadingDoc ? (
          <div className="mx-auto flex min-h-[360px] max-w-md flex-col items-center justify-center gap-4 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-brilliant-azure-600" />
            <div className="w-full space-y-2">
              <p className="text-sm font-semibold">
                {loadingStage === 'parsing'
                  ? 'Preparando páginas do PDF...'
                  : 'Carregando documento PDF protegido...'}
              </p>

              {/* Barra de progresso de carregamento do livro */}
              <div
                role="progressbar"
                aria-label="Progresso de carregamento do livro"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progressPercent ?? undefined}
                className={cn(
                  'h-2.5 w-full overflow-hidden rounded-full border bg-black/10',
                  themeStyle.border,
                )}
              >
                {progressPercent !== null ? (
                  <div
                    className="h-full rounded-full bg-brilliant-azure-600 transition-[width] duration-200 ease-out"
                    style={{ width: `${Math.max(4, progressPercent)}%` }}
                  />
                ) : (
                  <div className="h-full w-2/5 animate-pulse rounded-full bg-brilliant-azure-600" />
                )}
              </div>

              <div className={cn('flex items-center justify-between text-xs tabular-nums', themeStyle.muted)}>
                <span>
                  {downloadProgress && downloadProgress.loaded > 0
                    ? downloadProgress.total
                      ? `${formatFileSize(downloadProgress.loaded)} de ${formatFileSize(downloadProgress.total)}`
                      : `${formatFileSize(downloadProgress.loaded)} baixados`
                    : 'Conectando ao acervo...'}
                </span>
                <span className="font-semibold">
                  {progressPercent !== null ? `${progressPercent}%` : 'Carregando...'}
                </span>
              </div>
            </div>
          </div>
        ) : error ? (
          <div className="mx-auto flex min-h-[320px] max-w-md flex-col items-center justify-center gap-3 text-center">
            <AlertCircle className="h-8 w-8 text-watermelon-600" />
            <p className="text-sm font-semibold">{error}</p>
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className="inline-flex items-center gap-1.5 rounded-field border border-border bg-surface px-4 py-2 text-xs font-semibold text-foreground hover:bg-surface-secondary"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Tentar novamente
            </button>
          </div>
        ) : readingMode === 'scroll' && pdfDoc && numPages > 0 ? (
          <div className="flex flex-col items-center gap-6 pb-8">
            {Array.from({ length: numPages }, (_, idx) => idx + 1).map((pageNum) => (
              <PdfScrollPage
                key={pageNum}
                pdfDoc={pdfDoc}
                pageNumber={pageNum}
                totalPages={totalPages}
                bookTitle={book.title}
                scale={scale}
                canvasClassName={themeStyle.canvas}
                mutedClassName={themeStyle.muted}
                borderClassName={themeStyle.border}
                stageRef={stageRef}
                fallbackSize={scaledFallbackSize}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <div className="relative inline-block shadow-md">
              {renderingPage && (
                <div className="pointer-events-none absolute right-2 top-2 z-10 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-medium text-white">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Renderizando...
                </div>
              )}
              <canvas
                ref={canvasRef}
                onContextMenu={(e) => e.preventDefault()}
                aria-label={`Página ${page} de ${totalPages} de ${book.title}`}
                className={cn('block rounded-xs bg-white select-none', themeStyle.canvas)}
              />
            </div>
          </div>
        )}
      </div>

      {/* Rodapé de navegação + ir para página específica */}
      <div
        className={cn(
          'flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-t px-4 py-3 sm:px-5 sm:py-3.5',
          themeStyle.border,
        )}
      >
        <button
          type="button"
          onClick={() => goToPage(page - 1)}
          disabled={loadingDoc || Boolean(error) || page <= 1}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-field border px-3 py-2 text-xs font-semibold transition-colors disabled:opacity-45 sm:px-3.5',
            themeStyle.border,
          )}
        >
          <ChevronLeft className="h-4 w-4" />
          <span className="hidden sm:inline">Página anterior</span>
          <span className="sm:hidden">Anterior</span>
        </button>

        {/* Ir para página específica */}
        <form
          onSubmit={handleGoToPageSubmit}
          className="flex flex-wrap items-center justify-center gap-1.5 text-xs"
        >
          <label htmlFor="reader-goto-page" className={cn('font-medium', themeStyle.muted)}>
            Página
          </label>
          <input
            id="reader-goto-page"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={pageInput}
            disabled={loadingDoc || Boolean(error) || numPages <= 0}
            onChange={(e) => {
              const digitsOnly = e.target.value.replace(/\D/g, '')
              setPageInput(digitsOnly)
              if (pageInputError) setPageInputError('')
            }}
            aria-label="Ir para página específica"
            className={cn(
              'h-8 w-14 rounded-sm border bg-transparent px-2 text-center text-xs font-semibold tabular-nums focus-visible:outline-focus disabled:opacity-45',
              themeStyle.border,
            )}
          />
          <span className={cn('font-medium tabular-nums', themeStyle.muted)}>
            / {numPages > 0 ? totalPages : '—'}
          </span>
          <button
            type="submit"
            disabled={loadingDoc || Boolean(error) || numPages <= 0}
            aria-label="Ir para a página digitada"
            className={cn(
              'inline-flex h-8 items-center gap-1 rounded-sm border px-2.5 text-xs font-semibold transition-colors hover:bg-black/10 disabled:opacity-45',
              themeStyle.border,
            )}
          >
            <span>Ir</span>
            <CornerDownLeft className="h-3 w-3" />
          </button>
          {pageInputError && (
            <span role="alert" className="text-[11px] font-medium text-watermelon-600">
              {pageInputError}
            </span>
          )}
        </form>

        <button
          type="button"
          onClick={() => goToPage(page + 1)}
          disabled={loadingDoc || Boolean(error) || page >= totalPages}
          className="inline-flex items-center gap-1.5 rounded-field bg-shadow-grey px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-45 sm:px-3.5"
        >
          <span className="hidden sm:inline">Próxima página</span>
          <span className="sm:hidden">Próxima</span>
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </DialogModal>
  )
}
