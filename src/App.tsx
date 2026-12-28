import { useEffect, useState } from 'react'
import { obtenerPronostico, type Coordenadas, type PronosticoCompleto } from './info_apis/openMeteo'
import { obtenerPronosticoMet, type ClimaHoraMet } from './info_apis/metNorway'
import {
  obtenerDatosSmn,
  estacionSmnMasCercana,
  type DatosSmn,
  type EstacionSmnCercana,
} from './info_apis/smn'
import {
  obtenerDatosOpenWeather,
  ciudadOpenWeatherMasCercana,
  type DatosOpenWeather,
  type CiudadOpenWeatherCercana,
} from './info_apis/openWeather'
import {
  obtenerDatosTomorrow,
  ciudadTomorrowMasCercana,
  type DatosTomorrow,
  type CiudadTomorrowCercana,
} from './info_apis/tomorrow'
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
  const [horasMet, setHorasMet] = useState<ClimaHoraMet[] | null>(null)
  const [metActualizadoEn, setMetActualizadoEn] = useState<string | null>(null)
  const [datosSmn, setDatosSmn] = useState<DatosSmn | null>(null)
  const [datosOpenWeather, setDatosOpenWeather] = useState<DatosOpenWeather | null>(null)
  const [datosTomorrow, setDatosTomorrow] = useState<DatosTomorrow | null>(null)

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

  useEffect(() => {
    if (!pronostico) return
    let cancelado = false
    setHorasMet(null)
    setMetActualizadoEn(null)
    obtenerPronosticoMet(ciudad.latitud, ciudad.longitud, pronostico.timezone)
      .then((datos) => {
        if (!cancelado) {
          setHorasMet(datos.horas)
          setMetActualizadoEn(datos.actualizadoEn)
        }
      })
      .catch(() => {
        if (!cancelado) {
          setHorasMet(null)
          setMetActualizadoEn(null)
        }
      })
    return () => {
      cancelado = true
    }
  }, [ciudad, pronostico?.timezone])

  useEffect(() => {
    let cancelado = false
    obtenerDatosSmn().then((datos) => {
      if (!cancelado) setDatosSmn(datos)
    })
    return () => {
      cancelado = true
    }
  }, [])

  useEffect(() => {
    let cancelado = false
    obtenerDatosOpenWeather().then((datos) => {
      if (!cancelado) setDatosOpenWeather(datos)
    })
    return () => {
      cancelado = true
    }
  }, [])

  useEffect(() => {
    let cancelado = false
    obtenerDatosTomorrow().then((datos) => {
      if (!cancelado) setDatosTomorrow(datos)
    })
    return () => {
      cancelado = true
    }
  }, [])

  const estacionSmnMedicion: EstacionSmnCercana | null = estacionSmnMasCercana(
    datosSmn,
    ciudad.latitud,
    ciudad.longitud,
    'medicion',
  )
  const estacionSmnPronostico: EstacionSmnCercana | null = estacionSmnMasCercana(
    datosSmn,
    ciudad.latitud,
    ciudad.longitud,
    'pronostico',
  )
  const ciudadOpenWeather: CiudadOpenWeatherCercana | null = ciudadOpenWeatherMasCercana(
    datosOpenWeather,
    ciudad.latitud,
    ciudad.longitud,
  )
  const ciudadTomorrow: CiudadTomorrowCercana | null = ciudadTomorrowMasCercana(
    datosTomorrow,
    ciudad.latitud,
    ciudad.longitud,
  )

  return (
    <div className="min-h-screen bg-slate-50 overflow-x-hidden">
      <div className="mx-auto max-w-2xl px-4 py-5 sm:py-8 space-y-5">
        <h1 className="text-xl font-bold text-slate-800 px-1">Meteorología</h1>

        <SelectorCiudad onSeleccionar={setCiudad} />

        {cargando && <p className="text-sm text-slate-500 px-1">Cargando pronóstico...</p>}
        {error && <p className="text-sm text-red-600 px-1">{error}</p>}

        {pronostico && !cargando && (
          <EstadoActual
            actual={pronostico.current}
            horario={pronostico.hourly}
            nombreCiudad={ciudad.nombre}
            horasMet={horasMet}
            estacionSmnMedicion={estacionSmnMedicion}
            estacionSmnPronostico={estacionSmnPronostico}
            ciudadOpenWeather={ciudadOpenWeather}
            ciudadTomorrow={ciudadTomorrow}
            metActualizadoEn={metActualizadoEn}
            generadoEnSmn={datosSmn?.generadoEn ?? null}
            generadoEnOw={datosOpenWeather?.generadoEn ?? null}
            generadoEnTt={datosTomorrow?.generadoEn ?? null}
          />
        )}
      </div>

      {pronostico && !cargando && (
        <div className="mx-auto w-full max-w-full px-4 pb-5 sm:pb-8 space-y-5">
          <ResumenDiario
            diario={pronostico.daily}
            horario={pronostico.hourly}
            actual={pronostico.current}
            horasMet={horasMet}
            estacionSmn={estacionSmnPronostico}
            ciudadOpenWeather={ciudadOpenWeather}
            ciudadTomorrow={ciudadTomorrow}
            metActualizadoEn={metActualizadoEn}
            generadoEnSmn={datosSmn?.generadoEn ?? null}
            generadoEnOw={datosOpenWeather?.generadoEn ?? null}
            generadoEnTt={datosTomorrow?.generadoEn ?? null}
          />
        </div>
      )}
    </div>
  )
}

export default App
