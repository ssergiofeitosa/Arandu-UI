import React, { startTransition, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { LogOut, Menu, ShieldCheck, UserCheck, X } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import { SCHOOL_NAME } from '@/data/mockData'
import { cn } from '@/lib/utils'

interface AppLayoutProps {
  children: React.ReactNode
  hideFooter?: boolean
}

export function AppLayout({ children, hideFooter = false }: AppLayoutProps) {
  const { user, isAuthenticated, role, can, logout } = useApp()
  const location = useLocation()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  const activeLoansCount = user?.loanSummary
    ? user.loanSummary.ativos + user.loanSummary.atrasados
    : 0
  const displayName = user?.name || (role === 'teacher' ? 'Bibliotecário' : 'Estudante')

  const handleLogout = () => {
    setMobileOpen(false)
    startTransition(() => {
      logout()
      navigate('/', { replace: true })
    })
  }

  return (
    <div className="flex min-h-[100dvh] flex-col bg-background text-foreground">
      <a
        href="#conteudo-principal"
        className="absolute left-4 -top-24 z-[500] rounded-field bg-foreground px-4 py-2 text-sm font-semibold text-background focus-visible:top-4 focus-visible:outline-focus"
      >
        Ir para o conteúdo
      </a>

      {/* Header fixo em papel sólido alinhado ao grid de 1440px */}
      <header className="sticky top-0 z-[300] border-b border-border bg-background">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-6 px-5 sm:px-8 lg:px-16">
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            aria-label="Arandu, página inicial"
            className="inline-flex shrink-0 items-center rounded-sm focus-visible:outline-focus"
          >
            <img
              src="/arandu.svg"
              alt="Arandu"
              width={118}
              height={36}
              className="h-[30px] w-auto select-none md:h-[34px]"
            />
          </Link>

          {/* Navegação desktop */}
          <nav aria-label="Navegação principal" className="hidden items-center gap-7 md:flex">
            {!isAuthenticated && (
              <>
                <Link
                  to="/login"
                  className="whitespace-nowrap text-sm font-semibold text-[var(--color-ink-2)] transition-colors duration-150 hover:text-accent focus-visible:outline-focus"
                >
                  Acervo
                </Link>
                {!hideFooter && (
                  <a
                    href="#rodape"
                    className="whitespace-nowrap text-sm font-semibold text-[var(--color-ink-2)] transition-colors duration-150 hover:text-accent focus-visible:outline-focus"
                  >
                    Sobre a escola
                  </a>
                )}
              </>
            )}

            {isAuthenticated && role === 'student' && (
              <>
                <Link
                  to="/catalogo"
                  className={cn(
                    'whitespace-nowrap text-sm font-semibold transition-colors duration-150 hover:text-accent focus-visible:outline-focus',
                    location.pathname === '/catalogo'
                      ? 'text-foreground underline underline-offset-4'
                      : 'text-[var(--color-ink-2)]',
                  )}
                >
                  Catálogo
                </Link>
                <Link
                  to="/meus-emprestimos"
                  className={cn(
                    'inline-flex items-center gap-2 whitespace-nowrap text-sm font-semibold transition-colors duration-150 hover:text-accent focus-visible:outline-focus',
                    location.pathname === '/meus-emprestimos'
                      ? 'text-foreground underline underline-offset-4'
                      : 'text-[var(--color-ink-2)]',
                  )}
                >
                  Meus Empréstimos
                  {activeLoansCount > 0 && (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-soft px-1.5 font-mono text-xs font-semibold tabular-nums text-accent-soft-ink">
                      {activeLoansCount}
                    </span>
                  )}
                </Link>
              </>
            )}

            {isAuthenticated && can('admin:panel') && (
              <>
                <Link
                  to="/catalogo"
                  className={cn(
                    'whitespace-nowrap text-sm font-semibold transition-colors duration-150 hover:text-accent focus-visible:outline-focus',
                    location.pathname === '/catalogo'
                      ? 'text-foreground underline underline-offset-4'
                      : 'text-[var(--color-ink-2)]',
                  )}
                >
                  Catálogo
                </Link>
                <Link
                  to="/meus-emprestimos"
                  className={cn(
                    'inline-flex items-center gap-2 whitespace-nowrap text-sm font-semibold transition-colors duration-150 hover:text-accent focus-visible:outline-focus',
                    location.pathname === '/meus-emprestimos'
                      ? 'text-foreground underline underline-offset-4'
                      : 'text-[var(--color-ink-2)]',
                  )}
                >
                  Meus Empréstimos
                  {activeLoansCount > 0 && (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-soft px-1.5 font-mono text-xs font-semibold tabular-nums text-accent-soft-ink">
                      {activeLoansCount}
                    </span>
                  )}
                </Link>
                <Link
                  to="/admin-acervo"
                  className={cn(
                    'whitespace-nowrap text-sm font-semibold transition-colors duration-150 hover:text-accent focus-visible:outline-focus',
                    location.pathname === '/admin-acervo'
                      ? 'text-foreground underline underline-offset-4'
                      : 'text-[var(--color-ink-2)]',
                  )}
                >
                  Painel do Acervo
                </Link>
              </>
            )}
          </nav>

          {/* Ações à direita (desktop) */}
          <div className="hidden items-center gap-2.5 md:flex">
            {!isAuthenticated ? (
              <Link
                to="/login"
                className="inline-flex min-h-[44px] items-center justify-center whitespace-nowrap rounded-field border border-border bg-surface-secondary px-4 text-sm font-semibold text-foreground transition-colors duration-150 hover:bg-surface-tertiary active:translate-y-px focus-visible:outline-focus"
              >
                Entrar
              </Link>
            ) : role === 'student' ? (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground">
                  <UserCheck className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  {displayName}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-field px-3 text-xs font-semibold text-muted transition-colors hover:bg-surface-tertiary hover:text-foreground active:translate-y-px disabled:cursor-not-allowed disabled:opacity-55 focus-visible:outline-focus"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sair
                </button>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent-soft-ink">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  {displayName}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-field px-3 text-xs font-semibold text-muted transition-colors hover:bg-surface-tertiary hover:text-foreground active:translate-y-px disabled:cursor-not-allowed disabled:opacity-55 focus-visible:outline-focus"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sair
                </button>
              </>
            )}
          </div>

          {/* Botão mobile */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={mobileOpen}
            className="inline-flex h-11 w-11 items-center justify-center rounded-field border border-border bg-surface text-foreground transition-colors hover:bg-surface-secondary active:translate-y-px focus-visible:outline-focus md:hidden"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Drawer mobile */}
        {mobileOpen && (
          <div className="border-t border-border bg-background px-5 py-4 md:hidden">
            <div className="flex flex-col gap-2">
              {!isAuthenticated ? (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-field px-3 py-2.5 text-sm font-semibold hover:bg-surface-secondary"
                  >
                    Acervo
                  </Link>
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="mt-1 inline-flex min-h-[44px] items-center justify-center rounded-field bg-foreground px-4 text-center text-sm font-semibold text-background"
                  >
                    Entrar
                  </Link>
                </>
              ) : role === 'student' ? (
                <>
                  <Link
                    to="/catalogo"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-field px-3 py-2.5 text-sm font-semibold hover:bg-surface-secondary"
                  >
                    Catálogo
                  </Link>
                  <Link
                    to="/meus-emprestimos"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center justify-between rounded-field px-3 py-2.5 text-sm font-semibold hover:bg-surface-secondary"
                  >
                    <span>Meus Empréstimos</span>
                    <span className="rounded-full bg-accent-soft px-2 py-0.5 font-mono text-xs font-semibold text-accent-soft-ink">
                      {activeLoansCount}
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="mt-1 flex min-h-[44px] items-center gap-2 rounded-field border border-border bg-surface px-3 text-sm font-semibold"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    Sair ({displayName})
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/catalogo"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-field px-3 py-2.5 text-sm font-semibold hover:bg-surface-secondary"
                  >
                    Catálogo
                  </Link>
                  <Link
                    to="/meus-emprestimos"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center justify-between rounded-field px-3 py-2.5 text-sm font-semibold hover:bg-surface-secondary"
                  >
                    <span>Meus Empréstimos</span>
                    {activeLoansCount > 0 && (
                      <span className="rounded-full bg-accent-soft px-2 py-0.5 font-mono text-xs font-semibold text-accent-soft-ink">
                        {activeLoansCount}
                      </span>
                    )}
                  </Link>
                  <Link
                    to="/admin-acervo"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-field px-3 py-2.5 text-sm font-semibold hover:bg-surface-secondary"
                  >
                    Painel do Acervo
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex min-h-[44px] items-center gap-2 rounded-field border border-border bg-surface px-3 text-sm font-semibold"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    Sair
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main id="conteudo-principal" className="flex-1">
        {children}
      </main>

      {!hideFooter && (
        <footer id="rodape" className="border-t border-foreground bg-surface-secondary pb-20 pt-10 sm:pb-12">
          <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-6 px-5 sm:flex-row sm:items-end sm:px-8 lg:px-16">
            <div className="flex flex-col gap-2">
              <img
                src="/arandu.svg"
                alt="Arandu"
                width={86}
                height={26}
                className="h-[26px] w-fit select-none"
              />
              <p className="text-sm font-semibold text-foreground">{SCHOOL_NAME}</p>
              <p className="text-sm text-muted">
                Biblioteca digital interna para leitura gratuita de obras em domínio público e
                empréstimo temporário no navegador.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-sm font-normal text-foreground">
              <Link
                to={isAuthenticated ? '/catalogo' : '/login'}
                className="whitespace-nowrap font-normal underline underline-offset-4 transition-colors hover:text-accent focus-visible:outline-focus"
              >
                Catálogo
              </Link>
              {!isAuthenticated ? (
                <Link
                  to="/login"
                  className="whitespace-nowrap font-normal underline underline-offset-4 transition-colors hover:text-accent focus-visible:outline-focus"
                >
                  Entrar
                </Link>
              ) : (
                <>
                  <Link
                    to="/meus-emprestimos"
                    className="whitespace-nowrap font-normal underline underline-offset-4 transition-colors hover:text-accent focus-visible:outline-focus"
                  >
                    Meus Empréstimos
                  </Link>
                  {can('admin:panel') && (
                    <Link
                      to="/admin-acervo"
                      className="whitespace-nowrap font-normal underline underline-offset-4 transition-colors hover:text-accent focus-visible:outline-focus"
                    >
                      Painel do Acervo
                    </Link>
                  )}
                </>
              )}
            </div>
          </div>
        </footer>
      )}
    </div>
  )
}
