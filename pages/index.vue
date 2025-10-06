<script setup lang="ts">
interface Dispositivo {
  [key: string]: any
  'Identificación: \nID en la base de datos': string
  'Nombre: \nCliente'?: string
  'Cliente'?: string
  'Nombre'?: string
  'Identificación: \nRecinto'?: string
  'Recinto'?: string
  'Referencia'?: string
  cruceRealConLaDBParaNoSoloDependerDelExcel?: any
}

interface UptimeLog {
  _id: string
  totem: string
  timestamp: Date
  createdAt: Date
  status: 'online' | 'offline'
  originalData?: any
}

// Obtener datos del endpoint
const { data: dispositivos, pending, refresh } = await useFetch<Dispositivo[]>('/api/obtener-todos-los-totems')

// Estado para el modal
// Modal y registros
const showModal = ref(false)
const registros = ref<any[]>([])
const loadingRegistros = ref(false)
const selectedDispositivo = ref<Dispositivo | null>(null)
const currentStatus = ref<'online' | 'offline'>('offline')
const lastActivity = ref<Date | null>(null)

// Función para obtener el nombre del dispositivo
function getNombreDispositivo(dispositivo: Dispositivo): string {
  // Priorizar el nombre del cruce real con MongoDB
  const cruceData = dispositivo.cruceRealConLaDBParaNoSoloDependerDelExcel
  if (cruceData && typeof cruceData === 'object' && cruceData !== null) {
    return cruceData.name || 
           cruceData.nombre || 
           cruceData.nombreTotem || 
           dispositivo['Nombre: \nCliente'] || 
           dispositivo['Cliente'] || 
           dispositivo['Nombre'] || 
           dispositivo['Identificación: \nRecinto'] || 
           'Dispositivo sin nombre'
  }
  
  // Si no hay cruce exitoso, usar datos del Excel
  return dispositivo['Nombre: \nCliente'] || 
         dispositivo['Cliente'] || 
         dispositivo['Nombre'] || 
         dispositivo['Identificación: \nRecinto'] || 
         'Dispositivo sin nombre'
}

// Función para obtener información del último registro
function getUltimoRegistro(dispositivo: Dispositivo) {
  const cruceData = dispositivo.cruceRealConLaDBParaNoSoloDependerDelExcel
  if (cruceData && typeof cruceData === 'object' && cruceData.ultimoRegistro) {
    const ultimo = cruceData.ultimoRegistro
    return {
      existe: true,
      fecha: ultimo.createdAt,
      persona: ultimo.additional?.servel?.nombre || ultimo.identification,
      admit: ultimo.admit,
      enclosure: ultimo.enclosureName || 'Sin ubicación'
    }
  }
  return { existe: false }
}

// Función para obtener tiempo desde último registro
function getTiempoUltimoRegistro(dispositivo: Dispositivo): string {
  const ultimoReg = getUltimoRegistro(dispositivo)
  if (!ultimoReg.existe || !ultimoReg.fecha) return 'Sin registros'
  
  const now = new Date()
  const ultimo = new Date(ultimoReg.fecha)
  const diffMs = now.getTime() - ultimo.getTime()
  
  const diffMinutes = Math.floor(diffMs / (1000 * 60))
  const diffHours = Math.floor(diffMinutes / 60)
  const diffDays = Math.floor(diffHours / 24)
  
  if (diffMinutes < 60) return `${diffMinutes} min`
  if (diffHours < 24) return `${diffHours}h`
  return `${diffDays}d`
}

