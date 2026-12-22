<script setup>
import { onMounted, onBeforeUnmount, ref, shallowRef } from 'vue';
import { paintLineupPoster } from '../courtside/lineupPoster.js';

const props = defineProps({ year: Number, games: Number, teams: Array });
defineEmits(['close']);
const filename = props.year + '-年度最佳阵容.png';
const url = ref('');
const file = shallowRef(null);
const message = ref('正在生成图片…');
let disposed = false;

onMounted(async () => {
  try {
    const canvas = document.createElement('canvas');
    paintLineupPoster(canvas, props.year, props.games, props.teams);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (disposed) return;
    if (!blob) throw Error('PNG');
    url.value = URL.createObjectURL(blob);
    message.value = '包含一阵、二阵和三阵，手机可长按图片保存。';
    if (navigator.share && navigator.canShare && window.File) {
      const png = new File([blob], filename, { type: 'image/png' });
      if (navigator.canShare({ files: [png] })) file.value = png;
    }
  } catch {
    message.value = url.value ? '请先保存图片再分享。' : '图片生成失败，请重新打开。';
  }
});
onBeforeUnmount(() => {
  disposed = true;
  if (url.value) URL.revokeObjectURL(url.value);
});
async function share() {
  try { await navigator.share({ files: [file.value] }); }
  catch (error) { if (error.name !== 'AbortError') message.value = '分享失败，请先保存图片。'; }
}
</script>

<template>
  <el-dialog :model-value="true" title="导出最佳阵容" width="min(94%, 540px)" top="3vh" append-to-body @closed="$emit('close')">
    <img v-if="url" :src="url" :alt="year + ' 年度最佳阵容一阵、二阵、三阵'">
    <p role="status">{{ message }}</p>
    <div v-if="url" class="poster-buttons">
      <a :href="url" :download="filename">保存图片</a>
      <button v-if="file" @click="share">分享图片</button>
    </div>
  </el-dialog>
</template>

<style scoped>
img { display:block; width:100%; max-height:64vh; object-fit:contain; }
p { color:#54647a; font-size:13px; margin:10px 0; }
.poster-buttons { display:flex; gap:10px; }
a,button { margin:0; flex:1; text-align:center; padding:10px; border:0; border-radius:8px; background:#ff8b43; color:#18202d; text-decoration:none; font-size:14px; font-weight:650; cursor:pointer; }
button { background:#edf1f7; }
</style>
