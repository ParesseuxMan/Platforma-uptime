// server/api/uptime.ts
export default defineEventHandler(async (event) => {
  try {
    const query = getQuery(event)
    const { id, limit = 10 } = query

    console.log('🔍 API /api/uptime llamada:', { id, limit, url: event.node.req.url })

    if (!id || id === 'undefined') {
      return {
        success: false,
        error: 'ID requerido',
        data: [],
        count: 0,
        currentStatus: 'offline',
        lastActivity: null
      }
    }

    // Datos simulados para testing
    const mockData = [
      {
        _id: 'log1',
        totem: id,
        status: 'online',
        timestamp: new Date(Date.now() - 5 * 60 * 1000),
        createdAt: new Date(Date.now() - 5 * 60 * 1000)
      },
      {
        _id: 'log2',
        totem: id,
        status: 'online',
        timestamp: new Date(Date.now() - 15 * 60 * 1000),
        createdAt: new Date(Date.now() - 15 * 60 * 1000)
      },
      {
        _id: 'log3',
        totem: id,
        status: 'offline',
        timestamp: new Date(Date.now() - 30 * 60 * 1000),
        createdAt: new Date(Date.now() - 30 * 60 * 1000)
      }
    ]

    console.log('✅ Devolviendo', mockData.length, 'registros para ID:', id)

    return {
      success: true,
      data: mockData,
      count: mockData.length,
      currentStatus: 'online',
      lastActivity: new Date(Date.now() - 5 * 60 * 1000)
    }

  } catch (error) {
    console.error('❌ Error en API uptime:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Error desconocido',
      data: [],
      count: 0,
      currentStatus: 'offline',
      lastActivity: null
    }
  }
})