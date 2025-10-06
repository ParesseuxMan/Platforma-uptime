// server/models/Registration.ts
import { defineMongooseModel } from '#nuxt/mongoose'

export const RegistrationSchema = {
  totemId: {
    type: 'ObjectId',
    required: true,
    index: true
  },
  identification: String,
  identificationType: String,
  admit: Boolean,
  enclosureId: 'ObjectId',
  enclosureName: String,
  establishmentId: 'ObjectId',
  additional: Object,
  photo: String
}

export const RegistrationOptions = {
  timestamps: true,
  collection: 'registrations_view' // Nombre exacto de tu colección
}

export default defineMongooseModel({
  name: 'Registration',
  schema: RegistrationSchema,
  options: RegistrationOptions
})