<template>
  <el-dialog :model-value="true" title="年度个人卡片" width="min(94%, 450px)" top="3vh"
    @closed="$emit('close')" class="annual-poster">
    <div class="actions">
      <strong>{{ year }} · {{ player.name }}</strong>
      <input ref="picker" type="file" accept="image/*" hidden @change="upload">
      <button :disabled="busy" @click="picker.click()">{{ portrait ? '更换头像' : '上传头像' }}</button>
      <button v-if="portrait" :disabled="busy" @click="updatePortrait('')">移除头像</button>
    </div>
    <img v-if="url" :src="url" :alt="year + ' 年 ' + player.name + ' 的年度统计，场均得分 ' + player.avgPoints">
    <div class="actions">
      <a v-if="url" :href="url" :download="filename">保存图片</a>
      <button v-if="shareFile" @click="share">分享卡片</button>
    </div>
    <p role="status">{{ notice || '手机可长按图片保存。头像仅保存在本机，与单场战报共用。' }}</p>
  </el-dialog>
</template>

<script setup>
import { onMounted, onBeforeUnmount, ref, shallowRef } from 'vue';
import { paintAnnualPoster, portraitKey, loadPortrait, readPicture, squarePortrait } from '../courtside/poster.js';

const { player, year } = defineProps({ player: Object, year: Number });
defineEmits(['close']);
const key = portraitKey(false, [player.preferredNumber, player.name]);
const filename = (year + '-' + player.name + '-年度个人卡片.png').replace(/[\\/:*?"<>|]/g, '_');
const picker = ref(null);
const url = ref('');
const portrait = ref(loadPortrait(key));
const busy = ref(false);
const notice = ref('');
const shareFile = shallowRef(null);
let disposed = false;

async function render() {
  busy.value = true;
  try {
    const photo = portrait.value ? await readPicture(portrait.value).catch(() => null) : null;
    const canvas = document.createElement('canvas');
    paintAnnualPoster(canvas, player, year, photo);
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
    if (src) localStorage.setItem(key, src);
    else localStorage.removeItem(key);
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
img { display: block; width: 100%; max-height: 65vh; object-fit: contain; margin: 10px auto; border-radius: 10px; }
.actions { display: flex; gap: 8px; align-items: center; }
strong { margin-right: auto; }
button, a { background: #f3f5f8; color: #18202d; padding: 9px; border-radius: 8px; margin: 0; font-size: 13px; }
a { text-decoration: none; text-align: center; background: #ff8b43; font-weight: 650; flex: 1; }
p { font-size: 12px; color: #637083; margin: 8px 0 0; }
</style>
