export const tiers = [
  { name: '一阵', title: 'FIRST TEAM', light: '#ffe7a1', dark: '#d59131' },
  { name: '二阵', title: 'SECOND TEAM', light: '#e7f4ff', dark: '#85a4cb' },
  { name: '三阵', title: 'THIRD TEAM', light: '#ffd2ad', dark: '#cb7249' },
];
// 以 600 个逻辑像素排版，导出双倍分辨率，独立于当前屏幕和选中的阵容。
export function paintLineupPoster(canvas, year, games, teams) {
  canvas.width = 1200;
  canvas.height = 1560;
  const c = canvas.getContext('2d');
  c.scale(2, 2);
  const ink = '#10192b';
  const text = (value, x, y, size, color, weight = 700, width = 550) => {
    c.font = weight + ' ' + size + 'px Arial, "PingFang SC", "Microsoft YaHei", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = color;
    c.fillText(String(value), x, y, width);
  };
  const gradient = (x, y, w, h, from, to) => {
    const g = c.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, from);
    g.addColorStop(1, to);
    return g;
  };
  const kit = new Path2D('M16 6 30 2Q43 21 56 2L70 6Q68 31 83 35L77 49 74 47V88H12V47L9 49 3 35Q18 31 16 6Z');
  const trim = new Path2D('M26 4Q43 29 60 4M21 6Q23 34 6 39M65 6Q63 34 80 39M13 82H73');
  c.fillStyle = gradient(0, 0, 380, 650, '#2c3d56', '#0a1220');
  c.fillRect(0, 0, 600, 780);
  c.strokeStyle = '#ffffff20';
  c.lineWidth = 1.5;
  for (const x of [0, 600]) {
    for (const r of [42, 106]) {
      c.beginPath();
      c.arc(x, 50, r, 0, 2 * Math.PI);
      c.stroke();
    }
  }
  text(year + '   /   ALL-SEASON TEAMS', 300, 27, 15, '#ffda88');
  text('年度最佳阵容', 300, 68, 38, '#fff', 900);
  tiers.forEach(({ name, title, light, dark }, i) => {
    c.save();
    c.translate(0, 108 + i * 210);
    c.beginPath();
    c.roundRect(16, 0, 568, 199, 16);
    c.fillStyle = gradient(0, 0, 400, 199, '#26344a', '#141f32');
    c.fill();
    c.strokeStyle = dark + '88';
    c.lineWidth = 1;
    c.stroke();
    c.fillStyle = gradient(24, 0, 100, 0, light, dark);
    c.beginPath();
    c.roundRect(30, 11, 70, 29, 7);
    c.fill();
    text(name, 65, 26, 19, ink);
    text(title, 160, 26, 14, light, 800);
    c.fillStyle = light + '55';
    c.fillRect(225, 25, 340, 1);
    c.fillRect(243, 54, 1, 126);
    const team = teams[i];
    const slots = [...team.filter(r => r.position === '后卫'), null, null].slice(0, 2)
      .concat(team.filter(r => r.position === '锋线'));
    for (let j = 0; j < 5; j++) {
      const x = 76 + 112 * j;
      const row = slots[j];
      if (!row) {
        text((j < 2 ? '后卫' : '锋线') + '空缺', x, 113, 16, '#abbad0');
        continue;
      }
      const { player, score, position } = row;
      c.save();
      c.translate(x - 36, 48);
      c.scale(.84, .84);
      c.fillStyle = gradient(12, 14, 65, 75, light, dark);
      c.fill(kit);
      c.lineWidth = 2;
      c.strokeStyle = light;
      c.stroke(kit);
      c.lineWidth = 3;
      c.strokeStyle = ink;
      c.stroke(trim);
      text(player.preferredNumber || '–', 43, 49, 36, ink, 900, 55);
      c.restore();
      text(player.name, x, 143, 23, '#fff', 800, 104);
      text(position + ' ' + score.toFixed(2), x, 173, 17, light, 600, 105);
    }
    c.restore();
  });
  text('篮球记分台   /   全年 ' + games + ' 场   ·   出勤率 ≥ 50%   ·   球员下方为评选分', 300, 752, 16, '#c1cedf', 500);
}
