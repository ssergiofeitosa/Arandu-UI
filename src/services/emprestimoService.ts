import { API_BASE_URL, apiFetchBinary, apiRequest } from '@/services/api'
import type {
  BookAccessMode,
  BookFormat,
  FallbackTone,
  LoanRecord,
  LoanStatus,
  PaginatedResponse,
} from '@/types/arandu'

interface BackendCategoriaResumo {
  id: string
  nome: string
  slug: string
}

interface BackendAutorResumo {
  id: string
  nome: string
}

interface BackendEmprestimoLivroDetalhes {
  id: string
  titulo: string
  autores: BackendAutorResumo[]
  categoria: BackendCategoriaResumo
  editora: { id: string; nome: string } | null
  capa: string | null
  formato: BookFormat
  formato_display: string
  dominio_publico: boolean
  quantidade_disponivel: number
  quantidade_total: number
}

interface BackendEmprestimoUsuarioDetalhes {
  id: string
  nome: string
  email: string
  matricula: string
  turma_nome: string | null
}

type BackendLoanStatus = 'ATIVO' | 'ATRASADO' | 'DEVOLVIDO'

interface BackendEmprestimo {
  id: string
  livro: string
  livro_detalhes: BackendEmprestimoLivroDetalhes
  usuario: string
  usuario_detalhes: BackendEmprestimoUsuarioDetalhes
  data_emprestimo: string
  data_prevista_devolucao: string
  data_devolucao: string | null
  status: BackendLoanStatus
  status_display: string
  renovacoes: number
  max_renovacoes: number
  pode_renovar: boolean
  dias_restantes: number
  esta_vencido: boolean
  pode_ler: boolean
  pode_baixar: boolean
  observacoes: string | null
}

const FALLBACK_TONES: FallbackTone[] = ['shadow', 'azure', 'peach', 'green']

function resolveTone(id: string): FallbackTone {
  let hash = 0
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) % 997
  }
  return FALLBACK_TONES[Math.abs(hash) % FALLBACK_TONES.length]
}

function resolveMediaUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined
  if (/^https?:\/\//i.test(url)) return url
  try {
    const origin = new URL(API_BASE_URL).origin
    return `${origin}${url.startsWith('/') ? '' : '/'}${url}`
  } catch {
    return url
  }
}

function mapStatusFromBackend(status: BackendLoanStatus): LoanStatus {
  if (status === 'ATRASADO') return 'atrasado'
  if (status === 'DEVOLVIDO') return 'devolvido'
  return 'ativo'
}

function mapStatusToBackend(status?: LoanStatus): BackendLoanStatus | undefined {
  if (!status) return undefined
  if (status === 'atrasado') return 'ATRASADO'
  if (status === 'devolvido') return 'DEVOLVIDO'
  return 'ATIVO'
}

function buildQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const sp = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      sp.set(key, String(value))
    }
  }
  const qs = sp.toString()
  return qs ? `?${qs}` : ''
}

export function adaptEmprestimo(raw: BackendEmprestimo): LoanRecord {
  const livroRaw = raw.livro_detalhes
  const authorsText =
    livroRaw.autores && livroRaw.autores.length > 0
      ? livroRaw.autores.map((a) => a.nome).join(', ')
      : 'Autor não informado'
  const accessMode: BookAccessMode = livroRaw.dominio_publico ? 'public_domain' : 'temporary_loan'

  return {
    id: raw.id,
    bookId: raw.livro,
    book: {
      id: livroRaw.id,
      title: livroRaw.titulo,
      author: authorsText,
      categoryName: livroRaw.categoria?.nome || 'Acervo',
      format: livroRaw.formato === 'EPUB' ? 'EPUB' : 'PDF',
      accessMode,
      coverUrl: resolveMediaUrl(livroRaw.capa),
      fallbackTone: resolveTone(livroRaw.id),
      quantityAvailable: livroRaw.quantidade_disponivel,
      quantityTotal: livroRaw.quantidade_total,
    },
    userId: raw.usuario,
    user: {
      id: raw.usuario_detalhes.id,
      name: raw.usuario_detalhes.nome,
      email: raw.usuario_detalhes.email,
      enrollmentId: raw.usuario_detalhes.matricula,
      classRoomName: raw.usuario_detalhes.turma_nome,
    },
    borrowedAt: raw.data_emprestimo,
    dueAt: raw.data_prevista_devolucao,
    returnedAt: raw.data_devolucao,
    status: mapStatusFromBackend(raw.status),
    statusDisplay: raw.status_display,
    renewals: raw.renovacoes ?? 0,
    maxRenewals: raw.max_renovacoes ?? 2,
    canRenew: Boolean(raw.pode_renovar),
    daysLeft: raw.dias_restantes,
    isOverdue: Boolean(raw.esta_vencido),
    canRead: Boolean(raw.pode_ler),
    canDownload: Boolean(raw.pode_baixar),
    notes: raw.observacoes ?? null,
  }
}

