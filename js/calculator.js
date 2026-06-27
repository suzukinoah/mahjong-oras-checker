/**
 * calculator.js
 * オーラス条件計算ロジック
 */

const WINDS = [
  { key: 'e', label: '東', name: '東家' },
  { key: 's', label: '南', name: '南家' },
  { key: 'w', label: '西', name: '西家' },
  { key: 'n', label: '北', name: '北家' },
];
const UMA = [15, 5, -5, -15];
const OKA = 25000;

// ============================================================
// 最小手役検索（need点差を「超える」最小手役を返す）
// ============================================================

function minRonKo(need) {
  return KO_RON.find(r => r.pts > need) ?? KO_RON.at(-1);
}
function minRonOya(need) {
  return OYA_RON.find(r => r.pts > need) ?? OYA_RON.at(-1);
}
function minTsumoKo(need) {
  return KO_TSUMO.find(r => r.tot > need) ?? KO_TSUMO.at(-1);
}
function minTsumoOya(need) {
  return OYA_TSUMO.find(r => r.tot > need) ?? OYA_TSUMO.at(-1);
}

// ============================================================
// フォーマット
// ============================================================

function fmtRon(hand, honba, kyotaku) {
  const bonus = 300 * honba + kyotaku * 1000;
  const total = hand.pts + bonus;
  if (bonus === 0) return `${hand.label}（${hand.pts.toLocaleString()}点）`;
  return `${hand.label}（${hand.pts.toLocaleString()}+${bonus.toLocaleString()}点 = ${total.toLocaleString()}点）`;
}

function fmtTsumoKo(hand, honba, kyotaku) {
  const ko   = hand.tko  + 100 * honba;
  const oya  = hand.toya + 100 * honba;
  const tot  = ko * 2 + oya + kyotaku * 1000;
  if (honba === 0 && kyotaku === 0)
    return `${hand.label}（${hand.tko.toLocaleString()}・${hand.toya.toLocaleString()}点 計${hand.tot.toLocaleString()}点）`;
  return `${hand.label}（${ko.toLocaleString()}・${oya.toLocaleString()}点 計${tot.toLocaleString()}点）`;
}

function fmtTsumoOya(hand, honba, kyotaku) {
  const each = hand.each + 100 * honba;
  const tot  = each * 3 + kyotaku * 1000;
  if (honba === 0 && kyotaku === 0)
    return `${hand.label}（${hand.each.toLocaleString()}点オール 計${hand.tot.toLocaleString()}点）`;
  return `${hand.label}（${each.toLocaleString()}点オール 計${tot.toLocaleString()}点）`;
}

// ============================================================
// 順位・ポイント計算
// ============================================================

function calcRanks(scores) {
  const arr = WINDS.map(w => ({ key: w.key, score: scores[w.key] }))
    .sort((a, b) => b.score - a.score);
  const ranks = {};
  arr.forEach((x, i) => { ranks[x.key] = i + 1; });
  return ranks;
}

function calcFinalPt(scores) {
  const arr = WINDS.map(w => ({ key: w.key, score: scores[w.key] }))
    .sort((a, b) => b.score - a.score);
  const result = {};
  arr.forEach((x, i) => {
    const base = (x.score - 30000) / 1000;
    const oka  = i === 0 ? OKA / 1000 : 0;
    result[x.key] = Math.round((base + UMA[i] + oka) * 10) / 10;
  });
  return result;
}

// ============================================================
// 各順位条件
// ============================================================

function calc1st(myScore, isDealer, others, honba, kyotaku) {
  const topOther = others.reduce((a, b) => b.diff > a.diff ? b : a);
  const diff = topOther.diff;

  if (diff < 0) {
    return {
      status: 'ok',
      diff: null,
      tsumoStr: null,
      ronVsOthers: [],
      safeLimit: (-diff) - 1 + 300 * honba,
    };
  }

  const tsumo = isDealer ? minTsumoOya(diff) : minTsumoKo(diff);
  const tsumoStr = isDealer ? fmtTsumoOya(tsumo, honba, kyotaku) : fmtTsumoKo(tsumo, honba, kyotaku);

  const ronVsOthers = others.map(o => ({
    name: o.name,
    diff: o.diff,
    ronStr: fmtRon(isDealer ? minRonOya(diff) : minRonKo(diff), honba, kyotaku),
  }));

  return {
    status: diff <= 8000 ? 'need' : 'hard',
    diff,
    tsumoStr,
    ronVsOthers,
    safeLimit: null,
  };
}

