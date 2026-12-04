import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  RefreshCw,
  RotateCcw,
} from 'lucide-react'
import { BookCover } from '@/components/BookCover'
import { WebReaderModal } from '@/components/WebReaderModal'
import { useApp } from '@/context/AppContext'
import { cn, formatDateBR } from '@/lib/utils'
import { ApiError } from '@/services/api'
import {
  createLoan,
  downloadProtectedBook,
  listMyLoans,
  renewLoan,
  returnLoan,
} from '@/services/emprestimoService'
import type { LoanRecord, LoanStatus, ReaderBookRef } from '@/types/arandu'

export function MyLoansPage() {
  const { user, notify, refreshUser } = useApp()

  const [activeTab, setActiveTab] = useState<LoanStatus>('ativo')
  const [page, setPage] = useState(1)
  const [loans, setLoans] = useState<LoanRecord[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyLoanId, setBusyLoanId] = useState<string | null>(null)
  const [readingBook, setReadingBook] = useState<ReaderBookRef | null>(null)

  const loadLoans = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await listMyLoans({
        status: activeTab,
        page,
        pageSize: 10,
      })
      setLoans(response.results)
      setTotalCount(response.count)
      setTotalPages(Math.max(1, response.total_pages))
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível carregar seus empréstimos.',
      )
    } finally {
      setLoading(false)
    }
  }, [activeTab, page])

  useEffect(() => {
    void refreshUser()
  }, [refreshUser])

  useEffect(() => {
    void loadLoans()
  }, [loadLoans])

  const counts: Record<LoanStatus, number> = {
    ativo:
      activeTab === 'ativo' && !loading
        ? totalCount
        : (user?.loanSummary?.ativos ?? 0),
    atrasado:
      activeTab === 'atrasado' && !loading
        ? totalCount
        : (user?.loanSummary?.atrasados ?? 0),
    devolvido:
      activeTab === 'devolvido' && !loading
        ? totalCount
        : (user?.loanSummary?.devolvidos ?? 0),
  }

  const handleTabChange = (nextTab: LoanStatus) => {
    setActiveTab(nextTab)
    setPage(1)
  }

  const handleReturn = async (loan: LoanRecord) => {
    setBusyLoanId(loan.id)
    try {
      await returnLoan(loan.id)
      notify({
        title: 'Obra devolvida ao acervo',
        description: `"${loan.book.title}" marcada como devolvida.`,
        variant: 'success',
      })
      await Promise.all([loadLoans(), refreshUser()])
    } catch (err) {
      notify({
        title: 'Erro ao registrar devolução',
        description:
          err instanceof ApiError ? err.message : 'Não foi possível concluir a devolução.',
      })
    } finally {
      setBusyLoanId(null)
    }
  }

  const handleRenew = async (loan: LoanRecord) => {
    setBusyLoanId(loan.id)
    try {
      const updated = await renewLoan(loan.id)
      notify({
        title: 'Prazo renovado com sucesso',
        description: `Novo prazo para "${loan.book.title}": ${formatDateBR(updated.dueAt)} (${updated.renewals}/${updated.maxRenewals}).`,
        variant: 'success',
      })
      await Promise.all([loadLoans(), refreshUser()])
    } catch (err) {
      notify({
        title: 'Não foi possível renovar',
        description:
          err instanceof ApiError ? err.message : 'Tente novamente em alguns instantes.',
      })
    } finally {
      setBusyLoanId(null)
    }
  }

  const handleBorrowAgain = async (loan: LoanRecord) => {
    setBusyLoanId(loan.id)
    try {
      if (loan.book.accessMode === 'public_domain') {
        const { filename } = await downloadProtectedBook(loan.bookId)
        notify({
          title: `Download iniciado (${loan.book.format})`,
          description: `Arquivo "${filename}" salvo pelo navegador.`,
          variant: 'success',
        })
        return
      }

      const created = await createLoan(loan.bookId)
      notify({
        title: 'Novo empréstimo confirmado!',
        description: `"${loan.book.title}" liberada até ${formatDateBR(created.dueAt)}.`,
        variant: 'success',
      })
      await refreshUser()
      setActiveTab('ativo')
      setPage(1)
    } catch (err) {
      notify({
        title: 'Não foi possível emprestar novamente',
        description:
          err instanceof ApiError ? err.message : 'Verifique sua estante e tente novamente.',
      })
    } finally {
      setBusyLoanId(null)
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-5 py-8 sm:px-6 sm:py-10 lg:px-10">
      {/* Cabeçalho do aluno */}
      <div className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-surface p-5 sm:flex-row sm:items-center sm:p-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brilliant-azure-700">
            Estante do Estudante
            {user?.enrollmentId && (
              <>
                {' '}•{' '}
                <span className="whitespace-nowrap">Matrícula {user.enrollmentId}</span>
              </>
            )}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Meus Empréstimos
          </h1>
          <p className="mt-1 text-sm text-muted">
            {user?.name || 'Estudante'}
            {user?.classRoom ? ` • ${user.classRoom.nome}` : ''}
          </p>
        </div>

        <Link
          to="/catalogo"
          className="inline-flex items-center gap-2 rounded-field border border-border bg-surface-secondary px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-default"
        >
          Explorar catálogo
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Abas por status */}
      <div
        role="tablist"
        aria-label="Filtrar empréstimos por status"
        className="mt-7 inline-flex flex-wrap gap-1 rounded-lg border border-border bg-surface-secondary p-1"
      >
        {(
          [
            { id: 'ativo', label: 'Ativos', badgeClass: 'bg-light-green/70 text-shadow-grey' },
            { id: 'atrasado', label: 'Atrasados', badgeClass: 'bg-watermelon text-white' },
            { id: 'devolvido', label: 'Devolvidos', badgeClass: 'bg-default text-foreground' },
          ] as const
        ).map((tab) => {
          const isSelected = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => handleTabChange(tab.id)}
              className={cn(
                'inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors',
                isSelected
                  ? 'bg-surface font-semibold text-foreground shadow-sm'
                  : 'text-muted hover:text-foreground',
              )}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums',
                  tab.badgeClass,
                )}
              >
                {counts[tab.id]}
              </span>
            </button>
          )
        })}
      </div>

      {/* Lista de empréstimos */}
      <div className="mt-6 space-y-4">
        {activeTab === 'atrasado' && counts.atrasado > 0 && (
          <div className="flex items-start gap-3 rounded-lg border border-watermelon-300 bg-watermelon-50 p-4 text-sm text-watermelon-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              Você possui obras com o prazo de empréstimo encerrado. Clique em{' '}
              <strong>Devolver agora</strong> para regularizar sua estante e liberar novos empréstimos.
            </p>
          </div>
        )}

        {error ? (
          <div className="flex flex-col items-center gap-3 rounded-lg border border-border bg-surface px-6 py-12 text-center">
            <AlertCircle className="h-7 w-7 text-watermelon-600" />
            <p className="text-sm font-medium text-foreground">{error}</p>
            <button
              type="button"
              onClick={() => void loadLoans()}
              className="inline-flex items-center gap-1.5 rounded-field border border-border bg-surface-secondary px-4 py-2 text-xs font-semibold text-foreground hover:bg-default"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Tentar novamente
            </button>
          </div>
        ) : loading ? (
          <div className="flex items-center justify-center gap-2.5 rounded-lg border border-border bg-surface px-6 py-14 text-sm text-muted">
            <Loader2 className="h-5 w-5 animate-spin text-brilliant-azure-600" />
            Carregando seus empréstimos...
          </div>
        ) : loans.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-surface px-6 py-12 text-center">
            <BookOpen className="mx-auto h-8 w-8 text-muted" />
            <h2 className="mx-auto mt-3 text-lg font-bold text-foreground">
              Nenhum empréstimo nesta aba
            </h2>
            <p className="mt-1 text-sm text-muted">
              Explore o catálogo digital para solicitar novos livros gratuitamente.
            </p>
          </div>
        ) : (
          <>
            {loans.map((loan) => {
              const isBusy = busyLoanId === loan.id
              const daysLeft = loan.daysLeft
              const totalWindowDays = Math.max(
                1,
                daysLeft +
                  Math.max(
                    0,
                    Math.round((Date.now() - new Date(loan.borrowedAt).getTime()) / (1000 * 60 * 60 * 24)),
                  ),
              )
              const progress =
                loan.status === 'ativo'
                  ? Math.max(10, Math.min(100, Math.round((daysLeft / totalWindowDays) * 100)))
                  : 100

              return (
                <article
                  key={loan.id}
                  className="flex flex-col gap-5 rounded-lg border border-border bg-surface p-4 sm:flex-row sm:items-center sm:p-5"
                >
                  <Link to={`/livros/${loan.bookId}`} className="w-24 shrink-0">
                    <BookCover
                      title={loan.book.title}
                      author={loan.book.author}
                      coverUrl={loan.book.coverUrl}
                      format={loan.book.format}
                      tone={loan.book.fallbackTone}
                      size="sm"
                    />
                  </Link>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {loan.status === 'ativo' && (
                        <span className="rounded-full bg-light-green/70 px-2.5 py-0.5 text-[11px] font-bold text-shadow-grey">
                          Ativo •{' '}
                          {daysLeft === 1
                            ? 'Resta 1d'
                            : daysLeft <= 0
                              ? 'Vence hoje'
                              : `Restam ${daysLeft}d`}
                        </span>
                      )}
                      {loan.status === 'atrasado' && (
                        <span className="rounded-full bg-watermelon px-2.5 py-0.5 text-[11px] font-bold text-white">
                          Atrasado ({Math.abs(daysLeft)}d)
                        </span>
                      )}
                      {loan.status === 'devolvido' && (
                        <span className="rounded-full bg-default px-2.5 py-0.5 text-[11px] font-semibold text-foreground">
                          Devolvido
                        </span>
                      )}

                      <span className="rounded-xs border border-border bg-surface-secondary px-2 py-0.5 text-[11px] font-bold text-foreground">
                        {loan.book.format}
                      </span>
                      <span className="text-xs text-muted">
                        {loan.book.categoryName}
                        {loan.renewals > 0 ? ` • ${loan.renewals}/${loan.maxRenewals} renov.` : ''}
                      </span>
                    </div>

                    <Link
                      to={`/livros/${loan.bookId}`}
                      className="mt-2 block text-lg font-bold text-foreground hover:text-brilliant-azure-700"
                    >
                      {loan.book.title}
                    </Link>
                    <p className="text-sm text-muted">{loan.book.author}</p>

                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5" />
                        Retirado em{' '}
                        <strong className="text-foreground">{formatDateBR(loan.borrowedAt)}</strong>
                      </span>
                      <span>
                        {loan.status === 'devolvido' ? 'Devolvido em ' : 'Prazo limite: '}
                        <strong className="text-foreground">
                          {formatDateBR(
                            loan.status === 'devolvido'
                              ? loan.returnedAt || loan.dueAt
                              : loan.dueAt,
                          )}
                        </strong>
                      </span>
                    </div>

                    {loan.status !== 'devolvido' && (
                      <div className="mt-3 max-w-sm">
                        <div
                          role="progressbar"
                          aria-label={`Tempo restante de empréstimo para ${loan.book.title}`}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={progress}
                          className="h-2 w-full overflow-hidden rounded-full bg-default"
                        >
                          <div
                            style={{ width: `${progress}%` }}
                            className={cn(
                              'h-full rounded-full transition-all',
                              loan.status === 'atrasado'
                                ? 'bg-watermelon'
                                : daysLeft <= 2
                                  ? 'bg-warning'
                                  : 'bg-accent',
                            )}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-2 sm:flex-col">
                    {loan.status === 'ativo' && (
                      <>
                        {loan.canRead && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setReadingBook(loan.book)}
                            className="inline-flex items-center justify-center gap-2 rounded-field bg-shadow-grey px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-50"
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                            Ler no navegador
                          </button>
                        )}

                        {loan.canRenew && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleRenew(loan)}
                            className="inline-flex items-center justify-center gap-2 rounded-field border border-border bg-surface-secondary px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-default disabled:opacity-50"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CalendarClock className="h-3.5 w-3.5" />
                            )}
                            Renovar prazo
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleReturn(loan)}
                          className="inline-flex items-center justify-center gap-2 rounded-field border border-border bg-surface-secondary px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-default disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <RotateCcw className="h-3.5 w-3.5" />
                          )}
                          Devolver
                        </button>
                      </>
                    )}

                    {loan.status === 'atrasado' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleReturn(loan)}
                        className="inline-flex items-center justify-center gap-2 rounded-field bg-watermelon px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-watermelon-600 disabled:opacity-50"
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RotateCcw className="h-3.5 w-3.5" />
                        )}
                        Devolver agora
                      </button>
                    )}

                    {loan.status === 'devolvido' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleBorrowAgain(loan)}
                        className="inline-flex items-center justify-center gap-2 rounded-field border border-border bg-surface-secondary px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-default disabled:opacity-50"
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : loan.book.accessMode === 'public_domain' ? (
                          <Download className="h-3.5 w-3.5" />
                        ) : (
                          <BookOpen className="h-3.5 w-3.5" />
                        )}
                        {loan.book.accessMode === 'public_domain'
                          ? `Baixar ${loan.book.format}`
                          : 'Emprestar novamente'}
                      </button>
                    )}
                  </div>
                </article>
              )
            })}

            {totalPages > 1 && (
              <div className="flex items-center justify-between rounded-lg border border-border bg-surface px-4 py-3 text-xs text-muted">
                <span>
                  Página <strong className="text-foreground">{page}</strong> de{' '}
                  <strong className="text-foreground">{totalPages}</strong> • {totalCount}{' '}
                  empréstimo(s)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1 || loading}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-field border border-border bg-surface-secondary px-3 py-1.5 font-semibold text-foreground hover:bg-default disabled:opacity-45"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Anterior
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages || loading}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 rounded-field border border-border bg-surface-secondary px-3 py-1.5 font-semibold text-foreground hover:bg-default disabled:opacity-45"
                  >
                    Próxima
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <WebReaderModal
        open={Boolean(readingBook)}
        onClose={() => setReadingBook(null)}
        book={readingBook}
      />
    </div>
  )
}
