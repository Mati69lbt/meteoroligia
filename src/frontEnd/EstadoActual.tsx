import type { ClimaActual, ClimaHorario } from '../info_apis/openMeteo'
import {
  colorCirculoRiesgo,
  colorDewPointSobreOscuro,
  colorTextoTemperaturaSobreOscuro,
  colorTextoVientoSobreOscuro,
  direccionViento,
  flechaPresion,
  formatearFechaHora,
  iconoClima,
  indiceHoraActual,
  peorRiesgo,
  riesgoLluviaHora,
  textoRiesgo,
} from './formato'

interface Props {
  actual: ClimaActual
  horario: ClimaHorario
  nombreCiudad: string
}

function EstadoActual({ actual, horario, nombreCiudad }: Props) {
  const indiceActual = indiceHoraActual(horario.time, actual.time)
  const presionHace3h = indiceActual >= 3 ? horario.pressure_msl[indiceActual - 3] : undefined
  const riesgoActual = indiceActual >= 0 ? riesgoLluviaHora(horario, indiceActual) : null
  const riesgoProximas3h = peorRiesgo(
    [1, 2, 3]
      .map((offset) => indiceActual + offset)
      .filter((j) => indiceActual >= 0 && j < horario.time.length)
      .map((j) => riesgoLluviaHora(horario, j).color),
  )

  return (
    <section className="rounded-2xl bg-sky-600 text-white p-5 sm:p-8 shadow-md">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-lg sm:text-xl font-semibold truncate">{nombreCiudad}</h2>
        <span className="text-xl" aria-hidden>{actual.is_day ? '☀️' : '🌙'}</span>
      </div>
      <p className="text-sm text-sky-100">{formatearFechaHora(actual.time)}</p>

      <div className="mt-2 flex items-end gap-3">
        <span className="text-5xl sm:text-6xl" aria-hidden>{iconoClima(actual.weather_code)}</span>
        <span className={`text-6xl sm:text-7xl font-bold leading-none ${colorTextoTemperaturaSobreOscuro(actual.temperature_2m)}`}>
          {Math.round(actual.temperature_2m)}°
        </span>
        <span className={`mb-2 ${colorTextoTemperaturaSobreOscuro(actual.apparent_temperature)}`}>
          Sensación {Math.round(actual.apparent_temperature)}°C
        </span>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-white/10 p-3">
          <p className="text-xs text-sky-100">Lluvia</p>
          <p className="text-lg font-semibold">{actual.precipitation} mm</p>
        </div>
        <div className="rounded-xl bg-white/10 p-3">
          <p className="text-xs text-sky-100">Viento</p>
          <p className={`text-lg font-semibold ${colorTextoVientoSobreOscuro(actual.wind_speed_10m)}`}>
            {Math.round(actual.wind_speed_10m)} km/h {direccionViento(actual.wind_direction_10m)}
          </p>
        </div>
        <div className="rounded-xl bg-white/10 p-3 col-span-2 sm:col-span-1">
          <p className="text-xs text-sky-100">Ráfagas</p>
          <p className={`text-lg font-semibold ${colorTextoVientoSobreOscuro(actual.wind_gusts_10m)}`}>
            {Math.round(actual.wind_gusts_10m)} km/h
          </p>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-white/10 p-3">
          <p className="text-xs text-sky-100">Presión</p>
          <p className="text-lg font-semibold">
            {Math.round(actual.pressure_msl)} hPa {flechaPresion(actual.pressure_msl, presionHace3h)}
          </p>
        </div>
        <div className="rounded-xl bg-white/10 p-3">
          <p className="text-xs text-sky-100">Humedad / Rocío</p>
          <p className="text-lg font-semibold">
            {Math.round(actual.relative_humidity_2m)}%{' '}
            <span className={colorDewPointSobreOscuro(actual.dew_point_2m)}>
              {Math.round(actual.dew_point_2m)}°
            </span>
          </p>
        </div>
        <div className="rounded-xl bg-white/10 p-3 col-span-2 sm:col-span-1">
          <p className="text-xs text-sky-100">Nubosidad</p>
          <p className="text-lg font-semibold">{Math.round(actual.cloud_cover)}%</p>
        </div>
      </div>

      <div className="mt-3 rounded-xl bg-white/10 p-3">
        <p className="text-xs text-sky-100">Riesgo de lluvia (orientativo)</p>
        <div className="mt-1 flex items-center gap-2">
          {riesgoActual && (
            <span
              className={`inline-block w-3 h-3 rounded-full ${colorCirculoRiesgo(riesgoActual.color)}`}
              aria-hidden
              title={`Hora actual (${riesgoActual.senales} señales)`}
            />
          )}
          <span className="text-sm font-semibold">{textoRiesgo(riesgoProximas3h)}</span>
          <span className="text-xs text-sky-100">(próximas 3 h)</span>
        </div>
      </div>
    </section>
  )
}

export default EstadoActual
