import { useEffect, useState } from 'react'
import { obtenerPronostico, type Coordenadas, type PronosticoCompleto } from './info_apis/openMeteo'
import SelectorCiudad from './frontEnd/SelectorCiudad'
import EstadoActual from './frontEnd/EstadoActual'
import ResumenDiario from './frontEnd/ResumenDiario'

function App() {
  const [ciudad, setCiudad] = useState<Coordenadas>({
    nombre: 'Paraná',
    latitud: -31.7327,
    longitud: -60.529,
  })
  const [pronostico, setPronostico] = useState<PronosticoCompleto | null>(null)
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelado = false
    setCargando(true)
    setError('')
    obtenerPronostico(ciudad.latitud, ciudad.longitud)
      .then((datos) => {
        if (!cancelado) setPronostico(datos)
      })
      .catch(() => {
        if (!cancelado) setError('No se pudo obtener el pronóstico')
      })
      .finally(() => {
        if (!cancelado) setCargando(false)
      })
    return () => {
      cancelado = true
    }
  }, [ciudad])

  return (
    <div className="min-h-screen bg-slate-50 overflow-x-hidden">
      <div className="mx-auto max-w-2xl px-4 py-5 sm:py-8 space-y-5">
        <h1 className="text-xl font-bold text-slate-800 px-1">Meteorología</h1>

        <SelectorCiudad onSeleccionar={setCiudad} />

        {cargando && <p className="text-sm text-slate-500 px-1">Cargando pronóstico...</p>}
        {error && <p className="text-sm text-red-600 px-1">{error}</p>}

        {pronostico && !cargando && (
          <EstadoActual actual={pronostico.current} horario={pronostico.hourly} nombreCiudad={ciudad.nombre} />
        )}
      </div>

      {pronostico && !cargando && (
        <div className="mx-auto w-full max-w-full px-4 pb-5 sm:pb-8 space-y-5">
          <ResumenDiario diario={pronostico.daily} horario={pronostico.hourly} actual={pronostico.current} />
        </div>
      )}
    </div>
  )
}

export default App
