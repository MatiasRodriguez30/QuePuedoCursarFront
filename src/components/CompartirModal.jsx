import { useEffect, useState } from 'react'
import { Check, Copy, ExternalLink, Globe, Lock, RefreshCw, Share2, X } from 'lucide-react'
import { apiRequest } from '../lib/api'

export default function CompartirModal({
  isOpen,
  onClose,
  carreras = [],
  carreraActivaId = null,
  showToast,
  showConfirm,
}) {
  const [config, setConfig] = useState(null)
  const [nombreInput, setNombreInput] = useState('')
  const [cargando, setCargando] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!isOpen) return
    function handleEsc(e) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [isOpen, onClose])

  useEffect(() => {
    if (!isOpen) return
    let cancelado = false
    setCargando(true)
    setError(null)
    setCopiado(false)

    apiRequest('/perfil-publico/mio')
      .then(data => {
        if (!cancelado) {
          setConfig(data)
          setNombreInput(data.nombre || '')
          setCargando(false)
        }
      })
      .catch(err => {
        if (!cancelado) {
          setError(err.message || 'No se pudo cargar la configuración')
          setCargando(false)
        }
      })

    return () => {
      cancelado = true
    }
  }, [isOpen])

  if (!isOpen) return null

  const publicUrl = config?.codigo ? `${window.location.origin}/p/${config.codigo}` : ''
  const selectedCarreraId = config?.carrera_id || carreraActivaId || (carreras[0]?.id ?? '')

  async function handleToggleActivo() {
    if (!config || guardando) return
    const nuevoEstado = !config.activo
    setGuardando(true)
    setError(null)
    try {
      const payload = { activo: nuevoEstado }
      if (nuevoEstado && !config.carrera_id && selectedCarreraId) {
        payload.carrera_id = Number(selectedCarreraId)
      }
      const actualizado = await apiRequest('/perfil-publico/mio', {
        method: 'PUT',
        body: JSON.stringify(payload),
      })
      setConfig(actualizado)
      showToast?.(
        nuevoEstado ? 'Link público activado' : 'Link público desactivado',
        'success'
      )
    } catch (err) {
      setError(err.message || 'No se pudo actualizar')
    } finally {
      setGuardando(false)
    }
  }

  async function handleCambiarCarrera(nuevaCarreraId) {
    if (!config || guardando) return
    setGuardando(true)
    setError(null)
    try {
      const actualizado = await apiRequest('/perfil-publico/mio', {
        method: 'PUT',
        body: JSON.stringify({ carrera_id: Number(nuevaCarreraId) }),
      })
      setConfig(actualizado)
      showToast?.('Carrera pública actualizada', 'success')
    } catch (err) {
      setError(err.message || 'No se pudo cambiar la carrera')
    } finally {
      setGuardando(false)
    }
  }

  async function handleGuardarNombre(e) {
    e.preventDefault()
    if (!config || guardando) return
    setGuardando(true)
    setError(null)
    try {
      const actualizado = await apiRequest('/perfil-publico/mio', {
        method: 'PUT',
        body: JSON.stringify({ nombre: nombreInput.trim() }),
      })
      setConfig(actualizado)
      setNombreInput(actualizado.nombre || '')
      showToast?.('Nombre público actualizado', 'success')
    } catch (err) {
      setError(err.message || 'No se pudo actualizar el nombre')
    } finally {
      setGuardando(false)
    }
  }

  async function handleRegenerar() {
    if (!config || guardando) return
    const ok = await showConfirm?.({
      title: '¿Cambiar código del link?',
      message: 'El link anterior dejará de funcionar y tendrás que actualizarlo donde lo hayas pegado.',
      confirmLabel: 'Sí, cambiar código',
      danger: true,
    })
    if (!ok) return

    setGuardando(true)
    setError(null)
    try {
      const actualizado = await apiRequest('/perfil-publico/mio/regenerar', {
        method: 'POST',
      })
      setConfig(actualizado)
      setCopiado(false)
      showToast?.('Nuevo link corto generado', 'success')
    } catch (err) {
      setError(err.message || 'No se pudo regenerar el código')
    } finally {
      setGuardando(false)
    }
  }

  async function handleCopiar() {
    if (!publicUrl) return
    try {
      await navigator.clipboard.writeText(publicUrl)
      setCopiado(true)
      showToast?.('Link copiado para pegar en Instagram', 'success')
      setTimeout(() => setCopiado(false), 2500)
    } catch (_) {
      showToast?.('No se pudo copiar automáticamente', 'error')
    }
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-3 sm:p-4 overflow-y-auto"
      onClick={e => {
        if (e.target === e.currentTarget) onClose()
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="compartir-modal-title"
    >
      <div className="bg-[#fffdfa] w-full max-w-md border-3 border-[#111111] p-4 sm:p-6 shadow-[6px_6px_0px_#111111] relative my-auto space-y-4">
        {/* Encabezado */}
        <div className="flex items-center justify-between pb-3 border-b-2 border-[#111111] gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 bg-[#ccff00] border-2 border-[#111111] shadow-[2px_2px_0px_#111111] flex items-center justify-center flex-shrink-0">
              <Share2 className="w-4 h-4 text-[#111111]" aria-hidden="true" />
            </div>
            <h2
              id="compartir-modal-title"
              className="font-display text-sm sm:text-base font-bold uppercase text-[#111111] truncate"
            >
              Compartir progreso
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="p-1.5 bg-white hover:bg-[#fee2e2] text-[#111111] border-2 border-[#111111] shadow-[2px_2px_0px_#111111] cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {cargando ? (
          <p className="py-8 text-center text-xs font-mono font-bold uppercase text-[#52525b]">
            Cargando configuración...
          </p>
        ) : (
          <div className="space-y-4">
            <p className="text-xs font-mono text-[#52525b] leading-relaxed">
              Generá un <strong>link corto público</strong> para pegar en tu bio o historia de Instagram. Cualquiera que entre podrá ver el avance de tus materias en modo solo lectura.
            </p>

            {/* Switch activar/desactivar */}
            <div className="flex items-center justify-between gap-3 p-3 bg-[#f4f0e6] border-2 border-[#111111]">
              <div className="flex items-center gap-2 min-w-0">
                {config?.activo ? (
                  <Globe className="w-4 h-4 text-[#16a34a] flex-shrink-0" aria-hidden="true" />
                ) : (
                  <Lock className="w-4 h-4 text-[#71717a] flex-shrink-0" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-mono font-bold uppercase text-[#111111]">
                    {config?.activo ? 'Perfil público activo' : 'Perfil privado'}
                  </div>
                  <div className="text-[10px] font-mono text-[#52525b]">
                    {config?.activo ? 'Visible con tu link corto' : 'Nadie puede ver tu progreso'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={guardando}
                onClick={handleToggleActivo}
                className={`px-3 py-1.5 text-[11px] font-mono font-bold uppercase border-2 border-[#111111] shadow-[2px_2px_0px_#111111] cursor-pointer transition-colors disabled:opacity-50 ${
                  config?.activo
                    ? 'bg-[#fee2e2] hover:bg-[#fecaca] text-[#dc2626]'
                    : 'bg-[#ccff00] hover:bg-[#b8e600] text-[#111111]'
                }`}
              >
                {config?.activo ? 'Desactivar' : 'Activar'}
              </button>
            </div>

            {/* Nombre visible en el perfil público */}
            <form onSubmit={handleGuardarNombre} className="space-y-1">
              <label
                htmlFor="compartir-nombre-input"
                className="block text-[10px] font-mono font-bold uppercase text-[#52525b]"
              >
                Nombre visible en el link público
              </label>
              <div className="flex items-stretch gap-1.5">
                <input
                  id="compartir-nombre-input"
                  type="text"
                  maxLength={40}
                  value={nombreInput}
                  disabled={guardando}
                  onChange={e => setNombreInput(e.target.value)}
                  placeholder={config?.apodo || 'Tu nombre (ej. Matías)'}
                  className="flex-1 min-w-0 bg-white border-2 border-[#111111] shadow-[2px_2px_0px_#111111] px-2.5 py-1.5 text-xs font-mono font-bold text-[#111111] focus:outline-none focus:bg-[#fef08a]"
                />
                <button
                  type="submit"
                  disabled={guardando || nombreInput.trim() === (config?.nombre || '')}
                  className="px-3 py-1.5 bg-white hover:bg-[#ccff00] text-[#111111] border-2 border-[#111111] shadow-[2px_2px_0px_#111111] text-[11px] font-mono font-bold uppercase cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
                >
                  Guardar
                </button>
              </div>
            </form>

            {/* Selector de carrera */}
            {carreras.length > 1 && (
              <div className="space-y-1">
                <label
                  htmlFor="compartir-carrera-select"
                  className="block text-[10px] font-mono font-bold uppercase text-[#52525b]"
                >
                  Carrera a mostrar
                </label>
                <select
                  id="compartir-carrera-select"
                  value={selectedCarreraId}
                  disabled={guardando}
                  onChange={e => handleCambiarCarrera(e.target.value)}
                  className="w-full bg-white border-2 border-[#111111] shadow-[2px_2px_0px_#111111] px-2.5 py-2 text-xs font-mono font-bold text-[#111111] focus:outline-none focus:bg-[#fef08a] cursor-pointer"
                >
                  {carreras.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Caja con el link corto */}
            {config?.activo && publicUrl && (
              <div className="space-y-2.5 p-3 bg-[#ccff00]/25 border-2 border-[#111111]">
                <div className="text-[10px] font-mono font-bold uppercase text-[#111111]">
                  Tu link corto para Instagram
                </div>
                <div className="flex items-stretch gap-1.5">
                  <input
                    type="text"
                    readOnly
                    value={publicUrl}
                    onFocus={e => e.target.select()}
                    aria-label="Link público corto"
                    className="flex-1 min-w-0 bg-white border-2 border-[#111111] px-2.5 py-1.5 text-xs font-mono font-bold text-[#111111] select-all"
                  />
                  <button
                    type="button"
                    onClick={handleCopiar}
                    className="px-3 py-1.5 bg-[#111111] hover:bg-[#333333] text-[#ccff00] border-2 border-[#111111] text-xs font-mono font-bold uppercase cursor-pointer inline-flex items-center gap-1.5 flex-shrink-0"
                  >
                    {copiado ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copiar</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <a
                    href={publicUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-mono font-bold uppercase text-[#111111] underline hover:text-[#ff1464]"
                  >
                    <span>Ver vista previa</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>

                  <button
                    type="button"
                    disabled={guardando}
                    onClick={handleRegenerar}
                    className="inline-flex items-center gap-1 text-[11px] font-mono font-bold uppercase text-[#52525b] hover:text-[#dc2626] cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className="w-3 h-3" aria-hidden="true" />
                    <span>Cambiar código</span>
                  </button>
                </div>
              </div>
            )}

            {error && (
              <div className="p-2.5 bg-[#fee2e2] border-2 border-[#dc2626] text-xs font-mono font-bold text-[#dc2626]">
                {error}
              </div>
            )}

            <p className="text-[10px] font-mono text-[#71717a] border-t border-[#111111]/20 pt-2.5">
              Solo se muestra el nombre elegido (<strong>{config?.nombre || config?.apodo || 'Cobayo'}</strong>) y el estado de tus materias. Tu email, agenda y grupo siguen siendo privados.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
