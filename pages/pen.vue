<script setup lang="ts">
const config = useRuntimeConfig()
const apiUrl = config.public.sheetDbUrl

interface Row {
  [key: string]: string
}

const { data: sheetData, pending } = await useFetch<Row[]>(apiUrl)
// 👇 CAMBIADO: usar el endpoint correcto
const { data: mongoData } = await useFetch<any>("/api/obtener-todos-los-totems")

const mongoIds = computed(() => {
  // 👇 CAMBIADO: ajustar para tu estructura de datos
  if (!mongoData.value || !Array.isArray(mongoData.value)) return []
  return mongoData.value
    .filter(t => t && t['Identificación: \nID en la base de datos'])
    .map(t => String(t['Identificación: \nID en la base de datos']))
})

const rows = computed(() => {
  const penRows = (sheetData.value || []).filter(r => r["Identificación: \nCliente"] === "PEN")
  return penRows.filter(r => mongoIds.value.includes(String(r["Identificación: \nID en la base de datos"]))).map(r => {
    // Buscar el tótem en mongoData y agregar el nombre real
    const mongoTotem = (mongoData.value || []).find((t: any) => 
      String(t['Identificación: \nID en la base de datos']) === String(r["Identificación: \nID en la base de datos"])
    )
    return {
      ...r,
      nombreMongo: mongoTotem?.cruceRealConLaDBParaNoSoloDependerDelExcel?.nombre || 
                   mongoTotem?.cruceRealConLaDBParaNoSoloDependerDelExcel?.nombreTotem || 
                   mongoTotem?.cruceRealConLaDBParaNoSoloDependerDelExcel?.name || 
                   ''
    } as typeof r & { nombreMongo: string }
  })
})

const columns = computed(() =>
  rows.value.length > 0 ? Object.keys(rows.value[0]) : []
)
const loading = pending

// Modal y registros
import { ref } from 'vue'
const showModal = ref(false)
const registros = ref<any[]>([])
const loadingRegistros = ref(false)
const selectedTotem = ref<Row | null>(null)
const currentStatus = ref<'online' | 'offline'>('offline')
const lastActivity = ref<Date | null>(null)

// Función helper para tiempo transcurrido
function getTimeAgo(date: string | Date): string {
  const now = new Date()
  const past = new Date(date)
  const diffMs = now.getTime() - past.getTime()
  
  const diffSeconds = Math.floor(diffMs / 1000)
  const diffMinutes = Math.floor(diffSeconds / 60)
  const diffHours = Math.floor(diffMinutes / 60)
  const diffDays = Math.floor(diffHours / 24)
  
  if (diffSeconds < 60) return `${diffSeconds} segundos`
  if (diffMinutes < 60) return `${diffMinutes} minutos`
  if (diffHours < 24) return `${diffHours} horas`
  return `${diffDays} días`
}

// Reemplaza la función openModal en tu componente

async function openModal(row: Row) {
  selectedTotem.value = row
  showModal.value = true
  loadingRegistros.value = true
  registros.value = []
  
  const id = row['Identificación: \nID en la base de datos']
  
  console.log('🔍 Abriendo modal para tótem:', id)
  
  if (!id || id.trim() === '') {
    console.warn('⚠️ ID vacío o inválido')
    loadingRegistros.value = false
    return
  }
  
  try {
    // ✅ CAMBIAR ESTA URL - Usar tu API existente
    const url = `/api/obtener-todos-los-totems?totemId=${encodeURIComponent(id.trim())}&includeUptime=true&limit=100&dias=7`
    
    console.log('📡 Llamando a:', url)
    
    const response = await fetch(url)
    const data = await response.json()
    
    console.log('📦 Respuesta recibida:', data)
    
    if (data.success) {
      registros.value = data.data || []
      currentStatus.value = data.currentStatus || 'offline'
      lastActivity.value = data.lastActivity ? new Date(data.lastActivity) : null
      
      console.log('✅ Datos cargados:', {
        totalRegistros: registros.value.length,
        estado: currentStatus.value,
        ultimaActividad: lastActivity.value
      })
    } else {
      console.error('❌ Error en respuesta:', data.error)
      registros.value = []
    }
    
  } catch (error) {
    console.error('❌ Error al cargar uptime:', error)
    registros.value = []
    
  } finally {
    loadingRegistros.value = false
  }
}

