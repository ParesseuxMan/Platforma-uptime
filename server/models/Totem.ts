// server/models/Totem.ts
import { defineMongooseModel } from '#nuxt/mongoose'

export const TotemSchema = {
  // 🔧 TUS CAMPOS EXISTENTES - Ajusta según tu modelo actual
  nombre: { type: String },
  nombreTotem: { type: String },
  cliente: { type: String },
  recinto: { type: String },
  referencia: { type: String },
  // ... otros campos que tengas ...
  
  // 🆕 NUEVO: Historial de logs (máximo 100 registros)
  logs: {
    type: [{
      status: {
        type: String,
        enum: ['online', 'offline'],
        required: true
      },
      timestamp: {
        type: Date,
        required: true
      },
      responseTime: {
        type: Number,
        default: null
      },
      metadata: {
        type: Object,
        default: {}
      }
    }],
    default: []
  },
  
  // 🆕 Estado actual (calculado del último log)
  currentStatus: {
    type: String,
    enum: ['online', 'offline', 'unknown'],
    default: 'unknown'
  },
  
  lastActivity: {
    type: Date,
    default: null
  }
}

export const TotemOptions = {
  timestamps: true
}

export default defineMongooseModel({
  name: 'Totem',
  schema: TotemSchema,
  options: TotemOptions
})