// Verificar si un dispositivo tiene registros
function tieneRegistros(dispositivo: Dispositivo): boolean {
  const ultimoReg = getUltimoRegistro(dispositivo)
  return ultimoReg.existe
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
  
  const hourlyActivity = Array(24).fill(0)
  const now = new Date()
  
  registros.value.forEach(registro => {
    const timestamp = new Date(registro.timestamp || registro.createdAt)
    const hoursAgo = Math.floor((now.getTime() - timestamp.getTime()) / (1000 * 60 * 60))
    
    if (hoursAgo >= 0 && hoursAgo < 24) {
      hourlyActivity[23 - hoursAgo]++
    }
  })
  
  const maxActivity = Math.max(...hourlyActivity, 1)
  
  return hourlyActivity.map(count => ({
    height: Math.max((count / maxActivity) * 100, count > 0 ? 20 : 0),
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

// Función para obtener estado del dispositivo
function getEstadoDispositivo(dispositivo: Dispositivo): { status: 'success' | 'error' | 'warning', text: string } {
  const cruce = dispositivo.cruceRealConLaDBParaNoSoloDependerDelExcel
  
  if (typeof cruce === 'string' && cruce.startsWith('ERROR')) {
    return { status: 'error', text: 'Error en DB' }
  } else if (cruce && typeof cruce === 'object') {
    return { status: 'success', text: 'Conectado' }
  } else if (cruce === null) {
    return { status: 'warning', text: 'No encontrado' }
  }
  return { status: 'warning', text: 'Desconocido' }
}

// Función para obtener tiempo transcurrido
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

// Función para abrir modal con logs
async function abrirModal(dispositivo: Dispositivo) {
  selectedDispositivo.value = dispositivo
  showModal.value = true
  loadingRegistros.value = true
  registros.value = []
  
  const id = dispositivo['Identificación: \nID en la base de datos']
  
  console.log('🔍 Abriendo modal para dispositivo:', {
    nombre: getNombreDispositivo(dispositivo),
    id: id,
    tipoId: typeof id,
    longitudId: id?.length
  })
  
  if (!id || id.trim() === '') {
    console.error('❌ ID vacío o inválido')
    registros.value = []
    loadingRegistros.value = false
    return
  }
  
  try {
    console.log('📡 Haciendo request a /api/uptime con ID:', id)
    
    const response = await $fetch('/api/uptime', {
      method: 'GET',
      query: {
        id: id.toString().trim(),
        limit: 5
      }
    })
    
    console.log('✅ Respuesta recibida:', response)
    registros.value = response?.data || []
    
  } catch (error) {
    console.error('❌ Error obteniendo logs:', error)
    console.error('❌ Detalles del error:', {
      message: error.message,
      statusCode: error.statusCode,
      url: error.url || 'No URL disponible'
    })
    registros.value = []
  } finally {
    loadingRegistros.value = false
  }
}

// Auto-refresh cada 30 segundos
let refreshInterval: NodeJS.Timeout | null = null

onMounted(() => {
  refreshInterval = setInterval(() => {
    refresh()
  }, 30000) // 30 segundos
})

onUnmounted(() => {
  if (refreshInterval) {
    clearInterval(refreshInterval)
  }
})
</script>

<template>
  <div class="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100">
    <!-- Header principal -->
    <div class="relative overflow-hidden bg-white shadow-sm border-b border-slate-200">
      <div class="absolute inset-0 bg-gradient-to-r from-blue-600/5 to-indigo-600/5"></div>
      <div class="relative px-6 py-8 sm:px-8">
                  <div class="flex items-center gap-4">
            <div class="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg">
              <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
              </svg>
            </div>
            <div>
              <h1 class="text-3xl font-bold text-slate-900">Dashboard Principal</h1>
              <p class="text-slate-600 mt-1">Monitoreo de dispositivos en tiempo real</p>
            </div>
          </div>
          
          <!-- Navegación y botón de refresh -->
          <div class="flex items-center gap-4">
            <!-- Botones de navegación -->
            <div class="flex items-center gap-2 bg-white/50 rounded-lg p-1">
              <NuxtLink 
                to="/"
                class="px-3 py-2 text-sm font-medium rounded-md transition-colors bg-blue-600 text-white"
              >
                Todos los dispositivos
              </NuxtLink>
              <NuxtLink 
                to="/pen"
                class="px-3 py-2 text-sm font-medium rounded-md transition-colors text-slate-600 hover:text-slate-900 hover:bg-white/50"
              >
                Solo PEN
              </NuxtLink>
            </div>
            
            <!-- Botón de refresh -->
            <button 
              @click="refresh()" 
              :disabled="pending"
              class="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
            >
              <svg class="h-4 w-4" :class="{ 'animate-spin': pending }" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Actualizar
            </button>
          </div>
        
        <!-- Estadísticas -->
        <div class="mt-6 grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div class="bg-white/50 rounded-lg p-4">
            <div class="text-2xl font-bold text-slate-900">{{ dispositivos?.length || 0 }}</div>
            <div class="text-sm text-slate-600">Total dispositivos</div>
          </div>
          <div class="bg-green-50 rounded-lg p-4">
            <div class="text-2xl font-bold text-green-600">
              {{ dispositivos?.filter(d => getEstadoDispositivo(d).status === 'success').length || 0 }}
            </div>
            <div class="text-sm text-green-700">Conectados</div>
          </div>
          <div class="bg-red-50 rounded-lg p-4">
            <div class="text-2xl font-bold text-red-600">
              {{ dispositivos?.filter(d => getEstadoDispositivo(d).status === 'error').length || 0 }}
            </div>
            <div class="text-sm text-red-700">Con errores</div>
          </div>
          <div class="bg-yellow-50 rounded-lg p-4">
            <div class="text-2xl font-bold text-yellow-600">
              {{ dispositivos?.filter(d => getEstadoDispositivo(d).status === 'warning').length || 0 }}
            </div>
            <div class="text-sm text-yellow-700">Advertencias</div>
          </div>
        </div>
        
        <!-- Última actualización -->
        <div class="mt-4 text-sm text-slate-600">
          Última actualización: {{ new Date().toLocaleTimeString('es-ES') }}
          <span v-if="pending" class="ml-2 text-blue-600">• Actualizando...</span>
        </div>
      </div>
    </div>

    <!-- Contenido principal -->
    <div class="px-6 py-8 sm:px-8">
      <!-- Loading state -->
      <div v-if="pending && !dispositivos" class="flex items-center justify-center py-16">
        <div class="text-center">
          <div class="relative">
            <div class="h-16 w-16 rounded-full border-4 border-blue-200 mx-auto"></div>
            <div class="absolute inset-0 h-16 w-16 rounded-full border-t-4 border-blue-600 animate-spin mx-auto"></div>
          </div>
          <p class="mt-4 text-slate-600 font-medium">Cargando dispositivos...</p>
        </div>
      </div>

      <!-- Empty state -->
      <div v-else-if="!dispositivos || dispositivos.length === 0" class="flex items-center justify-center py-16">
        <div class="text-center">
          <div class="mx-auto h-24 w-24 text-slate-300">
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" class="w-full h-full">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          </div>
          <h3 class="mt-4 text-lg font-medium text-slate-900">Sin dispositivos</h3>
          <p class="mt-2 text-slate-500">No se encontraron dispositivos en el sistema.</p>
        </div>
      </div>

      <!-- Grid de tarjetas -->
      <div v-else class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <div
          v-for="(dispositivo, idx) in dispositivos"
          :key="dispositivo['Identificación: \nID en la base de datos'] || idx"
          class="group relative overflow-hidden rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 border hover:border-blue-300 hover:-translate-y-1 cursor-pointer"
          :class="tieneRegistros(dispositivo) 
            ? 'bg-white border-slate-200' 
            : 'bg-gray-100 border-gray-300 opacity-75'"
          @click="abrirModal(dispositivo)"
        >
          <!-- Indicador de estado -->
          <div class="absolute top-4 right-4">
            <div 
              class="flex h-3 w-3 rounded-full" 
              :class="{
                'bg-green-500': getEstadoDispositivo(dispositivo).status === 'success',
                'bg-red-500': getEstadoDispositivo(dispositivo).status === 'error',
                'bg-yellow-500': getEstadoDispositivo(dispositivo).status === 'warning'
              }"
            >
              <span 
                v-if="getEstadoDispositivo(dispositivo).status === 'success'"
                class="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"
              ></span>
            </div>
          </div>

          <!-- Icono del dispositivo -->
          <div class="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg mb-4 group-hover:scale-110 transition-transform duration-300">
            <svg class="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          </div>

          <!-- Nombre del dispositivo -->
          <div class="mb-4">
            <h3 class="text-xl font-bold text-slate-900 group-hover:text-blue-600 transition-colors line-clamp-2">
              {{ getNombreDispositivo(dispositivo) }}
            </h3>
            <p class="text-sm text-slate-500 mt-1">ID: {{ dispositivo['Identificación: \nID en la base de datos'] }}</p>
          </div>

          <!-- Estado -->
          <div class="mb-4">
            <span 
              class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium"
              :class="{
                'bg-green-50 text-green-700 border border-green-200': getEstadoDispositivo(dispositivo).status === 'success',
                'bg-red-50 text-red-700 border border-red-200': getEstadoDispositivo(dispositivo).status === 'error',
                'bg-yellow-50 text-yellow-700 border border-yellow-200': getEstadoDispositivo(dispositivo).status === 'warning'
              }"
            >
              <svg class="h-3 w-3" fill="currentColor" viewBox="0 0 20 20">
                <path v-if="getEstadoDispositivo(dispositivo).status === 'success'" fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
                <path v-else-if="getEstadoDispositivo(dispositivo).status === 'error'" fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clip-rule="evenodd" />
                <path v-else fill-rule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clip-rule="evenodd" />
              </svg>
              {{ getEstadoDispositivo(dispositivo).text }}
            </span>
          </div>

          <!-- Información adicional -->
          <div class="space-y-3">
            <div class="flex items-start gap-3" v-if="dispositivo['Recinto']">
              <div class="flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 mt-0.5">
                <svg class="h-3 w-3 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <div class="flex-1 min-w-0">
                <p class="text-xs font-medium text-slate-600">Recinto</p>
                <p class="text-sm text-slate-900 truncate">{{ dispositivo['Recinto'] }}</p>
              </div>
            </div>

            <div class="flex items-start gap-3" v-if="dispositivo['Referencia']">
              <div class="flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 mt-0.5">
                <svg class="h-3 w-3 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                </svg>
              </div>
              <div class="flex-1 min-w-0">
                <p class="text-xs font-medium text-slate-600">Referencia</p>
                <p class="text-sm text-slate-900 truncate">{{ dispositivo['Referencia'] }}</p>
              </div>
            </div>
          </div>

          <!-- Hover indicator -->
          <div class="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-blue-500 to-indigo-600 transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300"></div>
        </div>
      </div>
    </div>

    <!-- Modal de logs (formato completo como pen.vue) -->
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
                  {{ getNombreDispositivo(selectedDispositivo || {}) }} - Historial de actividad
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
            <!-- Loading state -->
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
                  <div class="absolute inset-x-0 top-1/2 h-0.5 bg-gray-200"></div>
                  
                  <div class="relative flex justify-between items-center h-8 px-4">
                    <div
                      v-for="(registro, index) in registros.slice().reverse().slice(0, 10)"
                      :key="registro._id || index"
                      class="relative flex flex-col items-center group"
                    >
                      <div
                        class="relative z-10 w-4 h-4 rounded-full border-2 border-white shadow-lg transition-transform hover:scale-125"
                        :class="registro.status === 'online' ? 'bg-green-500' : 'bg-red-500'"
                      >
                        <div v-if="registro.status === 'online'" class="absolute inset-0 rounded-full bg-green-400 animate-ping"></div>
                      </div>
                      
                      <div class="absolute bottom-8 left-1/2 transform -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-black text-white text-xs rounded-lg px-3 py-2 whitespace-nowrap z-20 pointer-events-none">
                        <div class="font-medium">
                          {{ registro.status === 'online' ? '🟢 Actividad detectada' : '🔴 Sin actividad' }}
                        </div>
                        <div class="text-gray-300">
                          {{ new Date(registro.timestamp || registro.createdAt).toLocaleString('es-ES') }}
                        </div>
                        <div class="absolute top-full left-1/2 transform -translate-x-1/2">
                          <div class="border-4 border-transparent border-t-black"></div>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  <div class="flex justify-between text-xs text-gray-500 mt-3">
                    <span>Más antiguo</span>
                    <span>Más reciente</span>
                  </div>
                </div>

                <div v-else class="text-center text-gray-400 text-sm py-8">
                  No hay datos de señal disponibles
                </div>
              </div>

              <!-- ESTADÍSTICAS RESUMIDAS -->
              <div class="px-6 py-4 bg-white border-b border-gray-100" v-if="registros.length > 0">
                <div class="grid grid-cols-3 gap-4 text-center">
                  <div class="rounded-lg p-4" :class="currentStatus === 'online' ? 'bg-green-50' : 'bg-red-50'">
                    <div class="text-2xl">
                      {{ currentStatus === 'online' ? '🟢' : '🔴' }}
                    </div>
                    <div class="text-xs font-medium" :class="currentStatus === 'online' ? 'text-green-700' : 'text-red-700'">
                      {{ currentStatus === 'online' ? 'En línea' : 'Desconectado' }}
                    </div>
                  </div>
                  
                  <div class="bg-blue-50 rounded-lg p-4">
                    <div class="text-lg font-bold text-blue-600">
                      {{ getTimeSinceLastActivity() }}
                    </div>
                    <div class="text-xs text-blue-700">Desde última actividad</div>
                  </div>
                  
                  <div class="bg-purple-50 rounded-lg p-4">
                    <div class="text-2xl font-bold text-purple-600">
                      {{ registros.filter(r => r.status === 'online').length }}
                    </div>
                    <div class="text-xs text-purple-700">Actividades registradas</div>
                  </div>
                </div>
                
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

              <!-- LISTA DETALLADA -->
              <div class="p-6">
                <h5 class="text-sm font-medium text-gray-900 mb-4">Historial detallado</h5>
                
                <div v-if="registros.length === 0" class="text-center py-12">
                  <div class="mx-auto h-16 w-16 text-gray-300 mb-4">
                    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" class="w-full h-full">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                  </div>
                  <p class="text-gray-500">No hay registros de uptime disponibles</p>
                </div>

                <div v-else class="space-y-3 max-h-60 overflow-y-auto">
                  <div
                    v-for="(registro, index) in registros"
                    :key="registro._id || index"
                    class="flex items-center gap-4 p-4 rounded-xl border border-gray-200 hover:bg-gray-50 transition-colors"
                  >
                    <div class="flex-shrink-0">
                      <div v-if="registro.status === 'online'" class="flex h-3 w-3">
                        <span class="animate-ping absolute inline-flex h-3 w-3 rounded-full bg-green-400 opacity-75"></span>
                        <span class="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
                      </div>
                      <div v-else class="h-3 w-3 rounded-full bg-red-500"></div>
                    </div>

                    <div class="flex-1 min-w-0">
                      <div class="flex items-center gap-3">
                        <span
                          class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                          :class="registro.status === 'online' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'"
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