// Calcular porcentaje de tiempo online
function getOnlinePercentage(): number {
  if (registros.value.length === 0) return 0
  
  const onlineCount = registros.value.filter(r => r.status === 'online').length
  return (onlineCount / registros.value.length) * 100
}

// Obtener último estado registrado
function getLastStatus(): string {
  return currentStatus.value
}

// Generar barras de actividad por horas (últimas 24h)
function getActivityBars(): { height: number; count: number }[] {
  if (registros.value.length === 0) {
    return Array(24).fill({ height: 0, count: 0 })
  }
  
  // Crear array de 24 horas
  const hourlyActivity = Array(24).fill(0)
  const now = new Date()
  
  // Contar registros por hora
  registros.value.forEach(registro => {
    const timestamp = new Date(registro.timestamp || registro.createdAt)
    const hoursAgo = Math.floor((now.getTime() - timestamp.getTime()) / (1000 * 60 * 60))
    
    if (hoursAgo >= 0 && hoursAgo < 24) {
      hourlyActivity[23 - hoursAgo]++ // Invertir para mostrar más reciente a la derecha
    }
  })
  
  // Encontrar el máximo para normalizar las alturas
  const maxActivity = Math.max(...hourlyActivity, 1)
  
  // Convertir a formato para el template
  return hourlyActivity.map(count => ({
    height: Math.max((count / maxActivity) * 100, count > 0 ? 20 : 0), // Mínimo 20% si hay actividad
    count
  }))
}

// Función para obtener la última actividad de forma legible
function getLastActivityText(): string {
  if (!lastActivity.value) return 'Sin actividad registrada'
  
  return `Última actividad: ${getTimeAgo(lastActivity.value)}`
}

