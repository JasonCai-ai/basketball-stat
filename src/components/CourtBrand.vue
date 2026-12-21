<template>
  <router-link class="brand" :to="company ? '/company' : '/dashboard'" aria-label="返回篮球记分台">
    <svg width="29" height="29" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="#ff7e35"/><g stroke="#422516" stroke-width="1.65" fill="none"><circle cx="16" cy="16" r="14.5"/><path d="M3 10Q17 16 29 22M10 29Q16 15 22 3M2 19Q15 23 18 30M14 2Q18 12 30 13"/></g></svg>篮球记分台
  </router-link>
</template>
<script setup>
defineProps({ company: Boolean });
</script>
<style scoped>
.brand { color: inherit; text-decoration: none; white-space: nowrap; }
</style>
