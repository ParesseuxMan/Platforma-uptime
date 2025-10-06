import { ObjectId } from "mongodb"
import Totem from "../models/Totem"
import Registration from "../models/Registration"

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const { totemId, includeUptime, limit = '100', dias = '7' } = query
  
  // 📊 Si se pide uptime de un tótem específico
  if (totemId && includeUptime) {
    console.log('📊 Petición de uptime para tótem:', totemId)
    
    try {
      // Validar ID
      if (!ObjectId.isValid(totemId as string)) {
        return { 
          success: false, 
          error: 'ID de tótem inválido',
          data: [],
          count: 0,
          currentStatus: 'offline',
          lastActivity: null
        }
      }
      
      // Buscar el tótem
      const totem = await Totem.findOne({
        _id: ObjectId.createFromHexString(totemId as string)
      })
      
      if (!totem) {
        return { 
          success: false, 
          error: 'Tótem no encontrado',
          data: [],
          count: 0,
          currentStatus: 'offline',
          lastActivity: null
        }
      }
      
      // 🔥 LEER REGISTROS REALES de registrations_view
      const diasAtras = parseInt(dias as string)
      const fechaInicio = new Date()
      fechaInicio.setDate(fechaInicio.getDate() - diasAtras)
      
      console.log(`📖 Consultando registros desde ${fechaInicio.toISOString()}`)
      
      const registros = await Registration.find({
        totemId: ObjectId.createFromHexString(totemId as string),
        createdAt: { $gte: fechaInicio }
      })
        .sort({ createdAt: -1 })
        .select('createdAt identification admit')
        .limit(1000) // Limitar para no sobrecargar
        .lean()
      
      console.log(`✅ Encontrados ${registros.length} registros reales`)
      
      // 📊 Generar logs agrupados por intervalos de tiempo
      const intervaloMinutos = 20 // Agrupar cada 20 minutos
      const logs = []
      
      if (registros.length > 0) {
        // Agrupar registros por intervalos
        const ahora = Date.now()
        const totalIntervalos = Math.floor((diasAtras * 24 * 60) / intervaloMinutos)
        
        for (let i = 0; i < Math.min(totalIntervalos, 100); i++) {
          const tiempoFin = ahora - (i * intervaloMinutos * 60 * 1000)
          const tiempoInicio = tiempoFin - (intervaloMinutos * 60 * 1000)
          
          // Contar registros en este intervalo
          const registrosEnIntervalo = registros.filter(r => {
            const timestamp = new Date(r.createdAt).getTime()
            return timestamp >= tiempoInicio && timestamp < tiempoFin
          })
          
          // Si hay registros en el intervalo = online, sino = offline
          const status = registrosEnIntervalo.length > 0 ? 'online' : 'offline'
          
          logs.push({
            _id: `log_${i}`,
            totem: totemId,
            status,
            timestamp: new Date(tiempoFin),
            createdAt: new Date(tiempoFin),
            responseTime: status === 'online' ? registrosEnIntervalo.length * 10 : null,
            metadata: {
              registrosEnIntervalo: registrosEnIntervalo.length,
              real: true
            }
          })
        }
      }
      
      // Determinar estado actual
      const ultimaActividad = totem.lastExecution ? new Date(totem.lastExecution) : null
      const minutosDesdeUltimaActividad = ultimaActividad 
        ? (Date.now() - ultimaActividad.getTime()) / 60000 
        : 999999
      
      const currentStatus = minutosDesdeUltimaActividad < 30 ? 'online' : 'offline'
      
      return {
        success: true,
        data: logs,
        count: logs.length,
        totalRegistros: registros.length,
        currentStatus,
        lastActivity: ultimaActividad,
        totemInfo: {
          id: totem._id,
          nombre: totem.nombre || totem.name || 'Sin nombre',
          lastExecution: totem.lastExecution
        }
      }
      
    } catch(e) {
      console.error('❌ Error:', e)
      return { 
        success: false, 
        error: e.toString(),
        data: [],
        count: 0,
        currentStatus: 'offline',
        lastActivity: null
      }
    }
  }
  
  // 📋 Comportamiento normal: todos los dispositivos
  console.log('📋 Obteniendo todos los dispositivos...')
  
  try {
    const todoLoDelExcel = await fetch("https://sheetdb.io/api/v1/xx4571u8h06oj")
      .then((res) => res.json())

    for(const dispositivo of todoLoDelExcel){
      const elIDSegunElExcel = dispositivo["Identificación: \nID en la base de datos"] 
      
      try{
        if (ObjectId.isValid(elIDSegunElExcel)) {
          const totem = await Totem.findOne({
            _id: ObjectId.createFromHexString(elIDSegunElExcel)
          })
          
          dispositivo.cruceRealConLaDBParaNoSoloDependerDelExcel = totem
          
          // Calcular estado actual basado en lastExecution
          if (totem && totem.lastExecution) {
            const minutosDesdeUltima = (Date.now() - new Date(totem.lastExecution).getTime()) / 60000
            dispositivo.lastKnownStatus = minutosDesdeUltima < 30 ? 'online' : 'offline'
            dispositivo.lastActivity = totem.lastExecution
          }
        }
      }
      catch(e){
        dispositivo.cruceRealConLaDBParaNoSoloDependerDelExcel = "ERROR: " + e.toString()
      }
    }

    return todoLoDelExcel
    
  } catch (error) {
    console.error('❌ Error al obtener dispositivos:', error)
    throw createError({
      statusCode: 500,
      message: 'Error al obtener dispositivos'
    })
  }
})