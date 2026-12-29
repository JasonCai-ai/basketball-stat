<template>
  <div class="player-poster">
    <div class="actions">
      <strong>{{ label }}</strong>
      <input ref="picker" type="file" accept="image/*" hidden @change="upload">
      <button :disabled="busy" @click="picker.click()">{{ portrait ? '更换头像' : '上传头像' }}</button>
      <button v-if="portrait" :disabled="busy" @click="updatePortrait('')">移除头像</button>
    </div>
    <img v-if="url" :src="url" :alt="alt">
    <div class="actions">
      <a v-if="url" :href="url" :download="filename">保存图片</a>
      <button v-if="shareFile" @click="share">分享卡片</button>
    </div>
    <p role="status">{{ notice || '手机可长按图片保存。头像仅保存在本机，与其他个人卡片共用。' }}</p>
  </div>
</template>

<script setup>
import { onMounted, onBeforeUnmount, ref, shallowRef } from 'vue';
import { loadPortrait, readPicture, squarePortrait } from '../courtside/poster.js';

const { label, alt, portraitId, filename, paint } = defineProps({
  label: String, alt: String, portraitId: String, filename: String, paint: Function,
});
const picker = ref(null);
const url = ref('');
const portrait = ref(loadPortrait(portraitId));
const busy = ref(false);
const notice = ref('');
const shareFile = shallowRef(null);
let disposed = false;

async function render() {
  busy.value = true;
  try {
    const photo = portrait.value ? await readPicture(portrait.value).catch(() => null) : null;
    const canvas = document.createElement('canvas');
    paint(canvas, photo);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (disposed) return;
    if (!blob) throw Error('PNG');
    if (url.value) URL.revokeObjectURL(url.value);
    url.value = URL.createObjectURL(blob);
    shareFile.value = null;
    if (navigator.share && navigator.canShare && window.File) {
      const file = new File([blob], filename, { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) shareFile.value = file;
    }
  } catch {
    notice.value = '卡片生成失败，请重新打开。';
  } finally {
    busy.value = false;
  }
}

async function updatePortrait(src) {
  if (disposed) return;
  portrait.value = src;
  notice.value = '';
  try {
    if (src) localStorage.setItem(portraitId, src);
    else localStorage.removeItem(portraitId);
  } catch {
    notice.value = '本机存储不可用，头像修改仅本次有效。';
  }
  await render();
}

async function upload(event) {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = '';
  busy.value = true;
  try { await updatePortrait(await squarePortrait(file)); }
  catch { notice.value = '无法读取照片，请换一张图片。'; }
  finally { busy.value = false; }
}

async function share() {
  try { await navigator.share({ files: [shareFile.value] }); }
  catch (e) { if (e.name !== 'AbortError') notice.value = '无法直接分享，请先保存图片。'; }
}

onMounted(render);
onBeforeUnmount(() => {
  disposed = true;
  if (url.value) URL.revokeObjectURL(url.value);
});
</script>

<style scoped>
.player-poster { max-width:410px; margin:auto; }
img { display: block; width: 100%; max-height: 59vh; object-fit: contain; margin: 10px auto; border-radius: 10px; }
.actions { display: flex; gap: 8px; flex-wrap:wrap; align-items: center; }
strong { margin-right: auto; }
button, a { background: #f3f5f8; color: #18202d; padding: 9px; border-radius: 8px; margin: 0; font-size: 13px; }
a { text-decoration: none; text-align: center; background: #ff8b43; font-weight: 650; flex: 1; }
p { font-size: 12px; color: #637083; margin: 8px 0 0; }
</style>
