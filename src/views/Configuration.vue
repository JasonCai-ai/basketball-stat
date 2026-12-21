<template>
  <div class="court-shell">
    <header class="bar">
      <CourtBrand />
      <nav class="court-nav"><router-link to="/dashboard">返回记分台</router-link></nav>
    </header>
    <main class="deck">
      <section class="board">
        <div class="paint left"></div><div class="paint right"></div>
        <h1>球员配置</h1>
      </section>
      <PlayerManagement />
    </main>
  </div>
</template>

<script setup>
import CourtBrand from '../components/CourtBrand.vue';
import PlayerManagement from '../components/PlayerManagement.vue';
</script>

<style scoped>
h1 { grid-column:1/-1; text-align:center; font-size:24px; margin:10px; }
.board { margin-bottom:14px; }
</style>
