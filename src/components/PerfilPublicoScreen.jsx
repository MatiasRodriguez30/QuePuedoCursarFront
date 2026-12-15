import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, ExternalLink, Lock, Search, Share2 } from 'lucide-react'
import TitoFavicon from '/favicon.svg'
import TitoAvatar from './TitoAvatar'
import { apiRequest } from '../lib/api'
import { checkCursadaRequirements, esElectiva } from '../lib/businessLogic'

const ANIOS = [1, 2, 3, 4, 5, 'ELECTIVAS']

const FILTROS = [
  { id: 'TODAS', label: 'Todas' },
  { id: 'APROBADAS', label: 'Aprobadas' },
  { id: 'CURSANDO', label: 'Cursando' },
  { id: 'FINALES', label: 'Regulares' },
  { id: 'LISTAS', label: 'Listas' },
  { id: 'BLOQUEADAS', label: 'Bloqueadas' },
]

function buildPublicCtx(data) {
  const materias = data.materias || []
  const prerequisitos = data.prerequisitos || []
  const materiasById = new Map(materias.map(m => [m.id, m]))
  const prereqsByMateria = {}
  const dependientesByMateria = {}

  for (const p of prerequisitos) {
    const enriched = {
      ...p,
      materia_requerida: materiasById.get(p.materia_requerida_id) || null,
    }
    if (!prereqsByMateria[p.materia_id]) prereqsByMateria[p.materia_id] = []
    prereqsByMateria[p.materia_id].push(enriched)

    if (!dependientesByMateria[p.materia_requerida_id]) dependientesByMateria[p.materia_requerida_id] = []
    dependientesByMateria[p.materia_requerida_id].push(enriched)
  }

  const estadosMap = {}
  for (const [k, v] of Object.entries(data.estados || {})) {
    estadosMap[Number(k)] = v
  }

  return {
    materias,
    prerequisitos,
    materiasById,
    prereqsByMateria,
    dependientesByMateria,
    estadosMap,
  }
}

