<template>
  <div class="p-8">
    <NuxtLink to="/" class="text-sm text-gray-500 hover:underline">← Volver</NuxtLink>

    <div v-if="loading" class="mt-4 text-gray-500">Cargando...</div>

    <div v-else-if="totem" class="mt-4 space-y-2">
      <h2 class="text-xl font-bold">{{ totem.nombre }}</h2>
      <p><strong>ID:</strong> {{ totem._id }}</p>
      <p><strong>Activo:</strong> {{ totem.activo ? "Sí" : "No" }}</p>
      <p v-if="totem.raspberryId"><strong>Raspberry ID:</strong> {{ totem.raspberryId }}</p>
      <p v-if="totem.lastExecution"><strong>Última ejecución:</strong> {{ totem.lastExecution }}</p>

      <!-- Aquí puedes montar tu componente de línea de tiempo -->
      <lineaDeTiempo :totemObjectId="id" />
    </div>

    <div v-else class="mt-4 text-red-600">
      No se encontró el tótem.
    </div>
  </div>
</template>

<script setup lang="ts">
const route = useRoute()
const id = route.params.id as string

// Tipos
interface Totem {
  _id: string
  nombre: string
  activo: boolean
  raspberryId?: string
  lastExecution?: string
}

interface TotemGetResponse {
  success: boolean
  data: Totem | null
}

// Fetch tipado
const { data, pending } = await useFetch<TotemGetResponse>(`/api/totems/${id}`)

// Reactividad
const totem = computed(() => data.value?.data ?? null)
const loading = pending
</script>
