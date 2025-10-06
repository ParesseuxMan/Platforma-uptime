export default defineNuxtConfig({
  devtools: { enabled: true },

  modules: [
    '@nuxtjs/tailwindcss',
    'nuxt-mongoose'
  ],

  mongoose: {
    uri: 'mongodb+srv://sololectura:zhqgJjEte5XhNjZ2@cluster0.ryjqh.mongodb.net/EZVerifAI',
    options: {},
    modelsDir: 'server/models', // ← Cambiar aquí para apuntar a server/models
    devtools: true
  },

  runtimeConfig: {
    public: {
      sheetDbUrl: 'https://sheetdb.io/api/v1/xx4571u8h06oj'
    }
  }
})