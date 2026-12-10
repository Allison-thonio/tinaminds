'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { nigeriaLgas, nigeriaStates } from '@/lib/nigeria-lgas'
import {
  Users,
  Clock,
  CheckCircle2,
  XCircle,
  Search,
  SlidersHorizontal,
  Download,
  KeyRound,
  LogOut,
  ChevronRight,
  ChevronLeft,
  RefreshCw,
  MapPin,
  Phone,
} from 'lucide-react'

type Registration = {
  id: string
  code: string
  fullName: string
  phone: string
  email: string
  address: string
  state: string
  lga: string
  status: 'pending' | 'verified' | 'rejected'
  adminNotes: string | null
  createdAt: string
  verifiedAt: string | null
  adminNotifiedAt: string | null
}

type Counts = {
  pending: number
  verified: number
  rejected: number
  total: number
}

function formatDate(iso: string): string {
  try {
    const d = new Date(iso)
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Lagos',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d)
  } catch {
    return iso
  }
}

function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso)
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Lagos',
      day: 'numeric',
      month: 'short',
    }).format(d)
  } catch {
    return iso
  }
}

export default function AdminDashboard() {
  const router = useRouter()
  const [items, setItems] = useState<Registration[]>([])
  const [counts, setCounts] = useState<Counts>({ pending: 0, verified: 0, rejected: 0, total: 0 })
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pageSize] = useState(25)
  const [statusFilter, setStatusFilter] = useState('all')
  const [stateFilter, setStateFilter] = useState('all')
  const [lgaFilter, setLgaFilter] = useState('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [showMobileFilters, setShowMobileFilters] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm)
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchTerm])

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (debouncedSearch) params.set('q', debouncedSearch)
      if (statusFilter !== 'all') params.set('status', statusFilter)
      if (stateFilter !== 'all') params.set('state', stateFilter)
      if (lgaFilter !== 'all') params.set('lga', lgaFilter)
      params.set('page', String(page))
      params.set('pageSize', String(pageSize))

      const res = await fetch(`/api/admin/registrations?${params.toString()}`)
      if (res.status === 401) {
        router.push('/admin/login')
        return
      }

      if (!res.ok) throw new Error('Failed to load registrations.')

      const data = await res.json()
      setItems(data.items || [])
      setTotal(data.total || 0)
      if (data.counts) setCounts(data.counts)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'An error occurred loading records.')
    } finally {
      setLoading(false)
    }
  }, [debouncedSearch, statusFilter, stateFilter, lgaFilter, page, pageSize, router])

  useEffect(() => {
    loadData()
  }, [loadData])

  async function handleSignOut() {
    try {
      await fetch('/api/admin/logout', { method: 'POST' })
    } finally {
      router.push('/admin/login')
      router.refresh()
    }
  }

  const exportUrl = `/api/admin/export?${new URLSearchParams({
    ...(debouncedSearch ? { q: debouncedSearch } : {}),
    ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
    ...(stateFilter !== 'all' ? { state: stateFilter } : {}),
    ...(lgaFilter !== 'all' ? { lga: lgaFilter } : {}),
  }).toString()}`

  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const availableLgas = stateFilter !== 'all' ? (nigeriaLgas[stateFilter] ?? []) : []
  const activeFilterCount =
    (statusFilter !== 'all' ? 1 : 0) +
    (stateFilter !== 'all' ? 1 : 0) +
    (lgaFilter !== 'all' ? 1 : 0)
  const hasAnyFilter = Boolean(debouncedSearch) || activeFilterCount > 0

  function clearAllFilters() {
    setSearchTerm('')
    setStatusFilter('all')
    setStateFilter('all')
    setLgaFilter('all')
    setPage(1)
  }

  return (
    <main className="admin-page">
      {/* Header */}
      <header className="admin-header">
        <Link href="/" className="admin-brand" style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
          <img
            src="/images/logo.png"
            alt="Tina Like Minds Logo"
            width={32}
            height={32}
            style={{ borderRadius: 6, objectFit: 'contain' }}
            onError={(e) => {
              e.currentTarget.style.display = 'none'
            }}
          />
          <span>
            Tina Like Minds <span>Registry Admin</span>
          </span>
        </Link>
        <div className="admin-header-actions">
          <span className="admin-access-label">
            <span
              style={{
                display: 'inline-block',
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: '#10b981',
                marginRight: 6,
              }}
            />
            Connected &amp; Secure
          </span>
          <Link href="/admin/change-password" className="admin-signin-link admin-header-btn">
            <KeyRound size={15} />
            <span className="admin-btn-text-desktop">Change password</span>
            <span className="admin-btn-text-mobile">Password</span>
          </Link>
          <button
            type="button"
            className="admin-signin-link admin-header-btn"
            onClick={handleSignOut}
          >
            <LogOut size={15} />
            <span>Sign out</span>
          </button>
        </div>
      </header>

      <div className="admin-content">
        {/* Page Title & Export Bar */}
        <div className="admin-page-heading">
          <div>
            <p className="admin-eyebrow">Member Registry</p>
            <h1>Registrations Overview</h1>
            <p className="admin-page-subtitle">
              Review, match, and verify member identity submissions against the WhatsApp community.
            </p>
          </div>
          <div className="admin-heading-actions">
            <button
              type="button"
              className="admin-export-button"
              onClick={loadData}
              title="Refresh list"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
            <a
              className="admin-export-button admin-export-primary"
              href={exportUrl}
              download
            >
              <Download size={15} />
              <span>Export CSV</span>
            </a>
          </div>
        </div>

        {/* Metric Stat Cards */}
        <div className="admin-metrics">
          <div
            className="admin-metric"
            style={{ cursor: 'pointer', borderLeft: statusFilter === 'all' ? '4px solid #5E1F2B' : undefined }}
            onClick={() => {
              setStatusFilter('all')
              setPage(1)
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>Total</span>
              <Users size={17} color="#636366" />
            </div>
            <strong>{counts.total}</strong>
          </div>

          <div
            className="admin-metric"
            style={{
              cursor: 'pointer',
              borderLeft: '4px solid #f59e0b',
              background: statusFilter === 'pending' ? '#fefce8' : '#fff',
            }}
            onClick={() => {
              setStatusFilter('pending')
              setPage(1)
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: '#b45309' }}>Pending</span>
              <Clock size={17} color="#f59e0b" />
            </div>
            <strong style={{ color: '#b45309' }}>{counts.pending}</strong>
          </div>

          <div
            className="admin-metric"
            style={{
              cursor: 'pointer',
              borderLeft: '4px solid #10b981',
              background: statusFilter === 'verified' ? '#f0fdf4' : '#fff',
            }}
            onClick={() => {
              setStatusFilter('verified')
              setPage(1)
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: '#047857' }}>Verified</span>
              <CheckCircle2 size={17} color="#10b981" />
            </div>
            <strong style={{ color: '#047857' }}>{counts.verified}</strong>
          </div>

          <div
            className="admin-metric"
            style={{
              cursor: 'pointer',
              borderLeft: '4px solid #ef4444',
              background: statusFilter === 'rejected' ? '#fef2f2' : '#fff',
            }}
            onClick={() => {
              setStatusFilter('rejected')
              setPage(1)
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: '#b91c1c' }}>Rejected</span>
              <XCircle size={17} color="#ef4444" />
            </div>
            <strong style={{ color: '#b91c1c' }}>{counts.rejected}</strong>
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <section className="admin-list-card">
          <div className="admin-toolbar">
            <div className="admin-search-row">
              <label className="admin-search">
                <span>Search Member Records</span>
                <div style={{ position: 'relative' }}>
                  <Search size={16} style={{ position: 'absolute', left: 12, top: 13, color: '#8e8e93' }} />
                  <input
                    type="search"
                    placeholder="Name, phone, code, or local govt..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    style={{ paddingLeft: 36 }}
                  />
                </div>
              </label>

              <button
                type="button"
                className={`admin-mobile-filter-toggle ${showMobileFilters || activeFilterCount > 0 ? 'is-active' : ''}`}
                onClick={() => setShowMobileFilters((prev) => !prev)}
                aria-expanded={showMobileFilters}
              >
                <SlidersHorizontal size={16} />
                <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
              </button>
            </div>

            <div className={`admin-filter-group ${showMobileFilters ? 'is-open' : ''}`}>
              <label className="admin-filter">
                <span>Status</span>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value)
                    setPage(1)
                  }}
                >
                  <option value="all">All statuses ({counts.total})</option>
                  <option value="pending">Pending ({counts.pending})</option>
                  <option value="verified">Verified ({counts.verified})</option>
                  <option value="rejected">Rejected ({counts.rejected})</option>
                </select>
              </label>

              <label className="admin-filter">
                <span>State</span>
                <select
                  value={stateFilter}
                  onChange={(e) => {
                    setStateFilter(e.target.value)
                    setLgaFilter('all')
                    setPage(1)
                  }}
                >
                  <option value="all">All States</option>
                  {nigeriaStates.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>

              <label className="admin-filter">
                <span>Local Government</span>
                <select
                  value={lgaFilter}
                  disabled={stateFilter === 'all'}
                  onChange={(e) => {
                    setLgaFilter(e.target.value)
                    setPage(1)
                  }}
                >
                  <option value="all">
                    {stateFilter === 'all' ? 'Select a state for LGA' : 'All LGAs'}
                  </option>
                  {availableLgas.map((lgaName) => (
                    <option key={lgaName} value={lgaName}>
                      {lgaName}
                    </option>
                  ))}
                </select>
              </label>

              {hasAnyFilter && (
                <button
                  type="button"
                  className="outline-button admin-clear-filters-btn"
                  onClick={clearAllFilters}
                >
                  Clear Filters
                </button>
              )}
            </div>
          </div>

          {error && (
            <div className="form-error" role="alert" style={{ margin: '16px 20px' }}>
              <span>{error}</span>
              <button type="button" className="outline-button retry-button" onClick={loadData}>
                Try again
              </button>
            </div>
          )}

          {/* Desktop Table */}
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Member Code</th>
                  <th>Full Name</th>
                  <th>Phone Number</th>
                  <th>State &amp; LGA</th>
                  <th>Status</th>
                  <th>Registered</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} className="admin-empty-cell" style={{ padding: 48, textAlign: 'center' }}>
                      <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 8px', color: '#5E1F2B' }} />
                      <p>Loading registrations…</p>
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="admin-empty-cell" style={{ padding: 48, textAlign: 'center' }}>
                      <p style={{ fontWeight: 600, color: '#1c1c1e', marginBottom: 4 }}>No registration records found.</p>
                      <p style={{ color: '#8e8e93', fontSize: 13 }}>
                        Try adjusting your search query or filters above.
                      </p>
                    </td>
                  </tr>
                ) : (
                  items.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => router.push(`/admin/registrations/${row.id}`)}
                      style={{ cursor: 'pointer' }}
                    >
                      <td>
                        <strong className="admin-code-badge">{row.code}</strong>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div className="admin-avatar">{row.fullName.charAt(0).toUpperCase()}</div>
                          <div>
                            <span style={{ fontWeight: 600, color: '#0f172a' }}>{row.fullName}</span>
                            <br />
                            <small style={{ color: '#64748b' }}>{row.email}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <a
                          href={`tel:${row.phone}`}
                          onClick={(e) => e.stopPropagation()}
                          style={{ color: '#5E1F2B', fontWeight: 600, textDecoration: 'none' }}
                        >
                          {row.phone}
                        </a>
                      </td>
                      <td>
                        <span style={{ fontWeight: 500 }}>{row.state}</span>
                        <br />
                        <small style={{ color: '#64748b' }}>{row.lga}</small>
                      </td>
                      <td>
                        <span className={`status-pill status-${row.status}`}>
                          {row.status === 'verified' && <CheckCircle2 size={12} style={{ marginRight: 4 }} />}
                          {row.status === 'pending' && <Clock size={12} style={{ marginRight: 4 }} />}
                          {row.status === 'rejected' && <XCircle size={12} style={{ marginRight: 4 }} />}
                          {row.status}
                        </span>
                      </td>
                      <td style={{ color: '#64748b', fontSize: 13 }}>{formatDate(row.createdAt)}</td>
                      <td style={{ textAlign: 'right' }}>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            color: '#5E1F2B',
                            fontWeight: 600,
                            fontSize: 13,
                          }}
                        >
                          Review <ChevronRight size={14} />
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List (replaces horizontal scroll table on phones) */}
          <div className="admin-mobile-list">
            {loading ? (
              <div className="admin-mobile-empty">
                <RefreshCw size={22} className="animate-spin" style={{ margin: '0 auto 10px', color: '#5E1F2B' }} />
                <p>Loading registrations…</p>
              </div>
            ) : items.length === 0 ? (
              <div className="admin-mobile-empty">
                <p style={{ fontWeight: 600, color: '#1B1416', marginBottom: 4 }}>No registration records found.</p>
                <p style={{ color: '#5C4E52', fontSize: 13 }}>
                  Try adjusting your search query or filters above.
                </p>
              </div>
            ) : (
              items.map((row) => (
                <article
                  key={row.id}
                  className="admin-mobile-card"
                  onClick={() => router.push(`/admin/registrations/${row.id}`)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      router.push(`/admin/registrations/${row.id}`)
                    }
                  }}
                >
                  <div className="admin-mobile-card-top">
                    <div className="admin-mobile-identity">
                      <div className="admin-avatar">{row.fullName.charAt(0).toUpperCase()}</div>
                      <div style={{ minWidth: 0 }}>
                        <strong className="admin-mobile-name">{row.fullName}</strong>
                        <span className="admin-mobile-email">{row.email}</span>
                      </div>
                    </div>
                    <span className={`status-pill status-${row.status}`}>{row.status}</span>
                  </div>

                  <div className="admin-mobile-meta">
                    <div className="admin-mobile-meta-item">
                      <MapPin size={14} />
                      <span>
                        {row.state} · {row.lga}
                      </span>
                    </div>
                    <a
                      href={`tel:${row.phone}`}
                      onClick={(e) => e.stopPropagation()}
                      className="admin-mobile-phone"
                    >
                      <Phone size={14} />
                      <span>{row.phone}</span>
                    </a>
                  </div>

                  <div className="admin-mobile-card-bottom">
                    <div className="admin-mobile-code-date">
                      <strong className="admin-code-badge">{row.code}</strong>
                      <span>{formatShortDate(row.createdAt)}</span>
                    </div>
                    <span className="admin-mobile-review">
                      Review <ChevronRight size={15} />
                    </span>
                  </div>
                </article>
              ))
            )}
          </div>

          {/* Pagination */}
          <div className="admin-pagination">
            <span>
              Showing <strong>{items.length}</strong> of <strong>{total}</strong> records · Page {page} of {totalPages}
            </span>
            <div>
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
              >
                <ChevronLeft size={15} /> Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages || loading}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
              >
                Next <ChevronRight size={15} />
              </button>
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
