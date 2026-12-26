import { useState } from 'react'
import { buscarCiudad, type Coordenadas, type ResultadoBusquedaCiudad } from '../info_apis/openMeteo'

const CIUDADES_RAPIDAS: Coordenadas[] = [
  { nombre: 'Paraná', latitud: -31.7327, longitud: -60.529 },
  { nombre: 'Marcos Juárez', latitud: -32.6978, longitud: -62.1067 },
]

interface Props {
  onSeleccionar: (ciudad: Coordenadas) => void
}

function SelectorCiudad({ onSeleccionar }: Props) {
  const [consulta, setConsulta] = useState('')
  const [resultados, setResultados] = useState<ResultadoBusquedaCiudad[]>([])
  const [buscando, setBuscando] = useState(false)
  const [error, setError] = useState('')

  async function buscar() {
    if (!consulta.trim()) return
    setBuscando(true)
    setError('')
    try {
      const encontrados = await buscarCiudad(consulta.trim())
      setResultados(encontrados)
      if (encontrados.length === 0) {
        setError('No se encontraron ciudades')
      }
    } catch {
      setError('Error al buscar la ciudad')
    } finally {
      setBuscando(false)
    }
  }

  function seleccionarResultado(resultado: ResultadoBusquedaCiudad) {
    onSeleccionar({
      nombre: resultado.name,
      latitud: resultado.latitude,
      longitud: resultado.longitude,
    })
    setResultados([])
    setConsulta('')
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <input
          type="text"
          value={consulta}
          onChange={(e) => setConsulta(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && buscar()}
          placeholder="Buscar ciudad..."
          className="flex-1 min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
        />
        <button
          onClick={buscar}
          disabled={buscando}
          className="shrink-0 rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {buscando ? '...' : 'Buscar'}
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {CIUDADES_RAPIDAS.map((ciudad) => (
          <button
            key={ciudad.nombre}
            onClick={() => onSeleccionar(ciudad)}
            className="rounded-full bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-200"
          >
            {ciudad.nombre}
          </button>
        ))}
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {resultados.length > 0 && (
        <ul className="rounded-lg border border-slate-200 divide-y divide-slate-200 overflow-hidden">
          {resultados.map((resultado) => (
            <li key={resultado.id}>
              <button
                onClick={() => seleccionarResultado(resultado)}
                className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50"
              >
                {resultado.name}
                {resultado.admin1 ? `, ${resultado.admin1}` : ''}
                {resultado.country ? `, ${resultado.country}` : ''}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default SelectorCiudad
