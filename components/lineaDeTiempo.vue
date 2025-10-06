<template>
  <div v-if="totemObjectId" class="flex gap-1">
    <div
      v-for="(r, idx) in registros"
      :key="idx"
      class="w-3 h-6 rounded"
      :class="r.status === 'online' ? 'bg-green-500' : 'bg-red-500'"
      :title="new Date(r.timestamp).toLocaleString()"
    />
  </div>

  <div v-else class="text-gray-400 text-sm italic">
    Timeline no disponible (sin ID de tótem)
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{
  totemObjectId?: string
}>()

interface Registro {
  totemId: string
  status: 'online' | 'offline'
  timestamp: string
}

// Solo hacemos fetch si nos dieron un ID
const registros = ref<Registro[]>([])

if (props.totemObjectId) {
  const { data } = await useFetch<{ success: boolean; data: Registro[] }>(
    `/api/uptime/${props.totemObjectId}`
  )
  registros.value = data.value?.data || []
}
</script>