export async function listMyLoans(params?: {
  status?: LoanStatus
  page?: number
  pageSize?: number
}): Promise<PaginatedResponse<LoanRecord>> {
  const qs = buildQuery({
    status: mapStatusToBackend(params?.status),
    page: params?.page,
    page_size: params?.pageSize,
  })
  const data = await apiRequest<PaginatedResponse<BackendEmprestimo>>(`/emprestimos/meus/${qs}`)
  return {
    ...data,
    results: data.results.map(adaptEmprestimo),
  }
}

export async function createLoan(bookId: string, observacoes?: string): Promise<LoanRecord> {
  const data = await apiRequest<BackendEmprestimo>('/emprestimos/', {
    method: 'POST',
    body: {
      livro: bookId,
      ...(observacoes?.trim() ? { observacoes: observacoes.trim() } : {}),
    },
  })
  return adaptEmprestimo(data)
}

export async function returnLoan(loanId: string): Promise<LoanRecord> {
  const data = await apiRequest<BackendEmprestimo>(`/emprestimos/${loanId}/devolver/`, {
    method: 'POST',
  })
  return adaptEmprestimo(data)
}

export async function renewLoan(loanId: string): Promise<LoanRecord> {
  const data = await apiRequest<BackendEmprestimo>(`/emprestimos/${loanId}/renovar/`, {
    method: 'POST',
  })
  return adaptEmprestimo(data)
}

export async function listAdminLoans(params?: {
  status?: LoanStatus
  search?: string
  bookId?: string
  classRoomId?: string
  page?: number
  pageSize?: number
}): Promise<PaginatedResponse<LoanRecord>> {
  const qs = buildQuery({
    status: mapStatusToBackend(params?.status),
    search: params?.search,
    livro: params?.bookId,
    turma: params?.classRoomId,
    page: params?.page,
    page_size: params?.pageSize,
  })
  const data = await apiRequest<PaginatedResponse<BackendEmprestimo>>(`/gestao/emprestimos/${qs}`)
  return {
    ...data,
    results: data.results.map(adaptEmprestimo),
  }
}

export interface PdfDownloadProgress {
  loaded: number
  total: number | null
  percent: number | null
}

export async function fetchBookPdfForReader(
  bookId: string,
  signal?: AbortSignal,
  onProgress?: (progress: PdfDownloadProgress) => void,
): Promise<ArrayBuffer> {
  const { response } = await apiFetchBinary(`/livros/${bookId}/ler/`, { signal })

  const contentLengthHeader = response.headers.get('content-length')
  const parsedTotal = contentLengthHeader ? Number.parseInt(contentLengthHeader, 10) : NaN
  const total = Number.isFinite(parsedTotal) && parsedTotal > 0 ? parsedTotal : null

  if (!response.body || typeof response.body.getReader !== 'function') {
    const buffer = await response.arrayBuffer()
    onProgress?.({ loaded: buffer.byteLength, total: buffer.byteLength, percent: 100 })
    return buffer
  }

  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let loaded = 0

  onProgress?.({ loaded: 0, total, percent: total ? 0 : null })

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    if (value && value.byteLength > 0) {
      chunks.push(value)
      loaded += value.byteLength
      const percent = total ? Math.min(100, Math.round((loaded / total) * 100)) : null
      onProgress?.({ loaded, total, percent })
    }
  }

  const combined = new Uint8Array(loaded)
  let offset = 0
  for (const chunk of chunks) {
    combined.set(chunk, offset)
    offset += chunk.byteLength
  }

  onProgress?.({ loaded, total: total ?? loaded, percent: 100 })
  return combined.buffer
}

export async function downloadProtectedBook(
  bookId: string,
  fallbackFilename?: string,
): Promise<{ filename: string }> {
  const { response, contentType, filename } = await apiFetchBinary(`/livros/${bookId}/download/`)
  const blob = await response.blob()
  const ext = contentType.includes('epub') ? '.epub' : '.pdf'
  const resolvedName =
    filename ||
    (fallbackFilename && fallbackFilename !== 'Sem arquivo anexado'
      ? fallbackFilename
      : `obra-arandu${ext}`)

  const blobUrl = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = blobUrl
  anchor.download = resolvedName
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  window.setTimeout(() => {
    document.body.removeChild(anchor)
    URL.revokeObjectURL(blobUrl)
  }, 150)

  return { filename: resolvedName }
}
