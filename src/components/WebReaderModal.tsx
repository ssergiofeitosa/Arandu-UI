import { useEffect, useRef, useState } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import {
  AlertCircle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
  ShieldCheck,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { DialogModal } from '@/components/ui/DialogModal'
import { cn } from '@/lib/utils'
import { ApiError } from '@/services/api'
import { fetchBookPdfForReader } from '@/services/emprestimoService'
import type { ReaderBookRef } from '@/types/arandu'

pdfjsLib.GlobalWorkerOptions.workerSrc = `${pdfWorkerUrl}${pdfWorkerUrl.includes('?') ? '&' : '?'}v=2`

interface WebReaderModalProps {
  open: boolean
  onClose: () => void
  book: ReaderBookRef | null
}

type ReaderTheme = 'light' | 'sepia' | 'dark'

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

export function WebReaderModal({ open, onClose, book }: WebReaderModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const stageRef = useRef<HTMLDivElement | null>(null)

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null)
  const [numPages, setNumPages] = useState(0)
  const [page, setPage] = useState(1)
  const [scale, setScale] = useState(DEFAULT_SCALE)
  const [theme, setTheme] = useState<ReaderTheme>('light')
  const [loadingDoc, setLoadingDoc] = useState(false)
  const [renderingPage, setRenderingPage] = useState(false)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const bookId = book?.id

  // Carrega o PDF autenticado da API (/api/livros/<uuid>/ler/) via ArrayBuffer
  useEffect(() => {
    if (!open || !bookId) {
      setPdfDoc(null)
      setNumPages(0)
      setError('')
      return
    }

    let cancelled = false
    const controller = new AbortController()
    let loadedDoc: pdfjsLib.PDFDocumentProxy | null = null
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null

    setLoadingDoc(true)
    setError('')
    setPage(1)
    setScale(DEFAULT_SCALE)
    setPdfDoc(null)
    setNumPages(0)

    fetchBookPdfForReader(bookId, controller.signal)
      .then(async (buffer) => {
        if (cancelled) return
        loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) })
        const doc = await loadingTask.promise
        if (cancelled) {
          await doc.cleanup()
          await loadingTask.destroy()
          return
        }
        loadedDoc = doc
        setPdfDoc(doc)
        setNumPages(doc.numPages)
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
  }, [bookId, open, reloadKey])

  // Renderiza a página atual no <canvas> com suporte a telas HiDPI
  useEffect(() => {
    if (!open || !pdfDoc || page < 1 || page > numPages) return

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
  }, [numPages, open, page, pdfDoc, scale])

  // Navegação por teclado (setas esquerda/direita)
  useEffect(() => {
    if (!open || numPages <= 1) return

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
        setPage((p) => Math.max(1, p - 1))
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        setPage((p) => Math.min(numPages, p + 1))
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [numPages, open])

  if (!book) return null

  const themeStyle = THEME_STYLES[theme]
  const totalPages = Math.max(1, numPages)

  return (
    <DialogModal
      open={open}
      onClose={onClose}
      labelledBy="web-reader-title"
      maxWidthClass="max-w-[96vw]"
      className={cn('flex h-[92dvh] max-h-[94dvh] flex-col overflow-hidden p-0 transition-colors sm:h-[94dvh]', themeStyle.surface)}
    >
      {/* Cabeçalho do leitor */}
      <div
        className={cn(
          'flex shrink-0 flex-wrap items-center justify-between gap-3 border-b px-5 py-3.5',
          themeStyle.border,
        )}
      >
        <div className="min-w-0 flex-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-brilliant-azure-600">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            {book.accessMode === 'public_domain'
              ? 'Leitura online • Domínio público'
              : 'Leitura protegida no navegador • Aluguel temporário'}
          </div>
          <h2 id="web-reader-title" className="truncate text-base font-bold sm:text-lg">
            {book.title}
          </h2>
          <p className={cn('truncate text-xs', themeStyle.muted)}>{book.author}</p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar leitor no navegador"
          className="rounded-md p-2 text-muted transition-colors hover:bg-black/10 hover:text-current focus-visible:outline-focus"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Barra de controles de zoom e tema */}
      <div
        className={cn(
          'flex shrink-0 flex-wrap items-center justify-between gap-3 border-b px-5 py-2.5 text-xs',
          themeStyle.border,
        )}
      >
        <div className="flex items-center gap-1.5">
          <span className={cn('mr-1 font-medium', themeStyle.muted)}>Zoom:</span>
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
          <div className="flex min-h-[360px] flex-col items-center justify-center gap-3 text-sm">
            <Loader2 className="h-7 w-7 animate-spin text-brilliant-azure-600" />
            <p className={themeStyle.muted}>Carregando documento PDF protegido...</p>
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
                className={cn(
                  'block rounded-xs bg-white select-none',
                  themeStyle.canvas,
                )}
              />
            </div>
          </div>
        )}
      </div>

      {/* Rodapé de paginação */}
      <div
        className={cn(
          'flex shrink-0 items-center justify-between gap-3 border-t px-5 py-3.5',
          themeStyle.border,
        )}
      >
        <button
          type="button"
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          disabled={loadingDoc || Boolean(error) || page <= 1}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-field border px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-45',
            themeStyle.border,
          )}
        >
          <ChevronLeft className="h-4 w-4" />
          Página anterior
        </button>

        <span
          className={cn(
            'inline-flex items-center gap-1.5 text-xs font-medium tabular-nums',
            themeStyle.muted,
          )}
        >
          <BookOpen className="h-3.5 w-3.5" />
          {numPages > 0 ? `${page} / ${totalPages}` : '—'}
        </span>

        <button
          type="button"
          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          disabled={loadingDoc || Boolean(error) || page >= totalPages}
          className="inline-flex items-center gap-1.5 rounded-field bg-shadow-grey px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-45"
        >
          Próxima página
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </DialogModal>
  )
}
