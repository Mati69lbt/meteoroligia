import { useState } from 'react'
import type { ClimaActual, ClimaHorario } from '../info_apis/openMeteo'
import { iconoMet, type ClimaHoraMet } from '../info_apis/metNorway'
import { iconoSmn, type EstacionSmnCercana } from '../info_apis/smn'
import { iconoOpenWeather, type CiudadOpenWeatherCercana } from '../info_apis/openWeather'
import { iconoTomorrow, type CiudadTomorrowCercana } from '../info_apis/tomorrow'
import {
  colorCirculoRiesgo,
  colorDewPointSobreOscuro,
  colorTextoTemperaturaSobreOscuro,
  colorTextoVientoSobreOscuro,
  compararLluviaFuentes,
  direccionViento,
  flechaPresion,
  iconoClima,
  indiceHoraActual,
  lluviaEnProximas3h,
  peorRiesgo,
  riesgoLluviaHora,
  textoComparacionFuentes,
  textoInfoFuente,
  textoRiesgo,
  type EtiquetaFuente,
} from './formato'

type Pestaña = 'om' | 'met' | 'smn' | 'ow' | 'tt'

interface Props {
  actual: ClimaActual
  horario: ClimaHorario
  nombreCiudad: string
  horasMet: ClimaHoraMet[] | null
  estacionSmnMedicion: EstacionSmnCercana | null
  estacionSmnPronostico: EstacionSmnCercana | null
  ciudadOpenWeather: CiudadOpenWeatherCercana | null
  ciudadTomorrow: CiudadTomorrowCercana | null
  metActualizadoEn: string | null
  generadoEnSmn: string | null
  generadoEnOw: string | null
  generadoEnTt: string | null
}

