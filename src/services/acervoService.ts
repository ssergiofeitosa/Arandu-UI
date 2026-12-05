import { formatFileSize } from '@/lib/utils'
import { API_BASE_URL, apiRequest } from '@/services/api'
import type {
  AdminSummary,
  Book,
  BookFormat,
  BookReview,
  BookUserLoan,
  CatalogCategory,
  FallbackTone,
  LoanStatus,
  PaginatedResponse,
} from '@/types/arandu'

interface BackendCategoria {
  id: string
  nome: string
  slug: string
  descricao?: string | null
  total_livros?: number
}

interface BackendAutorResumo {
  id: string
  nome: string
}

interface BackendEditoraResumo {
  id: string
  nome: string
}

interface BackendEmprestimoResumo {
  id: string
  status: 'ATIVO' | 'ATRASADO' | 'DEVOLVIDO'
  status_display: string
  data_emprestimo: string
  data_prevista_devolucao: string
  dias_restantes: number
  renovacoes: number
  pode_ler: boolean
}

interface BackendAvaliacao {
  id: string
  usuario_id: string
  usuario_nome: string
  usuario_turma: string | null
  nota: number
  comentario: string | null
  criado_em: string
  atualizado_em: string
}

interface BackendLivro {
  id: string
  titulo: string
  autores: BackendAutorResumo[]
  categoria: BackendCategoria
  categorias?: BackendCategoria[]
  editora: BackendEditoraResumo | null
  isbn: string | null
  ano_publicacao: number
  sinopse?: string | null
  capa: string | null
  formato: BookFormat
  formato_display: string
  possui_arquivo: boolean
  possui_pdf: boolean
  nome_arquivo: string | null
  tamanho_arquivo: number | null
  quantidade_total: number
  quantidade_disponivel: number
  disponivel: boolean
  dominio_publico: boolean
  ativo: boolean
  nota_media: number | null
  total_avaliacoes: number
  total_acessos: number
  meu_emprestimo: BackendEmprestimoResumo | null
  cadastrado_por_nome?: string | null
  pode_ler?: boolean
  pode_baixar?: boolean
  minha_avaliacao?: BackendAvaliacao | null
  emprestimos_ativos?: number
}

interface BackendAcervoPublicoLivro {
  id: string
  titulo: string
  autores: BackendAutorResumo[]
  categoria: BackendCategoria | null
  categorias?: BackendCategoria[]
  editora: BackendEditoraResumo | null
  isbn: string | null
  ano_publicacao: number
  capa: string | null
  formato: BookFormat
  formato_display: string
  disponivel: boolean
  dominio_publico: boolean
  nota_media: number | null
  total_avaliacoes: number
}

export interface PublicCatalogBook {
  id: string
  title: string
  author: string
  category: string
  categories: string[]
  format: BookFormat
  accessMode: 'public_domain' | 'temporary_loan'
  year: number
  coverUrl?: string
  fallbackTone: FallbackTone
  available: boolean
  ratingAvg: number | null
  reviewsCount: number
}