// Función para obtener el tiempo desde la última actividad
function getTimeSinceLastActivity(): string {
  if (!lastActivity.value) return 'N/A'
  
  const now = new Date()
  const diff = now.getTime() - lastActivity.value.getTime()
  const minutes = Math.floor(diff / (1000 * 60))
  
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ${minutes % 60}min`
  const days = Math.floor(hours / 24)
  return `${days}d ${hours % 24}h`
}
</script>

<template>
  <div class="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100">
    <!-- Header mejorado -->
    <div class="relative overflow-hidden bg-white shadow-sm border-b border-slate-200">
      <div class="absolute inset-0 bg-gradient-to-r from-blue-600/5 to-indigo-600/5"></div>
      <div class="relative px-6 py-8 sm:px-8">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-4">
            <div class="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg">
              <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <div>
              <h1 class="text-3xl font-bold text-slate-900">Panel de Monitoreo</h1>
              <p class="text-slate-600 mt-1">Clientes PEN - Estado de Tótems</p>
            </div>
          </div>
          
          <!-- Navegación entre páginas -->
          <div class="flex items-center gap-4">
            <div class="flex items-center gap-2 bg-white/50 rounded-lg p-1">
              <NuxtLink 
                to="/"
                class="px-3 py-2 text-sm font-medium rounded-md transition-colors text-slate-600 hover:text-slate-900 hover:bg-white/50"
              >
                Todos los dispositivos
              </NuxtLink>
              <NuxtLink 
                to="/pen"
                class="px-3 py-2 text-sm font-medium rounded-md transition-colors bg-blue-600 text-white"
              >
                Solo PEN
              </NuxtLink>
            </div>
          </div>
        </div>
        <div class="mt-6 flex items-center gap-4">
          <div class="flex items-center gap-2 text-sm text-slate-600">
            <div class="h-2 w-2 rounded-full bg-green-500"></div>
            <span>{{ rows.length }} tótems activos</span>
          </div>
          <div class="text-sm text-slate-400">•</div>
          <div class="text-sm text-slate-600">
            Última actualización: {{ new Date().toLocaleTimeString('es-ES') }}
          </div>
        </div>
      </div>
    </div>

    <!-- Contenido principal -->
    <div class="px-6 py-8 sm:px-8">
      <!-- Loading state mejorado -->
      <div v-if="loading" class="flex items-center justify-center py-16">
        <div class="text-center">
          <div class="relative">
            <div class="h-16 w-16 rounded-full border-4 border-blue-200 mx-auto"></div>
            <div class="absolute inset-0 h-16 w-16 rounded-full border-t-4 border-blue-600 animate-spin mx-auto"></div>
          </div>
          <p class="mt-4 text-slate-600 font-medium">Cargando información de tótems...</p>
        </div>
      </div>

      <!-- Empty state mejorado -->
      <div v-else-if="rows.length === 0" class="flex items-center justify-center py-16">
        <div class="text-center">
          <div class="mx-auto h-24 w-24 text-slate-300">
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" class="w-full h-full">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          </div>
          <h3 class="mt-4 text-lg font-medium text-slate-900">Sin tótems disponibles</h3>
          <p class="mt-2 text-slate-500">No se encontraron clientes PEN en la base de datos MongoDB.</p>
        </div>
      </div>

      <!-- Grid de tarjetas mejorado -->
      <div v-else class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <div
          v-for="(row, idx) in rows"
          :key="row['Identificación: \nID en la base de datos'] || idx"
          class="group relative overflow-hidden rounded-2xl bg-white p-6 shadow-sm hover:shadow-xl transition-all duration-300 border border-slate-200 hover:border-blue-300 hover:-translate-y-1 cursor-pointer"
          @click="openModal(row)"
        >
          <!-- Indicador de estado -->
          <div class="absolute top-4 right-4">
            <div class="flex h-3 w-3">
              <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
              <span class="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
            </div>
          </div>

          <!-- Icono del tótem -->
          <div class="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg mb-4 group-hover:scale-110 transition-transform duration-300">
            <svg class="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          </div>

          <!-- Nombre del tótem -->
          <div class="mb-4">
            <h3 class="text-xl font-bold text-slate-900 group-hover:text-blue-600 transition-colors line-clamp-2">
              {{ row.nombreMongo || row['Nombre: \nCliente'] || row['Cliente'] || row['Nombre'] || row['Identificación: \nRecinto'] || row['ID en Tailscale'] || 'Sin nombre' }}
            </h3>
            <p class="text-sm text-slate-500 mt-1">ID: {{ row['Identificación: \nID en la base de datos'] }}</p>
          </div>

          <!-- Estado activo -->
          <div class="mb-4">
            <span class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium bg-green-50 text-green-700 border border-green-200">
              <svg class="h-3 w-3" fill="currentColor" viewBox="0 0 20 20">
                <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
              </svg>
              Activo
            </span>
          </div>

          <!-- Información adicional -->
          <div class="space-y-3">
            <div class="flex items-start gap-3">
              <div class="flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 mt-0.5">
                <svg class="h-3 w-3 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <div class="flex-1 min-w-0">
                <p class="text-xs font-medium text-slate-600">Recinto</p>
                <p class="text-sm text-slate-900 truncate">{{ row['Recinto'] || 'Sin recinto' }}</p>
              </div>
            </div>

            <div class="flex items-start gap-3">
              <div class="flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 mt-0.5">
                <svg class="h-3 w-3 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                </svg>
              </div>
              <div class="flex-1 min-w-0">
                <p class="text-xs font-medium text-slate-600">Referencia</p>
                <p class="text-sm text-slate-900 truncate">{{ row['Referencia'] || 'Sin referencia' }}</p>
              </div>
            </div>
          </div>

          <!-- Hover indicator -->
          <div class="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-blue-500 to-indigo-600 transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300"></div>
        </div>
      </div>
    </div>

    <!-- Modal de Uptime con línea de señal -->
    <teleport to="body">
      <div
        v-if="showModal"
        class="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50"
        @click.self="showModal = false"
      >
        <div class="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden">
          <!-- Header del modal -->
          <div class="px-6 py-4 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-indigo-50">
            <div class="flex items-center justify-between">
              <div>
                <h3 class="text-xl font-semibold text-gray-900">Monitor de Actividad</h3>
                <p class="text-sm text-gray-600 mt-1">
                  {{ selectedTotem?.nombreMongo || 'Tótem' }} - Historial de actividad
                </p>
              </div>
              <button
                @click="showModal = false"
                class="p-2 hover:bg-white/50 rounded-full transition-colors"
              >
                <svg class="w-5 h-5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          <div class="overflow-y-auto max-h-[calc(90vh-8rem)]">
            <!-- Loading state para toda la sección -->
            <div v-if="loadingRegistros" class="flex items-center justify-center py-16">
              <div class="text-center">
                <div class="relative">
                  <div class="h-12 w-12 rounded-full border-4 border-blue-200 mx-auto"></div>
                  <div class="absolute inset-0 h-12 w-12 rounded-full border-t-4 border-blue-600 animate-spin mx-auto"></div>
                </div>
                <p class="mt-3 text-gray-600">Cargando datos de monitoreo...</p>
              </div>
            </div>

            <template v-else>
              <!-- LÍNEA DE SEÑAL TEMPORAL -->
              <div class="px-6 py-4 bg-gradient-to-r from-slate-50 to-slate-100 border-b border-gray-200">
                <div class="mb-4">
                  <h4 class="text-sm font-semibold text-gray-900 mb-2">Línea de Actividad - Últimos registros</h4>
                  <div class="text-xs text-gray-600">Verde: Actividad detectada | Rojo: Sin actividad</div>
                </div>
                
                <!-- Timeline visual -->
                <div class="relative" v-if="registros.length > 0">
                  <!-- Línea base -->
                  <div class="absolute inset-x-0 top-1/2 h-0.5 bg-gray-200"></div>
                  
                  <!-- Puntos de estado -->
                  <div class="relative flex justify-between items-center h-8 px-4">
                    <div
                      v-for="(registro, index) in registros.slice().reverse().slice(0, 10)"
                      :key="registro._id || index"
                      class="relative flex flex-col items-center group"
                    >
                      <!-- Punto de estado -->
                      <div
                        class="relative z-10 w-4 h-4 rounded-full border-2 border-white shadow-lg transition-transform hover:scale-125"
                        :class="registro.status === 'online' 
                          ? 'bg-green-500' 
                          : 'bg-red-500'"
                      >
                        <div v-if="registro.status === 'online'" class="absolute inset-0 rounded-full bg-green-400 animate-ping"></div>
                      </div>
                      
                      <!-- Tooltip en hover -->
                      <div class="absolute bottom-8 left-1/2 transform -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-black text-white text-xs rounded-lg px-3 py-2 whitespace-nowrap z-20 pointer-events-none">
                        <div class="font-medium">
                          {{ registro.status === 'online' ? '🟢 Actividad detectada' : '🔴 Sin actividad' }}
                        </div>
                        <div class="text-gray-300">
                          {{ new Date(registro.timestamp || registro.createdAt).toLocaleString('es-ES') }}
                        </div>
                        <div v-if="registro.originalData" class="text-gray-400 text-xs mt-1">
                          {{ registro.originalData.establishment ? 'Configuración' : registro.originalData.reason || 'Actividad' }}
                        </div>
                        <!-- Flecha del tooltip -->
                        <div class="absolute top-full left-1/2 transform -translate-x-1/2">
                          <div class="border-4 border-transparent border-t-black"></div>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  <!-- Etiquetas de tiempo -->
                  <div class="flex justify-between text-xs text-gray-500 mt-3">
                    <span>Más antiguo</span>
                    <span>Más reciente</span>
                  </div>
                </div>

                <!-- Estado vacío para la línea de señal -->
                <div v-else class="text-center text-gray-400 text-sm py-8">
                  No hay datos de señal disponibles
                </div>
              </div>

              <!-- ESTADÍSTICAS RESUMIDAS -->
              <div class="px-6 py-4 bg-white border-b border-gray-100" v-if="registros.length > 0">
                <div class="grid grid-cols-3 gap-4 text-center">
                  <!-- Estado actual -->
                  <div class="rounded-lg p-4" :class="currentStatus === 'online' ? 'bg-green-50' : 'bg-red-50'">
                    <div class="text-2xl">
                      {{ currentStatus === 'online' ? '🟢' : '🔴' }}
                    </div>
                    <div class="text-xs font-medium" :class="currentStatus === 'online' ? 'text-green-700' : 'text-red-700'">
                      {{ currentStatus === 'online' ? 'En línea' : 'Desconectado' }}
                    </div>
                  </div>
                  
                  <!-- Tiempo desde última actividad -->
                  <div class="bg-blue-50 rounded-lg p-4">
                    <div class="text-lg font-bold text-blue-600">
                      {{ getTimeSinceLastActivity() }}
                    </div>
                    <div class="text-xs text-blue-700">Desde última actividad</div>
                  </div>
                  
                  <!-- Total de actividades -->
                  <div class="bg-purple-50 rounded-lg p-4">
                    <div class="text-2xl font-bold text-purple-600">
                      {{ registros.filter(r => r.status === 'online').length }}
                    </div>
                    <div class="text-xs text-purple-700">Actividades registradas</div>
                  </div>
                </div>
                
                <!-- Texto de última actividad -->
                <div class="mt-3 text-center">
                  <p class="text-xs text-gray-600">
                    {{ getLastActivityText() }}
                  </p>
                </div>
              </div>

              <!-- GRÁFICO DE ACTIVIDAD -->
              <div class="px-6 py-4 bg-white border-b border-gray-100" v-if="registros.length > 0">
                <h5 class="text-sm font-medium text-gray-900 mb-3">Distribución de actividad</h5>
                <div class="flex items-end gap-1 h-16 bg-gray-50 rounded-lg p-2">
                  <div
                    v-for="(bar, index) in getActivityBars()"
                    :key="index"
                    class="flex-1 bg-gradient-to-t from-blue-500 to-blue-300 rounded-t-sm transition-all hover:from-blue-600 hover:to-blue-400"
                    :style="{ height: `${bar.height}%` }"
                    :title="`${bar.count} registros`"
                  ></div>
                </div>
                <div class="text-xs text-gray-400 mt-2 text-center">
                  Últimas {{ getActivityBars().length }} unidades de tiempo
                </div>
              </div>

              <!-- LISTA DETALLADA DE REGISTROS -->
              <div class="p-6">
                <h5 class="text-sm font-medium text-gray-900 mb-4">Historial detallado</h5>
                
                <!-- Sin datos en la lista -->
                <div v-if="registros.length === 0" class="text-center py-12">
                  <div class="mx-auto h-16 w-16 text-gray-300 mb-4">
                    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" class="w-full h-full">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                  </div>
                  <p class="text-gray-500">No hay registros de uptime disponibles</p>
                </div>

                <!-- Lista de registros -->
                <div v-else class="space-y-3 max-h-60 overflow-y-auto">
                  <div
                    v-for="(registro, index) in registros"
                    :key="registro._id || index"
                    class="flex items-center gap-4 p-4 rounded-xl border border-gray-200 hover:bg-gray-50 transition-colors"
                  >
                    <!-- Indicador de estado -->
                    <div class="flex-shrink-0">
                      <div
                        v-if="registro.status === 'online'"
                        class="flex h-3 w-3"
                      >
                        <span class="animate-ping absolute inline-flex h-3 w-3 rounded-full bg-green-400 opacity-75"></span>
                        <span class="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
                      </div>
                      <div
                        v-else
                        class="h-3 w-3 rounded-full bg-red-500"
                      ></div>
                    </div>

                    <!-- Información del estado -->
                    <div class="flex-1 min-w-0">
                      <div class="flex items-center gap-3">
                        <span
                          class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                          :class="registro.status === 'online' 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-red-100 text-red-800'"
                        >
                          {{ registro.status === 'online' ? 'Actividad' : 'Sin actividad' }}
                        </span>
                        <span class="text-sm font-medium text-gray-900">
                          {{ new Date(registro.timestamp || registro.createdAt).toLocaleString('es-ES') }}
                        </span>
                      </div>
                      <p class="text-xs text-gray-500 mt-1">
                        Hace {{ getTimeAgo(registro.timestamp || registro.createdAt) }}
                      </p>
                    </div>

                    <!-- Número de registro -->
                    <div class="flex-shrink-0 text-right">
                      <p class="text-xs text-gray-400">
                        #{{ registros.length - index }}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </template>
          </div>

          <!-- Footer del modal -->
          <div class="px-6 py-4 bg-gray-50 border-t border-gray-200">
            <div class="flex justify-between items-center">
              <p class="text-sm text-gray-600" v-if="!loadingRegistros">
                <span v-if="registros.length > 0">
                  Mostrando {{ registros.length }} registros
                </span>
                <span v-else>
                  Sin datos disponibles
                </span>
              </p>
              <button
                @click="showModal = false"
                class="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      </div>
    </teleport>
  </div>
</template>