function StatusBadge({ estado, isLista }) {
  if (estado === 'PROMOCIONADA') {
    return (
      <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold uppercase bg-[#ccff00] text-[#111111] border border-[#111111] flex-shrink-0">
        APR
      </span>
    )
  }
  if (estado === 'REGULAR') {
    return (
      <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold uppercase bg-[#e4e4e7] text-[#111111] border border-[#111111] flex-shrink-0">
        REG
      </span>
    )
  }
  if (estado === 'CURSANDO') {
    return (
      <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold uppercase bg-[#bae6fd] text-[#111111] border border-[#111111] flex-shrink-0">
        CURS
      </span>
    )
  }
  if (isLista) {
    return (
      <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold uppercase bg-[#ff1464] text-white border border-[#111111] flex-shrink-0">
        LISTA
      </span>
    )
  }
  return (
    <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-[#f4f0e6] text-[#52525b] border border-[#111111] flex items-center gap-0.5 flex-shrink-0">
      <Lock className="w-2.5 h-2.5" aria-hidden="true" />
      <span>Bloqueada</span>
    </span>
  )
}

export default function PerfilPublicoScreen({ codigo, onIrALaApp }) {
  const [data, setData] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const [filtroActivo, setFiltroActivo] = useState('TODAS')
  const [query, setQuery] = useState('')
  const [anioMobile, setAnioMobile] = useState(1)
  const [selectedId, setSelectedId] = useState(null)

  useEffect(() => {
    let cancelado = false
    setCargando(true)
    setError(null)

    apiRequest(`/p/${encodeURIComponent(codigo)}`)
      .then(res => {
        if (!cancelado) {
          setData(res)
          setCargando(false)
        }
      })
      .catch(err => {
        if (!cancelado) {
          setError(err.status === 404 ? 'not_found' : (err.message || 'No se pudo cargar el perfil'))
          setCargando(false)
        }
      })

    return () => {
      cancelado = true
    }
  }, [codigo])

  const ctx = useMemo(() => (data ? buildPublicCtx(data) : null), [data])

  const relaciones = useMemo(() => {
    if (!ctx || !selectedId) return { previas: new Set(), desbloquea: new Set() }
    const previas = new Set((ctx.prereqsByMateria[selectedId] || []).map(p => p.materia_requerida_id))
    const desbloquea = new Set((ctx.dependientesByMateria[selectedId] || []).map(p => p.materia_id))
    return { previas, desbloquea }
  }, [ctx, selectedId])

  const listasCount = useMemo(() => {
    if (!ctx) return 0
    return ctx.materias.filter(m => {
      const st = ctx.estadosMap[m.id] || 'NO_CURSADA'
      return st === 'NO_CURSADA' && checkCursadaRequirements(m.id, ctx).puede
    }).length
  }, [ctx])

  const columnas = useMemo(() => {
    if (!ctx) return []
    const q = query.trim().toLowerCase()

    return ANIOS.map(anioKey => {
      const materiasCol = anioKey === 'ELECTIVAS'
        ? ctx.materias.filter(m => esElectiva(m))
        : ctx.materias.filter(m => !esElectiva(m) && m.anio === anioKey)

      const items = materiasCol.map(m => {
        const estado = ctx.estadosMap[m.id] || 'NO_CURSADA'
        const req = checkCursadaRequirements(m.id, ctx)
        const isLista = estado === 'NO_CURSADA' && req.puede
        const isBloqueada = estado === 'NO_CURSADA' && !req.puede

        let matchFilter = true
        if (filtroActivo === 'APROBADAS') matchFilter = estado === 'PROMOCIONADA'
        else if (filtroActivo === 'CURSANDO') matchFilter = estado === 'CURSANDO'
        else if (filtroActivo === 'FINALES') matchFilter = estado === 'REGULAR'
        else if (filtroActivo === 'LISTAS') matchFilter = isLista
        else if (filtroActivo === 'BLOQUEADAS') matchFilter = isBloqueada

        const matchQuery = !q || m.nombre.toLowerCase().includes(q) || m.codigo.toLowerCase().includes(q)

        return {
          ...m,
          estado,
          isLista,
          isBloqueada,
          isDimmed: !matchFilter || !matchQuery,
          isSelected: selectedId === m.id,
          isPrevia: relaciones.previas.has(m.id),
          isDesbloqueada: relaciones.desbloquea.has(m.id),
        }
      })

      return { key: anioKey, label: anioKey === 'ELECTIVAS' ? 'Electivas' : `${anioKey}º Año`, items }
    }).filter(col => col.items.length > 0)
  }, [ctx, filtroActivo, query, selectedId, relaciones])

  if (cargando) {
    return (
      <div className="min-h-full flex flex-col items-center justify-center bg-[#f4f0e6] p-6 text-center gap-3">
        <div className="p-3 bg-white border-3 border-[#111111] shadow-[4px_4px_0px_#111111]">
          <TitoAvatar variant="cafe" className="w-16 h-16" />
        </div>
        <p className="text-xs font-mono font-bold uppercase text-[#111111]">Cargando progreso público...</p>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="min-h-full flex flex-col items-center justify-center bg-[#f4f0e6] p-6 text-center">
        <div className="max-w-md w-full bg-[#fffdfa] border-3 border-[#111111] shadow-[6px_6px_0px_#111111] p-6 space-y-4">
          <div className="flex justify-center">
            <div className="p-3 bg-[#fef08a] border-2 border-[#111111] shadow-[3px_3px_0px_#111111]">
              <TitoAvatar variant="lupa" className="w-16 h-16" />
            </div>
          </div>
          <div className="space-y-1">
            <h1 className="font-display text-lg font-bold uppercase text-[#111111]">
              {error === 'not_found' ? 'Link no disponible' : 'Ups, algo falló'}
            </h1>
            <p className="text-xs font-mono text-[#52525b]">
              {error === 'not_found'
                ? 'Este perfil público no existe o su dueño lo desactivó.'
                : error}
            </p>
          </div>
          <button
            type="button"
            onClick={onIrALaApp}
            className="w-full py-2.5 px-4 bg-[#ccff00] hover:bg-[#b8e600] text-[#111111] border-2 border-[#111111] shadow-[3px_3px_0px_#111111] font-mono text-xs font-bold uppercase cursor-pointer inline-flex items-center justify-center gap-2"
          >
            <span>Ir a Qué Puedo Cursar</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    )
  }

  const { resumen, carrera, apodo } = data

  return (
    <div className="min-h-full flex flex-col bg-[#f4f0e6] text-[#111111] font-sans antialiased">
      {/* Encabezado público */}
      <header className="sticky top-0 z-40 w-full bg-[#f4f0e6] border-b-2 border-[#111111]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onIrALaApp}
            className="flex items-center gap-2 text-left cursor-pointer group min-w-0"
            title="Ir a Qué Puedo Cursar"
          >
            <div className="w-8 h-8 bg-[#ccff00] border-2 border-[#111111] shadow-[2px_2px_0px_#111111] p-0.5 flex-shrink-0 flex items-center justify-center">
              <img src={TitoFavicon} alt="Tito el cobayo" className="w-full h-full" width={28} height={28} />
            </div>
            <div className="min-w-0 truncate">
              <span className="font-display text-xs sm:text-base font-bold uppercase text-[#111111] block truncate leading-none">
                Qué Puedo Cursar
              </span>
              <span className="text-[9px] font-mono font-bold uppercase text-[#52525b] block tracking-widest mt-0.5">
                PROGRESO PÚBLICO
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={onIrALaApp}
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white hover:bg-[#ccff00] border-2 border-[#111111] shadow-[2px_2px_0px_#111111] text-[11px] font-mono font-bold uppercase cursor-pointer transition-colors flex-shrink-0"
          >
            <span className="hidden sm:inline">Armar el mío</span>
            <span className="sm:hidden">Usar app</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5">
        {/* Tarjeta Hero del Estudiante */}
        <section className="bg-[#fffdfa] border-3 border-[#111111] shadow-[5px_5px_0px_#111111] p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 sm:w-14 sm:h-14 bg-[#ccff00] border-2 border-[#111111] shadow-[3px_3px_0px_#111111] flex items-center justify-center flex-shrink-0">
                <TitoAvatar variant={resumen.porcentaje_aprobadas >= 50 ? 'festejo' : 'mate'} className="w-10 h-10 sm:w-12 sm:h-12" />
              </div>
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-[#111111] text-[#ccff00] text-[10px] font-mono font-bold uppercase mb-1">
                  <Share2 className="w-3 h-3" aria-hidden="true" />
                  <span>Avance académico</span>
                </div>
                <h1 className="font-display text-lg sm:text-2xl font-bold uppercase text-[#111111] truncate">
                  {apodo}
                </h1>
                <p className="text-xs font-mono text-[#52525b] truncate">
                  {carrera.nombre}
                  {carrera.plan_nombre ? ` · ${carrera.plan_nombre}` : ''}
                </p>
              </div>
            </div>

            {/* Porcentaje grande */}
            <div className="bg-[#f4f0e6] border-2 border-[#111111] px-4 py-2.5 shadow-[3px_3px_0px_#111111] flex sm:flex-col items-baseline sm:items-end justify-between flex-shrink-0">
              <span className="font-display text-2xl sm:text-3xl font-bold text-[#111111] leading-none">
                {resumen.porcentaje_aprobadas}%
              </span>
              <span className="text-[10px] font-mono font-bold uppercase text-[#52525b]">
                {resumen.aprobadas}/{resumen.total_obligatorias} obligatorias
              </span>
            </div>
          </div>

          {/* Barra de progreso */}
          <div className="w-full h-4 bg-[#f4f0e6] border-2 border-[#111111] overflow-hidden">
            <div
              className="h-full bg-[#ccff00] border-r-2 border-[#111111] transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(0, resumen.porcentaje_aprobadas))}%` }}
            />
          </div>

          {/* Contadores */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="bg-[#ccff00]/35 border-2 border-[#111111] p-2.5">
              <div className="text-[10px] font-mono font-bold uppercase text-[#52525b]">Aprobadas</div>
              <div className="font-display text-xl font-bold text-[#111111]">
                {resumen.aprobadas}
                {resumen.aprobadas_electivas > 0 && (
                  <span className="text-xs font-mono font-bold text-[#52525b] ml-1">
                    +{resumen.aprobadas_electivas} elec.
                  </span>
                )}
              </div>
            </div>
            <div className="bg-[#e4e4e7] border-2 border-[#111111] p-2.5">
              <div className="text-[10px] font-mono font-bold uppercase text-[#52525b]">Regulares</div>
              <div className="font-display text-xl font-bold text-[#111111]">{resumen.regulares}</div>
            </div>
            <div className="bg-[#bae6fd]/60 border-2 border-[#111111] p-2.5">
              <div className="text-[10px] font-mono font-bold uppercase text-[#52525b]">Cursando</div>
              <div className="font-display text-xl font-bold text-[#111111]">{resumen.cursando}</div>
            </div>
            <div className="bg-[#ff1464]/15 border-2 border-[#111111] p-2.5">
              <div className="text-[10px] font-mono font-bold uppercase text-[#52525b]">Listas</div>
              <div className="font-display text-xl font-bold text-[#111111]">{listasCount}</div>
            </div>
          </div>
        </section>

        {/* Controles de filtro y búsqueda */}
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex flex-wrap gap-1.5">
            {FILTROS.map(f => {
              const active = filtroActivo === f.id
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFiltroActivo(f.id)}
                  className={`px-2.5 py-1 text-[11px] font-mono font-bold uppercase border-2 border-[#111111] cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#111111] text-[#ccff00] shadow-[2px_2px_0px_#ff1464]'
                      : 'bg-white text-[#111111] hover:bg-[#fef08a] shadow-[2px_2px_0px_#111111]'
                  }`}
                >
                  {f.label}
                </button>
              )
            })}
          </div>

          <div className="relative sm:w-60">
            <Search className="w-3.5 h-3.5 text-[#52525b] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Buscar materia..."
              aria-label="Buscar materia"
              className="w-full pl-8 pr-3 py-1.5 bg-white border-2 border-[#111111] shadow-[2px_2px_0px_#111111] text-xs font-mono focus:outline-none focus:bg-[#fef08a]"
            />
          </div>
        </section>

        {/* Selector de año para mobile */}
        <div className="flex md:hidden gap-1.5 overflow-x-auto pb-1">
          {columnas.map(col => (
            <button
              key={col.key}
              type="button"
              onClick={() => setAnioMobile(col.key)}
              className={`px-3 py-1.5 text-xs font-mono font-bold uppercase border-2 border-[#111111] flex-shrink-0 cursor-pointer ${
                anioMobile === col.key
                  ? 'bg-[#ccff00] text-[#111111] shadow-[2px_2px_0px_#111111]'
                  : 'bg-white text-[#52525b]'
              }`}
            >
              {col.label}
            </button>
          ))}
        </div>

        {/* Grilla de materias por año (solo lectura, estilo Fanzine) */}
        <section className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3 items-start">
          {columnas.map(col => {
            const visibleEnMobile = anioMobile === col.key
            return (
              <div
                key={col.key}
                className={`${visibleEnMobile ? 'block' : 'hidden'} md:block bg-[#fffdfa] border-2 border-[#111111] shadow-[4px_4px_0px_#111111] p-2 space-y-2`}
              >
                <div className="px-1.5 py-1 bg-[#111111] text-[#f4f0e6] flex items-center justify-between">
                  <span className="font-mono text-[11px] font-bold uppercase">{col.label}</span>
                  <span className="font-mono text-[10px] text-[#ccff00]">
                    {col.items.filter(m => m.estado === 'PROMOCIONADA').length}/{col.items.length}
                  </span>
                </div>

                <div className="space-y-2">
                  {col.items.map(m => {
                    let ringClass = 'border-[#111111] bg-white'
                    if (m.isSelected) ringClass = 'border-[#111111] bg-[#fef08a] shadow-[3px_3px_0px_#111111]'
                    else if (m.isPrevia) ringClass = 'border-[#ff1464] bg-[#fff1f2]'
                    else if (m.isDesbloqueada) ringClass = 'border-[#16a34a] bg-[#f0fdf4]'

                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSelectedId(prev => (prev === m.id ? null : m.id))}
                        className={`w-full text-left p-2.5 border-2 transition-all cursor-pointer ${ringClass} ${
                          m.isDimmed ? 'opacity-30' : 'opacity-100'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1.5 mb-1">
                          <span className="text-[10px] font-mono font-bold text-[#71717a] truncate">
                            {m.codigo}
                          </span>
                          <StatusBadge estado={m.estado} isLista={m.isLista} />
                        </div>
                        <div className="text-xs font-bold text-[#111111] leading-snug">
                          {m.nombre}
                        </div>
                        {m.horas_semanales ? (
                          <div className="text-[10px] font-mono text-[#71717a] mt-1">
                            {m.horas_semanales} hs/sem
                          </div>
                        ) : null}
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </section>

        {selectedId && (
          <div className="text-center text-[11px] font-mono text-[#52525b]">
            <span className="inline-block px-2 py-0.5 bg-[#fff1f2] border border-[#ff1464] text-[#111111] mr-2">
              Rosa: correlativas previas
            </span>
            <span className="inline-block px-2 py-0.5 bg-[#f0fdf4] border border-[#16a34a] text-[#111111]">
              Verde: materias que desbloquea
            </span>
          </div>
        )}
      </main>
    </div>
  )
}
