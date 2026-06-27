/**
 * main.js
 * 画面描画・イベント処理
 */

// ============================================================
// 状態
// ============================================================
const state = {
  scores: { e: 25000, s: 25000, w: 25000, n: 25000 },
  honba:   0,
  kyotaku: 0,
};

// ============================================================
// 定数
// ============================================================
const WIND_KEYS  = ['e', 's', 'w', 'n'];
const WIND_CLASS = { e: 'wind-e', s: 'wind-s', w: 'wind-w', n: 'wind-n' };
const RANK_CLASS = { 1: 'rank-1', 2: 'rank-2', 3: 'rank-3', 4: 'rank-4' };

// ============================================================
// ユーティリティ
// ============================================================
const fmt = n => n.toLocaleString();

// ============================================================
// 順位計算（表示用）
// ============================================================
function getRanks(scores) {
  const arr = WIND_KEYS.map(k => ({ key: k, score: scores[k] }))
    .sort((a, b) => b.score - a.score);
  const r = {};
  arr.forEach((x, i) => { r[x.key] = i + 1; });
  return r;
}

// ============================================================
// 条件ブロックのHTML生成
// ============================================================
const STATUS_ICON  = { ok: '✓', need: '△', hard: '！' };
const STATUS_CLASS = { ok: 'ok', need: 'need', hard: 'hard' };
const BADGE_LABEL  = { ok: '確定', need: '条件あり', hard: '条件あり' };

function condRow(label, value, valueClass = '') {
  return `
    <div class="cond-row">
      <span class="cond-key">${label}</span>
      <span class="cond-val ${valueClass}">${value}</span>
    </div>`;
}

function buildCondBlock(title, cond, isLast = false) {
  const { status, diff, tsumoStr, ronVsOthers, safeLimit, note } = cond;
  const badgeLabel = isLast && status === 'hard' ? '現在ラス' : BADGE_LABEL[status];

  let rows = '';

  if (status === 'ok') {
    rows += condRow('状況', '確定・流局OK', 'text-ok');
    if (safeLimit !== null)
      rows += condRow('放銃限度', `${fmt(safeLimit)}点まで（本場込み）`);
  } else {
    if (diff !== null && diff > 0)
      rows += condRow('点差', `${fmt(diff)}点差`, status === 'hard' ? 'text-hard' : 'text-need');
    if (note)
      rows += condRow('備考', note, 'text-need');
    if (tsumoStr)
      rows += condRow('ツモ条件', tsumoStr);
    if (ronVsOthers.length > 0) {
      const ronLines = ronVsOthers.map(o => {
        const diffTxt = o.diff > 0 ? `<span class="sub-diff">（${fmt(o.diff)}点差）</span>` : '';
        return `<div class="ron-line"><span class="ron-name">${o.name}</span>${diffTxt}${o.ronStr}</div>`;
      }).join('');
      rows += condRow('ロン条件', `<div class="ron-list">${ronLines}</div>`);
    }
  }

  return `
    <div class="cond-block">
      <div class="cond-title">
        <span class="status-icon ${STATUS_CLASS[status]}">${STATUS_ICON[status]}</span>
        <span class="cond-name">${title}</span>
        <span class="badge badge-${STATUS_CLASS[status]}">${badgeLabel}</span>
      </div>
      ${rows}
    </div>`;
}

// ============================================================
// プレイヤーカードのHTML生成
// ============================================================
function buildPlayerCard(data) {
  const { windKey, windLabel, windName, score, rank, finalPt, isDealer,
    cond1st, cond2nd, condLast } = data;

  const ptSign  = finalPt >= 0 ? '+' : '';
  const ptClass = finalPt >= 0 ? 'pt-pos' : 'pt-neg';

  return `
    <div class="player-card">
      <div class="player-header">
        <span class="wind-badge ${WIND_CLASS[windKey]}">${windLabel}</span>
        <span class="player-name">${windName}${isDealer ? '（親）' : ''}</span>
        <span class="player-score">${fmt(score)}点</span>
        <span class="rank-badge ${RANK_CLASS[rank]}">${rank}位</span>
        <span class="final-pt ${ptClass}">${ptSign}${finalPt}pt</span>
      </div>
      ${buildCondBlock('1位条件', cond1st)}
      <hr class="block-divider">
      ${buildCondBlock('2位条件', cond2nd)}
      <hr class="block-divider">
      ${buildCondBlock('ラス回避', condLast, true)}
    </div>`;
}

// ============================================================
// 画面更新
// ============================================================
function render() {
  const { scores, honba, kyotaku } = state;
  const ranks = getRanks(scores);

  // 点数入力の順位バッジ更新
  WIND_KEYS.forEach(k => {
    const badge = document.querySelector(`#rank-${k}`);
    if (badge) {
      badge.textContent = `${ranks[k]}位`;
      badge.className   = `rank-badge ${RANK_CLASS[ranks[k]]}`;
    }
  });

  // 合計点
  const total = Object.values(scores).reduce((a, b) => a + b, 0);
  const diff  = total - 100000;
  const totalEl = document.getElementById('total-score');
  totalEl.textContent = `合計：${fmt(total)}点`;
  if (diff !== 0) {
    totalEl.textContent += `　（差：${diff > 0 ? '+' : ''}${diff}点）`;
    totalEl.className = diff !== 0 ? (diff > 0 ? 'total-note warn' : 'total-note error') : 'total-note';
  } else {
    totalEl.className = 'total-note';
  }

  // 本場・供託ノート
  const bonusEl = document.getElementById('bonus-note');
  bonusEl.textContent = (honba > 0 || kyotaku > 0)
    ? `本場：ロン+${300 * honba}点、ツモ+${100 * honba}点/人　供託：+${kyotaku * 1000}点`
    : '';

  // 条件計算 & カード描画
  const conditions = calculateConditions(scores, honba, kyotaku);
  const resultsEl  = document.getElementById('results');
  resultsEl.innerHTML = conditions.map(buildPlayerCard).join('');
}

// ============================================================
// イベント設定
// ============================================================
function setupEvents() {
  // 点数入力
  WIND_KEYS.forEach(k => {
    const input = document.getElementById(`score-${k}`);
    input.addEventListener('input', () => {
      state.scores[k] = (parseInt(input.value, 10) || 0) * 100;
      render();
    });
  });

  // 本場・供託
  document.getElementById('honba').addEventListener('input', e => {
    state.honba = Math.max(0, parseInt(e.target.value, 10) || 0);
    render();
  });
  document.getElementById('kyotaku').addEventListener('input', e => {
    state.kyotaku = Math.max(0, parseInt(e.target.value, 10) || 0);
    render();
  });
}

// ============================================================
// 初期化
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  setupEvents();
  render();
});