function calc2nd(myRank, isDealer, others, honba, kyotaku) {
  const above = others.filter(o => o.diff > 0);

  if (myRank <= 2) {
    const safeLimit = myRank === 2 && above.length > 0
      ? Math.min(...above.map(o => o.diff)) - 1 + 300 * honba
      : null;
    return { status: 'ok', diff: null, tsumoStr: null, ronVsOthers: [], safeLimit };
  }

  const maxDiff = Math.max(...above.map(o => o.diff));
  const tsumo = isDealer ? minTsumoOya(maxDiff) : minTsumoKo(maxDiff);
  const tsumoStr = isDealer ? fmtTsumoOya(tsumo, honba, kyotaku) : fmtTsumoKo(tsumo, honba, kyotaku);

  const ronVsOthers = above.map(o => ({
    name: o.name,
    diff: o.diff,
    ronStr: fmtRon(isDealer ? minRonOya(o.diff) : minRonKo(o.diff), honba, kyotaku),
  }));

  return {
    status: maxDiff <= 5200 ? 'need' : 'hard',
    diff: maxDiff,
    tsumoStr,
    ronVsOthers,
    safeLimit: null,
  };
}

function calcLast(myScore, isDealer, others, honba, kyotaku) {
  const lastOther = others.reduce((a, b) => a.diff < b.diff ? a : b);
  const diffL = -lastOther.diff;

  if (diffL > 0) {
    return {
      status: 'ok',
      diff: null,
      tsumoStr: null,
      ronVsOthers: [],
      safeLimit: diffL - 1 + 300 * honba,
    };
  }

  if (diffL === 0) {
    const tsumo = isDealer ? minTsumoOya(0) : minTsumoKo(0);
    const tsumoStr = isDealer ? fmtTsumoOya(tsumo, honba, kyotaku) : fmtTsumoKo(tsumo, honba, kyotaku);
    const ties = others.filter(o => o.diff === 0);
    return {
      status: 'need',
      diff: 0,
      tsumoStr,
      ronVsOthers: ties.map(o => ({
        name: o.name,
        diff: 0,
        ronStr: fmtRon(isDealer ? minRonOya(0) : minRonKo(0), honba, kyotaku),
      })),
      safeLimit: null,
      note: '同点の場合は東家が上位',
    };
  }

  // 現在ラス
  const aboveMe = others.filter(o => o.diff > 0);
  const minDiff = Math.min(...aboveMe.map(o => o.diff));
  const tsumo = isDealer ? minTsumoOya(minDiff) : minTsumoKo(minDiff);
  const tsumoStr = isDealer ? fmtTsumoOya(tsumo, honba, kyotaku) : fmtTsumoKo(tsumo, honba, kyotaku);

  return {
    status: 'hard',
    diff: minDiff,
    tsumoStr,
    ronVsOthers: aboveMe.map(o => ({
      name: o.name,
      diff: o.diff,
      ronStr: fmtRon(isDealer ? minRonOya(o.diff) : minRonKo(o.diff), honba, kyotaku),
    })),
    safeLimit: null,
  };
}

// ============================================================
// メイン計算関数（外部から呼び出す）
// ============================================================

function calculateConditions(scores, honba, kyotaku) {
  const ranks  = calcRanks(scores);
  const finals = calcFinalPt(scores);

  return WINDS.map(w => {
    const myScore  = scores[w.key];
    const isDealer = w.key === 'e';
    const others   = WINDS
      .filter(o => o.key !== w.key)
      .map(o => ({ name: o.name, key: o.key, diff: scores[o.key] - myScore }));

    return {
      windKey:   w.key,
      windLabel: w.label,
      windName:  w.name,
      score:     myScore,
      rank:      ranks[w.key],
      finalPt:   finals[w.key],
      isDealer,
      cond1st:   calc1st(myScore, isDealer, others, honba, kyotaku),
      cond2nd:   calc2nd(ranks[w.key], isDealer, others, honba, kyotaku),
      condLast:  calcLast(myScore, isDealer, others, honba, kyotaku),
    };
  });
}