interface BackendResumo {
  total_obras: number
  obras_ativas: number
  emprestimos_ativos: number
  em_atraso: number
  total_leituras: number
  total_downloads: number
  total_alunos: number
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

function mapLoanStatus(status: BackendEmprestimoResumo['status']): LoanStatus {
  if (status === 'ATRASADO') return 'atrasado'
  if (status === 'DEVOLVIDO') return 'devolvido'
  return 'ativo'
}

export function adaptCategoria(raw: BackendCategoria): CatalogCategory {
  return {
    id: raw.id,
    name: raw.nome,
    slug: raw.slug,
    description: raw.descricao ?? null,
    booksCount: raw.total_livros ?? 0,
  }
}

export function adaptAvaliacao(raw: BackendAvaliacao): BookReview {
  return {
    id: raw.id,
    userId: raw.usuario_id,
    userName: raw.usuario_nome,
    userClassRoom: raw.usuario_turma,
    rating: raw.nota,
    comment: raw.comentario,
    createdAt: raw.criado_em,
    updatedAt: raw.atualizado_em,
  }
}

function adaptUserLoan(raw: BackendEmprestimoResumo | null): BookUserLoan | null {
  if (!raw) return null
  return {
    id: raw.id,
    status: mapLoanStatus(raw.status),
    statusDisplay: raw.status_display,
    borrowedAt: raw.data_emprestimo,
    dueAt: raw.data_prevista_devolucao,
    daysLeft: raw.dias_restantes,
    renewals: raw.renovacoes,
    canRead: Boolean(raw.pode_ler),
  }
}

export function adaptLivro(raw: BackendLivro): Book {
  const authorsText =
    raw.autores && raw.autores.length > 0
      ? raw.autores.map((a) => a.nome).join(', ')
      : 'Autor não informado'

  const rawCategories: BackendCategoria[] = []
  const seenCategoryIds = new Set<string>()
  const pushCat = (cat: BackendCategoria | null | undefined) => {
    if (!cat || seenCategoryIds.has(cat.id)) return
    seenCategoryIds.add(cat.id)
    rawCategories.push(cat)
  }
  pushCat(raw.categoria)
  if (Array.isArray(raw.categorias)) {
    for (const cat of raw.categorias) {
      pushCat(cat)
    }
  }

  return {
    id: raw.id,
    title: raw.titulo,
    author: authorsText,
    isbn: raw.isbn || undefined,
    categoryId: rawCategories[0]?.id,
    categoryIds: rawCategories.map((cat) => cat.id),
    categories: rawCategories.map((cat) => cat.nome),
    publisherName: raw.editora?.nome ?? null,
    format: raw.formato === 'EPUB' ? 'EPUB' : 'PDF',
    accessMode: raw.dominio_publico ? 'public_domain' : 'temporary_loan',
    fileName: raw.nome_arquivo || 'Sem arquivo anexado',
    fileSize:
      typeof raw.tamanho_arquivo === 'number' && raw.tamanho_arquivo > 0
        ? formatFileSize(raw.tamanho_arquivo)
        : '—',
    pages: 0,
    year: raw.ano_publicacao,
    synopsis: raw.sinopse || 'Sinopse ainda não informada para esta obra.',
    curatorName: raw.cadastrado_por_nome || 'Equipe da Biblioteca',
    visible: Boolean(raw.ativo),
    downloadsCount: raw.total_acessos ?? 0,
    coverUrl: resolveMediaUrl(raw.capa),
    fallbackTone: resolveTone(raw.id),
    quantityTotal: raw.quantidade_total,
    quantityAvailable: raw.quantidade_disponivel,
    available: Boolean(raw.disponivel),
    hasFile: Boolean(raw.possui_arquivo),
    hasPdf: Boolean(raw.possui_pdf),
    canRead: raw.pode_ler,
    canDownload: raw.pode_baixar,
    ratingAvg: raw.nota_media,
    reviewsCount: raw.total_avaliacoes ?? 0,
    activeLoansCount: raw.emprestimos_ativos ?? 0,
    myLoan: adaptUserLoan(raw.meu_emprestimo),
    myReview: raw.minha_avaliacao ? adaptAvaliacao(raw.minha_avaliacao) : null,
  }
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

export async function listCategorias(): Promise<CatalogCategory[]> {
  const data = await apiRequest<PaginatedResponse<BackendCategoria>>('/categorias/?page_size=50')
  return data.results.map(adaptCategoria)
}

export async function createCategoria(name: string, description?: string): Promise<CatalogCategory> {
  const data = await apiRequest<BackendCategoria>('/categorias/', {
    method: 'POST',
    body: {
      nome: name.trim(),
      ...(description?.trim() ? { descricao: description.trim() } : {}),
    },
  })
  return adaptCategoria(data)
}

export async function listPublicCatalogBooks(params?: {
  page?: number
  pageSize?: number
  search?: string
}): Promise<PaginatedResponse<PublicCatalogBook>> {
  const qs = buildQuery({
    page: params?.page,
    page_size: params?.pageSize,
    search: params?.search,
  })
  const data = await apiRequest<PaginatedResponse<BackendAcervoPublicoLivro>>(
    `/publico/acervo/${qs}`,
    { auth: false },
  )

  return {
    ...data,
    results: data.results.map((raw) => {
      const authorsText =
        raw.autores && raw.autores.length > 0
          ? raw.autores.map((a) => a.nome).join(', ')
          : 'Autor não informado'

      const categoryNames: string[] = []
      const seen = new Set<string>()
      const addCat = (cat: BackendCategoria | null | undefined) => {
        if (!cat || seen.has(cat.id)) return
        seen.add(cat.id)
        categoryNames.push(cat.nome)
      }
      addCat(raw.categoria)
      if (Array.isArray(raw.categorias)) {
        for (const cat of raw.categorias) {
          addCat(cat)
        }
      }

      return {
        id: raw.id,
        title: raw.titulo,
        author: authorsText,
        category: categoryNames[0] || 'Acervo',
        categories: categoryNames,
        format: raw.formato === 'EPUB' ? 'EPUB' : 'PDF',
        accessMode: raw.dominio_publico ? 'public_domain' : 'temporary_loan',
        year: raw.ano_publicacao,
        coverUrl: resolveMediaUrl(raw.capa),
        fallbackTone: resolveTone(raw.id),
        available: Boolean(raw.disponivel),
        ratingAvg: raw.nota_media,
        reviewsCount: raw.total_avaliacoes ?? 0,
      }
    }),
  }
}

export async function listCatalogBooks(params?: {
  page?: number
  pageSize?: number
  search?: string
  categoria?: string
  formato?: BookFormat
  dominioPublico?: boolean
  disponivel?: boolean
}): Promise<PaginatedResponse<Book>> {
  const qs = buildQuery({
    page: params?.page,
    page_size: params?.pageSize,
    search: params?.search,
    categoria: params?.categoria,
    formato: params?.formato,
    dominio_publico: params?.dominioPublico,
    disponivel: params?.disponivel,
  })
  const data = await apiRequest<PaginatedResponse<BackendLivro>>(`/livros/${qs}`)
  return {
    ...data,
    results: data.results.map(adaptLivro),
  }
}

export async function getCatalogBook(bookId: string): Promise<Book> {
  const data = await apiRequest<BackendLivro>(`/livros/${bookId}/`)
  return adaptLivro(data)
}

export async function listBookReviews(
  bookId: string,
  page = 1,
): Promise<PaginatedResponse<BookReview>> {
  const data = await apiRequest<PaginatedResponse<BackendAvaliacao>>(
    `/livros/${bookId}/avaliacoes/?page=${page}`,
  )
  return {
    ...data,
    results: data.results.map(adaptAvaliacao),
  }
}

export async function submitBookReview(
  bookId: string,
  rating: number,
  comment?: string,
): Promise<BookReview> {
  const data = await apiRequest<BackendAvaliacao>(`/livros/${bookId}/avaliacoes/`, {
    method: 'POST',
    body: {
      nota: rating,
      comentario: comment?.trim() || '',
    },
  })
  return adaptAvaliacao(data)
}

export async function listAdminBooks(params?: {
  page?: number
  pageSize?: number
  search?: string
  categoria?: string
  ativo?: boolean
}): Promise<PaginatedResponse<Book>> {
  const qs = buildQuery({
    page: params?.page,
    page_size: params?.pageSize,
    search: params?.search,
    categoria: params?.categoria,
    ativo: params?.ativo,
  })
  const data = await apiRequest<PaginatedResponse<BackendLivro>>(`/gestao/livros/${qs}`)
  return {
    ...data,
    results: data.results.map(adaptLivro),
  }
}

export interface SaveAdminBookInput {
  title: string
  authorsText: string
  publisherName?: string
  categoryId: string
  categoryIds?: string[]
  isbn?: string
  year: number
  synopsis?: string
  accessMode: 'public_domain' | 'temporary_loan'
  visible: boolean
  quantityTotal: number
  digitalFile?: File | null
  coverFile?: File | null
  externalFileUrl?: string | null
  externalCoverUrl?: string | null
}

export interface PublicDomainAuthorRef {
  nome: string
  ano_falecimento: number
}

export interface PublicDomainBookResult {
  identifier: string
  title: string
  authorsText: string
  year: number | null
  synopsis: string
  format: 'PDF'
  fileSizeText: string
  fileUrl: string
  coverUrl: string
  source: string
  sourceUrl: string
  licenseUrl: string | null
  rights: string | null
  hasOpenLicenseHint: boolean
  isBrazilianReferenceAuthor: boolean
  authorDeathYear: number | null
  requiresRightsCheck: boolean
  rightsWarning: string
}

interface BackendPublicDomainItem {
  identificador: string
  titulo: string
  autores: string[]
  ano_publicacao: number | null
  sinopse: string
  formato: 'PDF'
  tamanho_arquivo: number | null
  arquivo_url: string
  capa_url: string
  fonte: string
  fonte_url: string
  licenca_url: string | null
  direitos: string | null
  indicacao_dominio_publico_fonte: boolean
  autor_referencia_br: boolean
  autor_falecimento_referencia: number | null
  requer_conferencia_direitos: boolean
  aviso_direitos: string
}

interface BackendPublicDomainSearchResponse {
  resultados: BackendPublicDomainItem[]
  autores_referencia: PublicDomainAuthorRef[]
}

export async function searchPublicDomainBooks(
  query: string,
): Promise<{ results: PublicDomainBookResult[]; referenceAuthors: PublicDomainAuthorRef[] }> {
  const qs = buildQuery({ q: query.trim(), limite: 8 })
  const data = await apiRequest<BackendPublicDomainSearchResponse>(
    `/gestao/livros/buscar-dominio-publico/${qs}`,
  )
  return {
    referenceAuthors: data.autores_referencia || [],
    results: (data.resultados || []).map((item) => ({
      identifier: item.identificador,
      title: item.titulo,
      authorsText: item.autores?.join(', ') || '',
      year: item.ano_publicacao,
      synopsis: item.sinopse || '',
      format: 'PDF',
      fileSizeText:
        typeof item.tamanho_arquivo === 'number' && item.tamanho_arquivo > 0
          ? formatFileSize(item.tamanho_arquivo)
          : 'Tamanho não informado',
      fileUrl: item.arquivo_url,
      coverUrl: item.capa_url,
      source: item.fonte,
      sourceUrl: item.fonte_url,
      licenseUrl: item.licenca_url,
      rights: item.direitos,
      hasOpenLicenseHint: Boolean(item.indicacao_dominio_publico_fonte),
      isBrazilianReferenceAuthor: Boolean(item.autor_referencia_br),
      authorDeathYear: item.autor_falecimento_referencia,
      requiresRightsCheck: Boolean(item.requer_conferencia_direitos),
      rightsWarning: item.aviso_direitos,
    })),
  }
}

export interface IsbnBookMetadata {
  isbn: string
  title: string
  authorsText: string
  publisherName: string | null
  year: number | null
  synopsis: string
  coverUrl: string | null
  source: string
  sourceUrl: string | null
  rightsWarning: string
}

interface BackendIsbnLookupResponse {
  isbn: string
  titulo: string
  autores: string[]
  editora: string | null
  ano_publicacao: number | null
  sinopse: string
  capa_url: string | null
  fonte: string
  fonte_url: string | null
  aviso_direitos: string
}

export async function lookupBookByIsbn(isbn: string): Promise<IsbnBookMetadata> {
  const qs = buildQuery({ isbn: isbn.trim() })
  const data = await apiRequest<BackendIsbnLookupResponse>(`/gestao/livros/buscar-isbn/${qs}`)
  return {
    isbn: data.isbn,
    title: data.titulo || '',
    authorsText: data.autores?.join(', ') || '',
    publisherName: data.editora || null,
    year: data.ano_publicacao,
    synopsis: data.sinopse || '',
    coverUrl: data.capa_url || null,
    source: data.fonte || 'Google Books',
    sourceUrl: data.fonte_url || null,
    rightsWarning: data.aviso_direitos,
  }
}

function buildBookFormData(input: SaveAdminBookInput): FormData {
  const form = new FormData()
  form.append('titulo', input.title.trim())

  const uniqueCategoryIds = Array.from(
    new Set(
      [...(input.categoryIds ?? []), input.categoryId]
        .map((id) => id?.trim())
        .filter((id): id is string => Boolean(id)),
    ),
  )
  const primaryCategoryId = uniqueCategoryIds[0] || input.categoryId
  form.append('categoria', primaryCategoryId)
  for (const catId of uniqueCategoryIds) {
    form.append('categorias', catId)
  }

  form.append('ano_publicacao', String(input.year))
  form.append('quantidade_total', String(Math.max(1, input.quantityTotal)))
  form.append('dominio_publico', input.accessMode === 'public_domain' ? 'true' : 'false')
  form.append('ativo', input.visible ? 'true' : 'false')
  form.append('sinopse', input.synopsis?.trim() || '')
  form.append('isbn', input.isbn?.trim() || '')
  if (input.publisherName !== undefined) {
    form.append('editora_nome', input.publisherName.trim())
  }

  const authorNames = input.authorsText
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
  for (const name of authorNames) {
    form.append('autores_nomes', name)
  }

  if (input.digitalFile) {
    form.append('arquivo_pdf', input.digitalFile)
  } else if (input.externalFileUrl) {
    form.append('arquivo_url_externa', input.externalFileUrl)
  }
  if (input.coverFile) {
    form.append('capa', input.coverFile)
  } else if (input.externalCoverUrl) {
    form.append('capa_url_externa', input.externalCoverUrl)
  }

  return form
}

export async function createAdminBook(input: SaveAdminBookInput): Promise<Book> {
  const data = await apiRequest<BackendLivro>('/gestao/livros/', {
    method: 'POST',
    body: buildBookFormData(input),
  })
  return adaptLivro(data)
}

export async function updateAdminBook(bookId: string, input: SaveAdminBookInput): Promise<Book> {
  const data = await apiRequest<BackendLivro>(`/gestao/livros/${bookId}/`, {
    method: 'PATCH',
    body: buildBookFormData(input),
  })
  return adaptLivro(data)
}

export async function toggleAdminBookVisibility(bookId: string, ativo: boolean): Promise<Book> {
  const data = await apiRequest<BackendLivro>(`/gestao/livros/${bookId}/`, {
    method: 'PATCH',
    body: { ativo },
  })
  return adaptLivro(data)
}

export async function getAdminSummary(): Promise<AdminSummary> {
  const data = await apiRequest<BackendResumo>('/gestao/resumo/')
  return {
    totalBooks: data.total_obras,
    activeBooks: data.obras_ativas,
    activeLoans: data.emprestimos_ativos,
    overdueLoans: data.em_atraso,
    totalReads: data.total_leituras,
    totalDownloads: data.total_downloads,
    totalStudents: data.total_alunos,
  }
}