function EstadoActual({
  actual,
  horario,
  nombreCiudad,
  horasMet,
  estacionSmnMedicion,
  estacionSmnPronostico,
  ciudadOpenWeather,
  ciudadTomorrow,
  metActualizadoEn,
  generadoEnSmn,
  generadoEnOw,
  generadoEnTt,
}: Props) {
  const [pestaña, setPestaña] = useState<Pestaña>('om')
  const horaActualPrefix = actual.time.slice(0, 13)

  const metActual =
    horasMet?.find((h) => h.time.slice(0, 13) === horaActualPrefix) ??
    horasMet?.find((h) => h.time >= actual.time) ??
    null
  const owActual = ciudadOpenWeather?.ciudad.actual ?? null
  const ttActual = ciudadTomorrow?.ciudad.actual ?? null

  const hayMet = metActual !== null
  const haySmn = estacionSmnMedicion !== null
  const hayOw = owActual !== null
  const hayTt = ttActual !== null

  const pestañaDisponible =
    (pestaña === 'met' && hayMet) ||
    (pestaña === 'smn' && haySmn) ||
    (pestaña === 'ow' && hayOw) ||
    (pestaña === 'tt' && hayTt) ||
    pestaña === 'om'
  const pestañaActiva: Pestaña = pestañaDisponible ? pestaña : 'om'

  const indiceActual = indiceHoraActual(horario.time, actual.time)
  const presionHace3h = indiceActual >= 3 ? horario.pressure_msl[indiceActual - 3] : undefined
  const indicesProximas3h = [1, 2, 3]
    .map((offset) => indiceActual + offset)
    .filter((j) => indiceActual >= 0 && j < horario.time.length)
  const riesgosProximas3h = indicesProximas3h.map((j) => riesgoLluviaHora(horario, j))
  const riesgoProximas3h = peorRiesgo(riesgosProximas3h.map((r) => r.color))
  const senalesProximas3h = Math.max(
    0,
    ...riesgosProximas3h.filter((r) => r.color === riesgoProximas3h).map((r) => r.senales),
  )

  const lluviaOpenMeteo = lluviaEnProximas3h(
    actual.time,
    horario.time.map((t, j) => ({ time: t, lluvia: horario.precipitation[j] })),
  )
  const lluviaMet = horasMet ? lluviaEnProximas3h(actual.time, horasMet) : null
  const lluviaSmn = estacionSmnPronostico?.estacion.pronostico
    ? lluviaEnProximas3h(actual.time, estacionSmnPronostico.estacion.pronostico)
    : null
  const lluviaOw = ciudadOpenWeather?.ciudad.horas
    ? lluviaEnProximas3h(actual.time, ciudadOpenWeather.ciudad.horas)
    : null
  const lluviaTt = ciudadTomorrow?.ciudad.horas
    ? lluviaEnProximas3h(actual.time, ciudadTomorrow.ciudad.horas)
    : null

  const fuentes = [
    { nombre: 'Open-Meteo', lluvia: lluviaOpenMeteo },
    { nombre: 'MET Norway', lluvia: lluviaMet },
    { nombre: 'SMN', lluvia: lluviaSmn },
    { nombre: 'OpenWeather', lluvia: lluviaOw },
    { nombre: 'Tomorrow.io', lluvia: lluviaTt },
  ].filter((f): f is { nombre: string; lluvia: boolean } => f.lluvia !== null)
  const comparacion = compararLluviaFuentes(fuentes)

  const infoFuentePorPestaña: Record<Pestaña, { etiqueta: EtiquetaFuente; iso: string } | null> = {
    om: { etiqueta: 'Actualizado', iso: actual.time },
    met: metActualizadoEn ? { etiqueta: 'Emitido', iso: metActualizadoEn } : null,
    smn: estacionSmnMedicion?.estacion.medicion?.fecha
      ? {
          etiqueta: 'Medido',
          iso: `${estacionSmnMedicion.estacion.medicion.fecha}T${estacionSmnMedicion.estacion.medicion.hora}:00`,
        }
      : generadoEnSmn
      ? { etiqueta: 'Consultado', iso: generadoEnSmn }
      : null,
    ow: owActual
      ? { etiqueta: 'Actualizado', iso: owActual.time }
      : generadoEnOw
      ? { etiqueta: 'Consultado', iso: generadoEnOw }
      : null,
    tt: ttActual
      ? { etiqueta: 'Actualizado', iso: ttActual.time }
      : generadoEnTt
      ? { etiqueta: 'Consultado', iso: generadoEnTt }
      : null,
  }
  const infoFuente = infoFuentePorPestaña[pestañaActiva]

  return (
    <section className="rounded-2xl bg-sky-600 text-white p-5 sm:p-8 shadow-md">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-lg sm:text-xl font-semibold truncate">{nombreCiudad}</h2>
        <span className="text-xl" aria-hidden>{actual.is_day ? '☀️' : '🌙'}</span>
      </div>

      <div className="mt-3 rounded-xl bg-white/10 p-2 sm:p-3">
        <p className="text-[10px] sm:text-xs text-sky-100">Riesgo de lluvia (orientativo)</p>
        <div className="mt-1 flex items-center gap-2">
          <span
            className={`inline-block w-3 h-3 rounded-full ${colorCirculoRiesgo(riesgoProximas3h)}`}
            aria-hidden
            title={`Próximas 3 h (${senalesProximas3h} señales)`}
          />
          <span className="text-sm font-semibold">{textoRiesgo(riesgoProximas3h)}</span>
          <span className="text-[10px] sm:text-xs text-sky-100">(próximas 3 h)</span>
        </div>
        {comparacion && <p className="mt-1 text-[10px] sm:text-xs text-sky-100">{textoComparacionFuentes(comparacion)}</p>}
      </div>

      <div className="mt-3 flex gap-0.5 sm:gap-1 text-[10px] sm:text-xs font-medium flex-nowrap sm:flex-wrap">
        <button
          onClick={() => setPestaña('om')}
          className={pestañaActiva === 'om' ? 'flex-1 sm:flex-initial rounded-full bg-white text-sky-700 px-1.5 py-1 sm:px-3 whitespace-nowrap' : 'flex-1 sm:flex-initial rounded-full bg-white/10 px-1.5 py-1 sm:px-3 whitespace-nowrap'}
        >
          <span className="sm:hidden">Open-M</span>
          <span className="hidden sm:inline">Open-Meteo</span>
        </button>
        {hayMet && (
          <button
            onClick={() => setPestaña('met')}
            className={pestañaActiva === 'met' ? 'flex-1 sm:flex-initial rounded-full bg-white text-sky-700 px-1.5 py-1 sm:px-3 whitespace-nowrap' : 'flex-1 sm:flex-initial rounded-full bg-white/10 px-1.5 py-1 sm:px-3 whitespace-nowrap'}
          >
            <span className="sm:hidden">MET</span>
            <span className="hidden sm:inline">MET Norway</span>
          </button>
        )}
        {haySmn && (
          <button
            onClick={() => setPestaña('smn')}
            className={pestañaActiva === 'smn' ? 'flex-1 sm:flex-initial rounded-full bg-white text-sky-700 px-1.5 py-1 sm:px-3 whitespace-nowrap' : 'flex-1 sm:flex-initial rounded-full bg-white/10 px-1.5 py-1 sm:px-3 whitespace-nowrap'}
          >
            SMN
          </button>
        )}
        {hayOw && (
          <button
            onClick={() => setPestaña('ow')}
            className={pestañaActiva === 'ow' ? 'flex-1 sm:flex-initial rounded-full bg-white text-sky-700 px-1.5 py-1 sm:px-3 whitespace-nowrap' : 'flex-1 sm:flex-initial rounded-full bg-white/10 px-1.5 py-1 sm:px-3 whitespace-nowrap'}
          >
            <span className="sm:hidden">OpenW</span>
            <span className="hidden sm:inline">OpenWeather</span>
          </button>
        )}
        {hayTt && (
          <button
            onClick={() => setPestaña('tt')}
            className={pestañaActiva === 'tt' ? 'flex-1 sm:flex-initial rounded-full bg-white text-sky-700 px-1.5 py-1 sm:px-3 whitespace-nowrap' : 'flex-1 sm:flex-initial rounded-full bg-white/10 px-1.5 py-1 sm:px-3 whitespace-nowrap'}
          >
            <span className="sm:hidden">Tomorrow</span>
            <span className="hidden sm:inline">Tomorrow.io</span>
          </button>
        )}
      </div>

      {infoFuente && (
        <p className="mt-1.5 text-[10px] sm:text-xs text-sky-100/90">
          {textoInfoFuente(infoFuente.etiqueta, infoFuente.iso)}
        </p>
      )}

      {pestañaActiva === 'om' && (
        <div className="mt-3">
          <div className="flex items-end gap-3">
            <span className="text-5xl sm:text-6xl" aria-hidden>{iconoClima(actual.weather_code)}</span>
            <span className={`text-6xl sm:text-7xl font-bold leading-none ${colorTextoTemperaturaSobreOscuro(actual.temperature_2m)}`}>
              {Math.round(actual.temperature_2m)}°
            </span>
            <span className={`mb-2 ${colorTextoTemperaturaSobreOscuro(actual.apparent_temperature)}`}>
              Sensación {Math.round(actual.apparent_temperature)}°C
            </span>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-1.5 sm:gap-3">
            <div className="rounded-xl bg-white/10 p-2 sm:p-3">
              <p className="text-[10px] sm:text-xs text-sky-100">Lluvia</p>
              <p className="text-sm sm:text-lg font-semibold">{actual.precipitation} mm</p>
            </div>
            <div className="rounded-xl bg-white/10 p-2 sm:p-3">
              <p className="text-[10px] sm:text-xs text-sky-100">Viento</p>
              <p className={`text-sm sm:text-lg font-semibold ${colorTextoVientoSobreOscuro(actual.wind_speed_10m)}`}>
                {Math.round(actual.wind_speed_10m)} km/h {direccionViento(actual.wind_direction_10m)}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 p-2 sm:p-3">
              <p className="text-[10px] sm:text-xs text-sky-100">Ráfagas</p>
              <p className={`text-sm sm:text-lg font-semibold ${colorTextoVientoSobreOscuro(actual.wind_gusts_10m)}`}>
                {Math.round(actual.wind_gusts_10m)} km/h
              </p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-1.5 sm:gap-3">
            <div className="rounded-xl bg-white/10 p-2 sm:p-3">
              <p className="text-[10px] sm:text-xs text-sky-100">Presión</p>
              <p className="text-sm sm:text-lg font-semibold">
                {Math.round(actual.pressure_msl)} hPa {flechaPresion(actual.pressure_msl, presionHace3h)}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 p-2 sm:p-3">
              <p className="text-[10px] sm:text-xs text-sky-100">Humedad / Rocío</p>
              <p className="text-sm sm:text-lg font-semibold">
                {Math.round(actual.relative_humidity_2m)}%{' '}
                <span className={colorDewPointSobreOscuro(actual.dew_point_2m)}>
                  {Math.round(actual.dew_point_2m)}°
                </span>
              </p>
            </div>
            <div className="rounded-xl bg-white/10 p-2 sm:p-3">
              <p className="text-[10px] sm:text-xs text-sky-100">Nubosidad</p>
              <p className="text-sm sm:text-lg font-semibold">{Math.round(actual.cloud_cover)}%</p>
            </div>
          </div>
        </div>
      )}

      {pestañaActiva === 'met' && metActual && (
        <div className="mt-3">
          <p className="text-[10px] sm:text-xs text-sky-100">
            MET Norway no mide: se muestra el pronóstico de la hora actual
          </p>
          <div className="mt-2 flex items-end gap-3">
            <span className="text-5xl sm:text-6xl" aria-hidden>{iconoMet(metActual.symbolCode)}</span>
            <span className={`text-6xl sm:text-7xl font-bold leading-none ${colorTextoTemperaturaSobreOscuro(metActual.temperatura)}`}>
              {Math.round(metActual.temperatura)}°
            </span>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-1.5 sm:gap-3">
            <div className="rounded-xl bg-white/10 p-2 sm:p-3">
              <p className="text-[10px] sm:text-xs text-sky-100">Lluvia</p>
              <p className="text-sm sm:text-lg font-semibold">{metActual.lluvia} mm</p>
            </div>
            <div className="rounded-xl bg-white/10 p-2 sm:p-3">
              <p className="text-[10px] sm:text-xs text-sky-100">Viento</p>
              <p className={`text-sm sm:text-lg font-semibold ${colorTextoVientoSobreOscuro(metActual.viento)}`}>
                {Math.round(metActual.viento)} km/h {direccionViento(metActual.direccionViento)}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 p-2 sm:p-3">
              <p className="text-[10px] sm:text-xs text-sky-100">Nubosidad</p>
              <p className="text-sm sm:text-lg font-semibold">{Math.round(metActual.nubosidad)}%</p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-1.5 sm:grid-cols-2 sm:gap-3">
            <div className="rounded-xl bg-white/10 p-2 sm:p-3">
              <p className="text-[10px] sm:text-xs text-sky-100">Humedad</p>
              <p className="text-sm sm:text-lg font-semibold">{Math.round(metActual.humedad)}%</p>
            </div>
            <div className="rounded-xl bg-white/10 p-2 sm:p-3">
              <p className="text-[10px] sm:text-xs text-sky-100">Presión</p>
              <p className="text-sm sm:text-lg font-semibold">{Math.round(metActual.presion)} hPa</p>
            </div>
          </div>
        </div>
      )}

      {pestañaActiva === 'smn' && estacionSmnMedicion && (
        <div className="mt-3">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-sm text-sky-100">
              {estacionSmnMedicion.estacion.nombre} · a {Math.round(estacionSmnMedicion.distanciaKm)} km
            </p>
            <span className="text-xl" aria-hidden>{iconoSmn(estacionSmnMedicion.estacion.medicion!.estado)}</span>
          </div>

          <div className="mt-2 flex items-end gap-3">
            <span className="text-5xl sm:text-6xl font-bold leading-none">
              {Math.round(estacionSmnMedicion.estacion.medicion!.temperatura)}°
            </span>
            <span className="mb-2 text-sky-100">{estacionSmnMedicion.estacion.medicion!.estado}</span>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-1.5 sm:gap-3">
            <div className="rounded-xl bg-white/10 p-2 sm:p-3">
              <p className="text-[10px] sm:text-xs text-sky-100">Sensación</p>
              <p className="text-sm sm:text-lg font-semibold">
                {estacionSmnMedicion.estacion.medicion!.sensacionTermica === null
                  ? '-'
                  : `${Math.round(estacionSmnMedicion.estacion.medicion!.sensacionTermica)}°`}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 p-2 sm:p-3">
              <p className="text-[10px] sm:text-xs text-sky-100">Humedad</p>
              <p className="text-sm sm:text-lg font-semibold">{Math.round(estacionSmnMedicion.estacion.medicion!.humedad)}%</p>
            </div>
            <div className="rounded-xl bg-white/10 p-2 sm:p-3">
              <p className="text-[10px] sm:text-xs text-sky-100">Viento</p>
              <p className="text-sm sm:text-lg font-semibold">
                {estacionSmnMedicion.estacion.medicion!.velocidadViento === null
                  ? '-'
                  : `${Math.round(estacionSmnMedicion.estacion.medicion!.velocidadViento)} km/h`}
                {estacionSmnMedicion.estacion.medicion!.direccionViento !== null &&
                  ` ${direccionViento(estacionSmnMedicion.estacion.medicion!.direccionViento)}`}
              </p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-1.5 sm:grid-cols-2 sm:gap-3">
            <div className="rounded-xl bg-white/10 p-2 sm:p-3">
              <p className="text-[10px] sm:text-xs text-sky-100">Presión</p>
              <p className="text-sm sm:text-lg font-semibold">
                {estacionSmnMedicion.estacion.medicion!.presion === null
                  ? '-'
                  : `${Math.round(estacionSmnMedicion.estacion.medicion!.presion)} hPa`}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 p-2 sm:p-3">
              <p className="text-[10px] sm:text-xs text-sky-100">Visibilidad</p>
              <p className="text-sm sm:text-lg font-semibold">
                {estacionSmnMedicion.estacion.medicion!.visibilidad === null
                  ? '-'
                  : `${estacionSmnMedicion.estacion.medicion!.visibilidad} km`}
              </p>
            </div>
          </div>
        </div>
      )}

      {pestañaActiva === 'ow' && owActual && (
        <div className="mt-3">
          <div className="flex items-end gap-3">
            <span className="text-5xl sm:text-6xl" aria-hidden>{iconoOpenWeather(owActual.icono)}</span>
            <span className={`text-6xl sm:text-7xl font-bold leading-none ${colorTextoTemperaturaSobreOscuro(owActual.temperatura)}`}>
              {Math.round(owActual.temperatura)}°
            </span>
            <span className={`mb-2 ${colorTextoTemperaturaSobreOscuro(owActual.sensacion)}`}>
              Sensación {Math.round(owActual.sensacion)}°C
            </span>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-1.5 sm:gap-3">
            <div className="rounded-xl bg-white/10 p-2 sm:p-3">
              <p className="text-[10px] sm:text-xs text-sky-100">Lluvia</p>
              <p className="text-sm sm:text-lg font-semibold">{owActual.lluvia} mm</p>
            </div>
            <div className="rounded-xl bg-white/10 p-2 sm:p-3">
              <p className="text-[10px] sm:text-xs text-sky-100">Viento</p>
              <p className={`text-sm sm:text-lg font-semibold ${colorTextoVientoSobreOscuro(owActual.viento)}`}>
                {Math.round(owActual.viento)} km/h {direccionViento(owActual.direccionViento)}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 p-2 sm:p-3">
              <p className="text-[10px] sm:text-xs text-sky-100">Ráfagas</p>
              <p className={`text-sm sm:text-lg font-semibold ${colorTextoVientoSobreOscuro(owActual.rafagas ?? 0)}`}>
                {owActual.rafagas === null ? '-' : `${Math.round(owActual.rafagas)} km/h`}
              </p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-1.5 sm:gap-3">
            <div className="rounded-xl bg-white/10 p-2 sm:p-3">
              <p className="text-[10px] sm:text-xs text-sky-100">Presión</p>
              <p className="text-sm sm:text-lg font-semibold">{Math.round(owActual.presion)} hPa</p>
            </div>
            <div className="rounded-xl bg-white/10 p-2 sm:p-3">
              <p className="text-[10px] sm:text-xs text-sky-100">Humedad</p>
              <p className="text-sm sm:text-lg font-semibold">{Math.round(owActual.humedad)}%</p>
            </div>
            <div className="rounded-xl bg-white/10 p-2 sm:p-3">
              <p className="text-[10px] sm:text-xs text-sky-100">Nubosidad</p>
              <p className="text-sm sm:text-lg font-semibold">{Math.round(owActual.nubosidad)}%</p>
            </div>
          </div>
        </div>
      )}

      {pestañaActiva === 'tt' && ttActual && (
        <div className="mt-3">
          <div className="flex items-end gap-3">
            <span className="text-5xl sm:text-6xl" aria-hidden>{iconoTomorrow(ttActual.weatherCode)}</span>
            <span className={`text-6xl sm:text-7xl font-bold leading-none ${colorTextoTemperaturaSobreOscuro(ttActual.temperatura)}`}>
              {Math.round(ttActual.temperatura)}°
            </span>
            <span className={`mb-2 ${colorTextoTemperaturaSobreOscuro(ttActual.sensacion)}`}>
              Sensación {Math.round(ttActual.sensacion)}°C
            </span>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-1.5 sm:gap-3">
            <div className="rounded-xl bg-white/10 p-2 sm:p-3">
              <p className="text-[10px] sm:text-xs text-sky-100">Lluvia</p>
              <p className="text-sm sm:text-lg font-semibold">{ttActual.lluvia} mm</p>
            </div>
            <div className="rounded-xl bg-white/10 p-2 sm:p-3">
              <p className="text-[10px] sm:text-xs text-sky-100">Viento</p>
              <p className={`text-sm sm:text-lg font-semibold ${colorTextoVientoSobreOscuro(ttActual.viento)}`}>
                {Math.round(ttActual.viento)} km/h {direccionViento(ttActual.direccionViento)}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 p-2 sm:p-3">
              <p className="text-[10px] sm:text-xs text-sky-100">Ráfagas</p>
              <p className={`text-sm sm:text-lg font-semibold ${colorTextoVientoSobreOscuro(ttActual.rafagas ?? 0)}`}>
                {ttActual.rafagas === null ? '-' : `${Math.round(ttActual.rafagas)} km/h`}
              </p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-1.5 sm:gap-3">
            <div className="rounded-xl bg-white/10 p-2 sm:p-3">
              <p className="text-[10px] sm:text-xs text-sky-100">Presión</p>
              <p className="text-sm sm:text-lg font-semibold">
                {ttActual.presion === null ? '-' : `${Math.round(ttActual.presion)} hPa`}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 p-2 sm:p-3">
              <p className="text-[10px] sm:text-xs text-sky-100">Humedad</p>
              <p className="text-sm sm:text-lg font-semibold">{Math.round(ttActual.humedad)}%</p>
            </div>
            <div className="rounded-xl bg-white/10 p-2 sm:p-3">
              <p className="text-[10px] sm:text-xs text-sky-100">Nubosidad</p>
              <p className="text-sm sm:text-lg font-semibold">{Math.round(ttActual.nubosidad)}%</p>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

export default EstadoActual
