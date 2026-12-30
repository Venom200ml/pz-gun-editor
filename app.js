let fileTokens = [];
let filename = '';
let currentFilter = 'all';
let searchQuery = '';
let items = [];
let allParams = new Set();
let ammoTypes = new Set();
let numericParams = new Set();
let chartAimLevel = 0;
let pinnedParams = [];
let referenceItemName = null;

const DEFAULT_COLS = ['ammo', 'damage', 'accuracy', 'sight', 'capacity', 'weight'];
let visibleCols = [...DEFAULT_COLS];
let colsPanelOpen = false;
let sortCol = null;
let sortDir = 1;

const COL_PRESETS = {
    balance: { label: '⚖ Баланс (по умолч.)', cols: ['ammo', 'damage', 'accuracy', 'sight', 'capacity', 'weight'] },
    stealth: { label: '🔇 Скрытность / Отдача', cols: ['ammo', 'noise', 'recoil', 'aiming', 'reload', 'weight'] },
    magazines: { label: '📦 Боепитание / Прочность', cols: ['ammo', 'capacity', 'magazine', 'condition', 'weight'] }
};

const COL_DEFS = {
    ammo: {
        label: 'Патроны',
        sortVal: it => getProp(it, 'AmmoType') || '',
        render: it => {
            const v = getProp(it, 'AmmoType');
            return v ? `<span class="tag">${escapeHtml(v.replace(/^.*:/, ''))}</span>` : '-';
        }
    },
    damage: {
        label: 'Урон',
        cls: 'num-cell',
        sortVal: it => parseFloat(getProp(it, 'MaxDamage')) || 0,
        render: it => {
            const min = getProp(it, 'MinDamage');
            const max = getProp(it, 'MaxDamage');
            if (!min && !max) return '-';
            return `${escapeHtml(min || '?')} – <b>${escapeHtml(max || '?')}</b>`;
        }
    },
    accuracy: {
        label: 'Hit / Crit',
        cls: 'num-cell',
        sortVal: it => parseFloat(getProp(it, 'HitChance')) || 0,
        render: it => {
            const hit = getProp(it, 'HitChance');
            const crit = getProp(it, 'CriticalChance');
            if (!hit && !crit) return '-';
            return `${escapeHtml(hit || '-')}% <span class="sub-muted">/ ${escapeHtml(crit || '-')}%</span>`;
        }
    },
    sight: {
        label: 'Прицел / Дальн.',
        cls: 'num-cell',
        sortVal: it => parseFloat(getProp(it, 'MaxSightRange')) || 0,
        render: it => {
            const minS = getProp(it, 'MinSightRange');
            const maxS = getProp(it, 'MaxSightRange');
            const maxR = getProp(it, 'MaxRange');
            if (!maxS && !maxR) return '-';
            const sight = (minS && maxS) ? `${escapeHtml(minS)}–${escapeHtml(maxS)}` : (maxS || '-');
            return `${sight} <span class="sub-muted">/ ${escapeHtml(maxR || '-')}кл</span>`;
        }
    },
    capacity: {
        label: 'Боезапас',
        cls: 'num-cell',
        sortVal: it => parseFloat(getProp(it, 'MaxAmmo')) || 0,
        render: it => {
            const ma = getProp(it, 'MaxAmmo');
            const mag = (getProp(it, 'MagazineType') || '').replace('Base.', '');
            if (!ma) return '-';
            return mag ? `${escapeHtml(ma)} <span class="sub-muted">(${escapeHtml(mag)})</span>` : escapeHtml(ma);
        }
    },
    magazine: {
        label: 'Магазин',
        sortVal: it => getProp(it, 'MagazineType') || '',
        render: it => escapeHtml((getProp(it, 'MagazineType') || '-').replace('Base.', ''))
    },
    weight: {
        label: 'Вес',
        cls: 'num-cell',
        sortVal: it => parseFloat(getProp(it, 'Weight')) || 0,
        render: it => escapeHtml(getProp(it, 'Weight') || '-')
    },
    noise: {
        label: 'Шум (Радиус)',
        cls: 'num-cell',
        sortVal: it => parseFloat(getProp(it, 'SoundRadius')) || 0,
        render: it => {
            const r = getProp(it, 'SoundRadius');
            const v = getProp(it, 'SoundVolume');
            if (!r) return '-';
            return v ? `${escapeHtml(r)} <span class="sub-muted">(vol ${escapeHtml(v)})</span>` : escapeHtml(r);
        }
    },
    recoil: {
        label: 'Отдача',
        cls: 'num-cell',
        sortVal: it => parseFloat(getProp(it, 'RecoilDelay')) || 0,
        render: it => escapeHtml(getProp(it, 'RecoilDelay') || '-')
    },
    aiming: {
        label: 'Время Прицел.',
        cls: 'num-cell',
        sortVal: it => parseFloat(getProp(it, 'Aimingtime')) || 0,
        render: it => escapeHtml(getProp(it, 'Aimingtime') || '-')
    },
    reload: {
        label: 'Перезарядка',
        cls: 'num-cell',
        sortVal: it => parseFloat(getProp(it, 'Reloadtime')) || 0,
        render: it => escapeHtml(getProp(it, 'Reloadtime') || '-')
    },
    stoppower: {
        label: 'Остан. сила',
        cls: 'num-cell',
        sortVal: it => parseFloat(getProp(it, 'StopPower')) || 0,
        render: it => escapeHtml(getProp(it, 'StopPower') || '-')
    },
    condition: {
        label: 'Прочность',
        cls: 'num-cell',
        sortVal: it => parseFloat(getProp(it, 'ConditionMax')) || 0,
        render: it => {
            const cm = getProp(it, 'ConditionMax');
            const cl = getProp(it, 'ConditionLowerChanceOneIn');
            if (!cm) return '-';
            return cl ? `${escapeHtml(cm)} <span class="sub-muted">(1/${escapeHtml(cl)})</span>` : escapeHtml(cm);
        }
    }
};



const STORAGE_KEY = 'pz_gun_editor_autosave';

// ============================================
// HELPERS
// ============================================
function escapeHtml(str) {
    if (str === undefined || str === null) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function isNumeric(val) {
    if (typeof val === 'boolean' || val === null || val === '') return false;
    return !isNaN(val) && !isNaN(parseFloat(val));
}

function getChangeType(val, origVal) {
    if (val === origVal) return 'none';
    if (isNumeric(val) && isNumeric(origVal) && parseFloat(val) === parseFloat(origVal)) {
        return 'format';
    }
    return 'modified';
}

// ============================================
// AUTOSAVE (LocalStorage)
// ============================================
function saveStateToStorage() {
    if (!filename || fileTokens.length === 0) return;
    try {
        const state = {
            filename: filename,
            visibleCols: visibleCols,
            fileTokens: fileTokens,
            expandedItems: items.filter(i => i._expanded).map(i => i.name),
            chartAimLevel: chartAimLevel,
            pinnedParams: pinnedParams,
            referenceItemName: referenceItemName
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
        console.warn('Не удалось сохранить в localStorage:', e);
    }
}

function loadStateFromStorage() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return false;
        const state = JSON.parse(raw);
        if (!state || !state.fileTokens || !state.fileTokens.length) return false;

        filename = state.filename || 'restored.txt';
        document.getElementById('fileInfo').textContent = filename + ' (восстановлено)';
        
        allParams.clear();
        ammoTypes.clear();
        numericParams.clear();
        if (typeof state.chartAimLevel === 'number') chartAimLevel = state.chartAimLevel;
        if (Array.isArray(state.pinnedParams)) pinnedParams = state.pinnedParams;
        if (typeof state.referenceItemName === 'string') referenceItemName = state.referenceItemName;
        if (Array.isArray(state.visibleCols) && state.visibleCols.length > 0) {
            visibleCols = state.visibleCols.filter(k => COL_DEFS[k]);
        }

        fileTokens = state.fileTokens;
        fileTokens.forEach(t => {
            if (t.type === 'property') {
                allParams.add(t.key);
                if (t.key === 'AmmoType') ammoTypes.add(t.value);
                if (isNumeric(t.value)) numericParams.add(t.key);
            }
        });

        items = extractItems(fileTokens);
        const expandedSet = new Set(state.expandedItems || []);
        items.forEach(i => {
            if (expandedSet.has(i.name)) i._expanded = true;
        });

        checkErrors();
        renderControls();
        render();
        return true;
    } catch (e) {
        console.warn('Ошибка восстановления из localStorage:', e);
        return false;
    }
}

function clearStorage() {
    localStorage.removeItem(STORAGE_KEY);
    location.reload();
}

// ============================================
// PARSER
// ============================================
function parsePZFile(content) {
    const tokens = [];
    const lines = content.split(/\r?\n/);
    let inBlockComment = false;
    
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const trimmed = line.trim();
        
        if (inBlockComment) {
            if (trimmed.includes('*/')) inBlockComment = false;
            tokens.push({ type: 'raw', rawText: line, lineNum: i });
            continue;
        }
        
        if (trimmed.startsWith('/*')) {
            if (!trimmed.includes('*/')) inBlockComment = true;
            tokens.push({ type: 'raw', rawText: line, lineNum: i });
            continue;
        }
        
        if (trimmed === '' || trimmed.startsWith('//')) {
            tokens.push({ type: 'raw', rawText: line, lineNum: i });
            continue;
        }
        
        if (trimmed.match(/^module\s+\S+/)) {
            tokens.push({ type: 'module', rawText: line, lineNum: i });
            continue;
        }
        
        if (trimmed.match(/^item\s+\S+/)) {
            const match = trimmed.match(/^item\s+(\S+)/);
            tokens.push({ type: 'item_header', rawText: line, name: match[1], lineNum: i, indent: line.match(/^\s*/)[0] });
            continue;
        }
        
        if (trimmed === '}') {
            tokens.push({ type: 'item_end', rawText: line, lineNum: i });
            continue;
        }
        
        const propMatch = trimmed.match(/^(\w+)\s*=\s*(.+?)\s*,?\s*$/);
        if (propMatch) {
            const key = propMatch[1];
            const value = propMatch[2];
            const hasComma = trimmed.endsWith(',');
            
            allParams.add(key);
            if (key === 'AmmoType') ammoTypes.add(value);
            if (isNumeric(value)) numericParams.add(key);
            
            tokens.push({
                type: 'property',
                rawText: line,
                key: key,
                value: value,
                originalValue: value,
                hasComma: hasComma,
                lineNum: i,
                indent: line.match(/^\s*/)[0]
            });
            continue;
        }
        
        tokens.push({ type: 'raw', rawText: line, lineNum: i });
    }
    
    return tokens;
}

// ============================================
// ITEM EXTRACTION & HELPERS
// ============================================
function extractItems(tokens) {
    const result = [];
    let current = null;
    
    for (let i = 0; i < tokens.length; i++) {
        const t = tokens[i];
        if (t.type === 'item_header') {
            current = { id: i, name: t.name, propertyTokens: [], errors: [] };
            result.push(current);
        } else if (t.type === 'property' && current) {
            current.propertyTokens.push({ tokenIndex: i, key: t.key, token: t });
        } else if (t.type === 'item_end' && current) {
            current = null;
        }
    }
    
    return result;
}

function getProp(item, key) {
    const pt = item.propertyTokens.find(p => p.key === key);
    return pt ? pt.token.value : undefined;
}

function togglePinParam(key) {
    const idx = pinnedParams.indexOf(key);
    if (idx === -1) {
        pinnedParams.push(key);
    } else {
        pinnedParams.splice(idx, 1);
    }
    saveStateToStorage();
    render();
}

function toggleReferenceItem(name) {
    referenceItemName = (referenceItemName === name) ? null : name;
    saveStateToStorage();
    render();
}

// ============================================
// HIT CHANCE / SIGHT RANGE CHART (BUILD 42)
// ============================================
function getChartCalc(item) {
    const maxRange = parseFloat(getProp(item, 'MaxRange'));
    const minSight = parseFloat(getProp(item, 'MinSightRange'));
    const maxSight = parseFloat(getProp(item, 'MaxSightRange'));
    const hasSight = !isNaN(minSight) && !isNaN(maxSight) && maxSight > 0;

    const effMinSight = hasSight ? minSight : 2;
    const effMaxSight = hasSight ? maxSight : maxRange * 0.75;

    const baseHitChance = parseFloat(getProp(item, 'HitChance')) || 50;
    const aimBonusPerLvl = parseFloat(getProp(item, 'AimingPerkHitChanceModifier')) || 4;
    const baseCrit = parseFloat(getProp(item, 'CriticalChance')) || 20;
    const critPerLvl = parseFloat(getProp(item, 'AimingPerkCritModifier')) || 6;

    const pointBlankRange = 3.5;

    function calcHitAtDist(d) {
        let chance = baseHitChance + (chartAimLevel * aimBonusPerLvl);
        if (d <= pointBlankRange) {
            chance += (1 - d / pointBlankRange) * 25;
        }
        if (d >= effMinSight && d <= effMaxSight) {
            chance += 15;
        } else if (d > effMaxSight) {
            const span = Math.max(maxRange - effMaxSight, 0.5);
            chance -= ((d - effMaxSight) / span) * 45;
        } else if (d < effMinSight && d > pointBlankRange) {
            chance -= 10;
        }
        return Math.max(5, Math.min(100, chance));
    }

    function calcCritAtDist(d) {
        let crit = baseCrit + (chartAimLevel * critPerLvl);
        if (d >= 4) {
            crit -= (d - 3) * 7;
        }
        return Math.max(10, Math.min(100, crit));
    }

    return { maxRange, effMinSight, effMaxSight, pointBlankRange, calcHitAtDist, calcCritAtDist };
}

function buildHitChanceChartSvg(item) {
    const calc = getChartCalc(item);
    const { maxRange, effMinSight, effMaxSight, pointBlankRange, calcHitAtDist, calcCritAtDist } = calc;

    if (isNaN(maxRange) || maxRange <= 0) {
        return '<div class="chart-placeholder">Нет параметра MaxRange для построения графика</div>';
    }

    const refItem = (referenceItemName && referenceItemName !== item.name)
        ? items.find(i => i.name === referenceItemName)
        : null;
    const refCalc = refItem ? getChartCalc(refItem) : null;
    const hasValidRef = refCalc && !isNaN(refCalc.maxRange) && refCalc.maxRange > 0;

    const scaleMaxRange = hasValidRef ? Math.max(maxRange, refCalc.maxRange) : maxRange;

    const w = 390;
    const h = 235;
    const padL = 34, padR = 16, padT = 26, padB = 30;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const toX = d => padL + (Math.min(Math.max(d, 0), scaleMaxRange) / scaleMaxRange) * plotW;
    const toY = pct => padT + plotH - (pct / 100) * plotH;

    const steps = 60;
    let hitPts = [];
    let critPts = [];
    for (let s = 0; s <= steps; s++) {
        const d = (s / steps) * maxRange;
        hitPts.push(`${toX(d).toFixed(1)},${toY(calcHitAtDist(d)).toFixed(1)}`);
        critPts.push(`${toX(d).toFixed(1)},${toY(calcCritAtDist(d)).toFixed(1)}`);
    }

    let refLinesSvg = '';
    if (hasValidRef) {
        let refHitPts = [];
        let refCritPts = [];
        for (let s = 0; s <= steps; s++) {
            const d = (s / steps) * refCalc.maxRange;
            refHitPts.push(`${toX(d).toFixed(1)},${toY(refCalc.calcHitAtDist(d)).toFixed(1)}`);
            refCritPts.push(`${toX(d).toFixed(1)},${toY(refCalc.calcCritAtDist(d)).toFixed(1)}`);
        }
        refLinesSvg = `
            <polyline points="${refCritPts.join(' ')}" fill="none" stroke="#ce93d8" stroke-width="1.3" stroke-dasharray="2,3" opacity="0.75" />
            <polyline points="${refHitPts.join(' ')}" fill="none" stroke="#4dd0e1" stroke-width="1.6" stroke-dasharray="5,3" opacity="0.85" />
        `;
    }

    const yZero = toY(0);
    const y50 = toY(50);
    const y100 = toY(100);
    const xMinS = toX(effMinSight);
    const xMaxS = toX(effMaxSight);
    const xPB = toX(pointBlankRange);
    const hitArea = `${toX(0)},${yZero} ${hitPts.join(' ')} ${toX(maxRange)},${yZero}`;

    let gridLines = '';
    for (let d = 10; d < scaleMaxRange; d += 10) {
        const gx = toX(d);
        gridLines += `<line x1="${gx.toFixed(1)}" y1="${padT}" x2="${gx.toFixed(1)}" y2="${yZero}" stroke="#2b2b2b" stroke-width="1" />`;
        const nearKeyPoint = Math.abs(gx - xMinS) < 16 || Math.abs(gx - xMaxS) < 16 || Math.abs(gx - toX(scaleMaxRange)) < 18;
        if (!nearKeyPoint) {
            gridLines += `<text x="${gx.toFixed(1)}" y="${yZero + 13}" fill="#555" text-anchor="middle" font-size="9">${d}</text>`;
        }
    }

    const critStart = calcCritAtDist(0);
    const critFloorDist = critStart > 10 ? Math.min(maxRange, 3 + (critStart - 10) / 7) : 0;
    let critMarkers = '';
    critMarkers += `<circle cx="${toX(0).toFixed(1)}" cy="${toY(critStart).toFixed(1)}" r="2.5" fill="#ff9944" />`;
    critMarkers += `<text x="${(toX(0) + 4).toFixed(1)}" y="${Math.max(padT + 9, toY(critStart) - 5).toFixed(1)}" fill="#ff9944" font-size="9">${Math.round(critStart)}%</text>`;
    if (critFloorDist > 4 && critFloorDist < maxRange) {
        const cfx = toX(critFloorDist);
        const cfy = toY(10);
        critMarkers += `<circle cx="${cfx.toFixed(1)}" cy="${cfy.toFixed(1)}" r="2.5" fill="#ff9944" />`;
        critMarkers += `<text x="${(cfx + 4).toFixed(1)}" y="${(cfy - 5).toFixed(1)}" fill="#ff9944" font-size="9">10% (${critFloorDist.toFixed(1)}кл)</text>`;
    }

    const midSightDist = Math.min(maxRange, (effMinSight + effMaxSight) / 2);
    const sightHitVal = calcHitAtDist(midSightDist);
    let hitMarkers = '';
    if (effMaxSight > effMinSight) {
        const mx = toX(midSightDist);
        const my = toY(sightHitVal);
        hitMarkers += `<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="2.5" fill="#3399ff" />`;
        hitMarkers += `<text x="${mx.toFixed(1)}" y="${Math.max(padT + 9, my - 6).toFixed(1)}" fill="#66b2ff" text-anchor="middle" font-size="9">${Math.round(sightHitVal)}%</text>`;
    }

    const sightLabelsClose = Math.abs(xMaxS - xMinS) < 16;

    let aimPillsHtml = '<div class="aim-pills" title="Уровень навыка Aiming (Прицеливание)">';
    for (let lvl = 0; lvl <= 10; lvl++) {
        aimPillsHtml += `<button type="button" class="aim-pill${lvl === chartAimLevel ? ' active' : ''}" data-aim-lvl="${lvl}">${lvl}</button>`;
    }
    aimPillsHtml += '</div>';

    const refBannerHtml = hasValidRef
        ? `<div class="ref-banner">
             <span>⚖ Эталон: <b>${escapeHtml(refItem.name)}</b></span>
             <button type="button" class="clear-ref-btn">Сбросить</button>
           </div>`
        : '';

    const refLegendHtml = hasValidRef
        ? `<div style="font-size:10px; color:#888; margin-top:3px; display:flex; gap:10px; flex-wrap:wrap; border-top:1px dashed #2e2e2e; padding-top:3px;">
             <span><span style="color:#4dd0e1;">╍</span> Эталон: Попадание</span>
             <span><span style="color:#ce93d8;">┄</span> Эталон: Крит</span>
           </div>`
        : '';

    return `
    <div class="chart-box" style="background:#222; border:1px solid #333; border-radius:4px; padding:8px;">
        ${refBannerHtml}
        <div style="font-size:11px; color:#ccc; margin-bottom:5px; display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
            <span><b>Шанс урона и крита</b></span>
            <div style="display:flex; align-items:center; gap:4px;">
                <span style="color:#888; font-size:10px;">Aiming:</span>
                ${aimPillsHtml}
            </div>
        </div>
        <div class="chart-hover-readout" style="font-size:10px; color:#999; min-height:14px; margin-bottom:2px; font-family:Consolas, monospace;">
            Наведите на график для замера дистанции
        </div>
        <svg class="hit-chart-svg" viewBox="0 0 ${w} ${h}" style="width:100%; height:auto; display:block; font-family:Consolas, monospace; font-size:10px; cursor:crosshair;">
            <line x1="${padL}" y1="${y100}" x2="${w - padR}" y2="${y100}" stroke="#2d2d2d" stroke-dasharray="3,3" />
            <line x1="${padL}" y1="${y50}" x2="${w - padR}" y2="${y50}" stroke="#2d2d2d" stroke-dasharray="3,3" />
            ${gridLines}
            <rect x="${padL}" y="${padT}" width="${Math.max(0, xPB - padL)}" height="${plotH}" fill="rgba(255, 200, 0, 0.06)" />
            <rect x="${xMinS}" y="${padT}" width="${Math.max(0, xMaxS - xMinS)}" height="${plotH}" fill="rgba(80, 220, 120, 0.09)" />
            <line x1="${xMinS}" y1="${padT}" x2="${xMinS}" y2="${yZero}" stroke="#3d7a3d" stroke-dasharray="2,2" />
            <line x1="${xMaxS}" y1="${padT}" x2="${xMaxS}" y2="${yZero}" stroke="#3d7a3d" stroke-dasharray="2,2" />
            <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${yZero}" stroke="#555" />
            <line x1="${padL}" y1="${yZero}" x2="${w - padR}" y2="${yZero}" stroke="#555" />
            ${refLinesSvg}
            <polyline points="${critPts.join(' ')}" fill="none" stroke="#ff9944" stroke-width="1.6" stroke-dasharray="4,3" />
            <polygon points="${hitArea}" fill="rgba(0, 136, 255, 0.16)" />
            <polyline points="${hitPts.join(' ')}" fill="none" stroke="#3399ff" stroke-width="2.2" />
            ${critMarkers}
            ${hitMarkers}
            <text x="${padL - 4}" y="${y100 + 3}" fill="#777" text-anchor="end">100%</text>
            <text x="${padL - 4}" y="${y50 + 3}" fill="#777" text-anchor="end">50%</text>
            <text x="${padL - 4}" y="${yZero + 3}" fill="#666" text-anchor="end">0%</text>
            <text x="${padL}" y="${yZero + 13}" fill="#777" text-anchor="middle">0</text>
            <text x="${(sightLabelsClose ? xMinS - 4 : xMinS)}" y="${yZero + 13}" fill="#8f8" text-anchor="middle">${effMinSight}</text>
            <text x="${(sightLabelsClose ? xMaxS + 5 : xMaxS)}" y="${yZero + 13}" fill="#8f8" text-anchor="middle">${effMaxSight}</text>
            <text x="${toX(scaleMaxRange)}" y="${yZero + 13}" fill="#3399ff" text-anchor="middle">${scaleMaxRange}кл</text>
            <g class="chart-cursor" style="display:none; pointer-events:none;">
                <line class="cursor-line" x1="0" y1="${padT}" x2="0" y2="${yZero}" stroke="#aaa" stroke-width="1" stroke-dasharray="2,2" />
                <circle class="cursor-ref-hit-dot" cx="0" cy="0" r="3" fill="#222" stroke="#4dd0e1" stroke-width="1.5" style="display:none;" />
                <circle class="cursor-ref-crit-dot" cx="0" cy="0" r="3" fill="#222" stroke="#ce93d8" stroke-width="1.5" style="display:none;" />
                <circle class="cursor-hit-dot" cx="0" cy="0" r="3.5" fill="#3399ff" stroke="#111" stroke-width="1" />
                <circle class="cursor-crit-dot" cx="0" cy="0" r="3.5" fill="#ff9944" stroke="#111" stroke-width="1" />
            </g>
            <rect class="chart-overlay" x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="transparent" />
        </svg>
        <div style="font-size:10px; color:#888; margin-top:4px; display:flex; gap:10px; flex-wrap:wrap;">
            <span><span style="color:#3399ff;">━</span> Попадание</span>
            <span><span style="color:#ff9944;">┅</span> Крит</span>
            <span style="color:#8f8;">█ Прицел (${effMinSight}–${effMaxSight} кл.)</span>
        </div>
        ${refLegendHtml}
    </div>`;
}

// ============================================
// FILTERING
// ============================================
function getFilteredItems() {
    let filtered = items;
    
    if (currentFilter === 'handgun') {
        filtered = items.filter(i => {
            const r = getProp(i, 'WeaponReloadType') || '';
            return r.includes('handgun') || r.includes('revolver');
        });
    } else if (currentFilter === 'rifle') {
        filtered = items.filter(i => {
            const a = getProp(i, 'AttachmentType') || '';
            const r = getProp(i, 'WeaponReloadType') || '';
            return a === 'Rifle' && !r.includes('shotgun');
        });
    } else if (currentFilter === 'shotgun') {
        filtered = items.filter(i => (getProp(i, 'WeaponReloadType') || '').includes('shotgun'));
    } else if (currentFilter === 'magazine') {
        filtered = items.filter(i => getProp(i, 'DisplayCategory') === 'Ammo');
    }
    
    const checked = Array.from(document.querySelectorAll('.ammo-filter input:not(#selAll):checked')).map(c => c.value);
    if (checked.length > 0) {
        filtered = filtered.filter(i => checked.includes(getProp(i, 'AmmoType') || ''));
    }
    
    if (searchQuery) {
        const q = searchQuery.toLowerCase();
        filtered = filtered.filter(i => i.name.toLowerCase().includes(q));
    }
        if (sortCol) {
        filtered = [...filtered].sort((a, b) => {
            let va = sortCol === 'name' ? a.name : (COL_DEFS[sortCol] ? COL_DEFS[sortCol].sortVal(a) : '');
            let vb = sortCol === 'name' ? b.name : (COL_DEFS[sortCol] ? COL_DEFS[sortCol].sortVal(b) : '');
            if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * sortDir;
            return String(va).localeCompare(String(vb), undefined, { numeric: true }) * sortDir;
        });
    }

    return filtered;
}

// ============================================
// ERROR CHECKING
// ============================================
function checkErrors() {
    items.forEach(i => i.errors = []);
    const mags = items.filter(i => getProp(i, 'DisplayCategory') === 'Ammo');
    items.filter(i => getProp(i, 'DisplayCategory') === 'Weapon').forEach(w => {
        const mt = getProp(w, 'MagazineType');
        if (mt && mt.startsWith('Base.')) {
            const mn = mt.replace('Base.', '');
            const mag = mags.find(m => m.name === mn);
            if (mag) {
                const gt = getProp(mag, 'GunType') || '';
                if (!gt.includes(w.name)) w.errors.push(`Магазин ${mn} не содержит это оружие`);
            }
        }
        const ma = getProp(w, 'MaxAmmo');
        const cs = getProp(w, 'ClipSize');
        if (ma && cs && ma !== cs) w.errors.push(`MaxAmmo (${ma}) ≠ ClipSize (${cs})`);
    });
}

// ============================================
// RENDER PARAM ROW HELPER
// ============================================
function renderParamRow(item, pt, isPinned) {
    const val = pt.token.value;
    const isNum = isNumeric(val);
    const changeType = getChangeType(val, pt.token.originalValue);
    const modCls = changeType === 'modified' ? ' modified' : (changeType === 'format' ? ' format-only' : '');
    const errCls = (item.errors.some(e => e.includes('MaxAmmo') || e.includes('ClipSize')) && (pt.key === 'MaxAmmo' || pt.key === 'ClipSize')) ? ' error' : '';
    const inputTitle = changeType === 'format'
        ? `Формат изменён (было: ${escapeHtml(pt.token.originalValue)}, значение то же)`
        : (changeType === 'modified' ? `Было: ${escapeHtml(pt.token.originalValue)}` : '');

    let row = `<div class="param-row${isPinned ? ' pinned' : ''}">`;
    row += `<span class="label" data-pin-key="${escapeHtml(pt.key)}" title="${escapeHtml(pt.key)} — нажмите, чтобы ${isPinned ? 'открепить' : 'закрепить вверху для всех'}">${isPinned ? '<span class="pin-icon">📌</span>' : ''}${escapeHtml(pt.key)}</span>`;
    row += `<div class="input-wrap">`;
    if (isNum) {
        row += '<button class="param-btn big" data-dir="-1" data-step="0.1" title="-0.1">-0.1</button>';
        row += '<button class="param-btn" data-dir="-1" data-step="1" title="-1">-1</button>';
    }
    row += `<input type="text" value="${escapeHtml(val)}" title="${inputTitle}" data-key="${escapeHtml(pt.key)}" data-item="${escapeHtml(item.name)}" class="${modCls}${errCls}">`;
    if (isNum) {
        row += '<button class="param-btn" data-dir="1" data-step="1" title="+1">+1</button>';
        row += '<button class="param-btn big" data-dir="1" data-step="0.1" title="+0.1">+0.1</button>';
    }

    const refItem = (referenceItemName && referenceItemName !== item.name)
        ? items.find(i => i.name === referenceItemName)
        : null;
    if (refItem) {
        const refVal = getProp(refItem, pt.key);
        if (refVal !== undefined && refVal !== val) {
            row += `<span class="ref-hint" title="Эталон (${escapeHtml(refItem.name)}): ${escapeHtml(refVal)}">vs ${escapeHtml(refVal)}</span>`;
        }
    }

    row += `</div></div>`;
    return row;
}

// ============================================
// CHART INTERACTIONS (AIM PILLS + HOVER CURSOR)
// ============================================
function bindSingleChartBox(box) {
    const svg = box.querySelector('.hit-chart-svg');
    const overlay = box.querySelector('.chart-overlay');
    const cursorGroup = box.querySelector('.chart-cursor');
    const cursorLine = box.querySelector('.cursor-line');
    const hitDot = box.querySelector('.cursor-hit-dot');
    const critDot = box.querySelector('.cursor-crit-dot');
    const refHitDot = box.querySelector('.cursor-ref-hit-dot');
    const refCritDot = box.querySelector('.cursor-ref-crit-dot');
    const readout = box.querySelector('.chart-hover-readout');
    const item = items.find(i => i.name === box.dataset.chartItem);

    const clearRefBtn = box.querySelector('.clear-ref-btn');
    if (clearRefBtn) {
        clearRefBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            referenceItemName = null;
            saveStateToStorage();
            render();
        });
    }

    box.querySelectorAll('.aim-pill').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            chartAimLevel = parseInt(btn.dataset.aimLvl, 10);
            saveStateToStorage();
            document.querySelectorAll('.chart-right').forEach(targetBox => {
                const targetItem = items.find(i => i.name === targetBox.dataset.chartItem);
                if (targetItem) {
                    targetBox.innerHTML = buildHitChanceChartSvg(targetItem);
                    bindSingleChartBox(targetBox);
                }
            });
        });
    });

    if (!svg || !overlay || !item) return;

    const padL = 34, padR = 16, padT = 26, padB = 30;
    const w = 390, h = 235;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const updateCursor = (clientX) => {
        const rect = svg.getBoundingClientRect();
        if (!rect.width) return;
        const svgX = ((clientX - rect.left) / rect.width) * w;
        const clampedX = Math.max(padL, Math.min(padL + plotW, svgX));
        const ratio = (clampedX - padL) / plotW;

        const calc = getChartCalc(item);
        const refItem = (referenceItemName && referenceItemName !== item.name)
            ? items.find(i => i.name === referenceItemName)
            : null;
        const refCalc = refItem ? getChartCalc(refItem) : null;
        const hasValidRef = refCalc && !isNaN(refCalc.maxRange) && refCalc.maxRange > 0;
        const scaleMaxRange = hasValidRef ? Math.max(calc.maxRange, refCalc.maxRange) : calc.maxRange;

        const dist = ratio * scaleMaxRange;

        cursorGroup.style.display = 'block';
        cursorLine.setAttribute('x1', clampedX.toFixed(1));
        cursorLine.setAttribute('x2', clampedX.toFixed(1));

        let hitStr = '—';
        let critStr = '—';
        if (dist <= calc.maxRange) {
            const hitPct = calc.calcHitAtDist(dist);
            const critPct = calc.calcCritAtDist(dist);
            hitDot.style.display = 'block';
            critDot.style.display = 'block';
            hitDot.setAttribute('cx', clampedX.toFixed(1));
            hitDot.setAttribute('cy', (padT + plotH - (hitPct / 100) * plotH).toFixed(1));
            critDot.setAttribute('cx', clampedX.toFixed(1));
            critDot.setAttribute('cy', (padT + plotH - (critPct / 100) * plotH).toFixed(1));
            hitStr = `${Math.round(hitPct)}%`;
            critStr = `${Math.round(critPct)}%`;
        } else {
            hitDot.style.display = 'none';
            critDot.style.display = 'none';
        }

        if (hasValidRef && dist <= refCalc.maxRange) {
            const rHit = refCalc.calcHitAtDist(dist);
            const rCrit = refCalc.calcCritAtDist(dist);
            refHitDot.style.display = 'block';
            refCritDot.style.display = 'block';
            refHitDot.setAttribute('cx', clampedX.toFixed(1));
            refHitDot.setAttribute('cy', (padT + plotH - (rHit / 100) * plotH).toFixed(1));
            refCritDot.setAttribute('cx', clampedX.toFixed(1));
            refCritDot.setAttribute('cy', (padT + plotH - (rCrit / 100) * plotH).toFixed(1));
            hitStr += ` <span style="color:#4dd0e1;">(эт:${Math.round(rHit)}%)</span>`;
            critStr += ` <span style="color:#ce93d8;">(эт:${Math.round(rCrit)}%)</span>`;
        } else {
            refHitDot.style.display = 'none';
            refCritDot.style.display = 'none';
        }

        readout.innerHTML = `<span style="color:#ddd;">${dist.toFixed(1)} кл.</span> | Поп: <b style="color:#3399ff;">${hitStr}</b> | Крит: <b style="color:#ff9944;">${critStr}</b>`;
    };

    overlay.addEventListener('mousemove', (e) => updateCursor(e.clientX));
    overlay.addEventListener('touchmove', (e) => {
        if (e.touches && e.touches[0]) updateCursor(e.touches[0].clientX);
    }, { passive: true });
    overlay.addEventListener('mouseleave', () => {
        cursorGroup.style.display = 'none';
        readout.textContent = 'Наведите на график для замера дистанции';
    });
}

function bindChartInteractions(root) {
    root.querySelectorAll('.chart-right').forEach(box => bindSingleChartBox(box));
}

// ============================================
// RENDER
// ============================================
function render() {
    const table = document.getElementById('itemsTable');
    const filtered = getFilteredItems();
    
        const activeCols = visibleCols.filter(k => COL_DEFS[k]);
    const totalColSpan = activeCols.length + 2;

    let html = `<div class="cols-bar">
        <button type="button" class="btn small${colsPanelOpen ? ' active' : ''}" id="toggleColsBtn">⚙ Колонки (${activeCols.length})</button>
        <span class="cols-count">Показано: ${filtered.length} из ${items.length}</span>
    </div>`;

    html += `<div class="cols-panel${colsPanelOpen ? ' visible' : ''}" id="colsPanel">
        <div class="cols-presets">
            <span>Пресеты:</span>
            ${Object.entries(COL_PRESETS).map(([pKey, p]) =>
                `<button type="button" class="btn small col-preset-btn" data-preset="${pKey}">${p.label}</button>`
            ).join('')}
        </div>
        <div class="cols-checks">
            ${Object.entries(COL_DEFS).map(([cKey, def]) =>
                `<label class="col-check"><input type="checkbox" value="${cKey}" ${activeCols.includes(cKey) ? 'checked' : ''}> ${def.label}</label>`
            ).join('')}
        </div>
    </div>`;

    const sortArrow = col => sortCol === col ? `<span class="sort-arrow">${sortDir === 1 ? '▲' : '▼'}</span>` : '';

    html += '<table><thead><tr>';
    html += `<th class="sortable${sortCol === 'name' ? ' sorted' : ''}" data-sort="name">Название${sortArrow('name')}</th>`;
    activeCols.forEach(cKey => {
        html += `<th class="sortable${sortCol === cKey ? ' sorted' : ''}" data-sort="${cKey}">${COL_DEFS[cKey].label}${sortArrow(cKey)}</th>`;
    });
    html += '<th>Статус</th>';
    html += '</tr></thead><tbody>';

    
    filtered.forEach(item => {
        const isExpanded = item._expanded;
        const isRef = item.name === referenceItemName;
        const hasRealChanges = item.propertyTokens.some(pt => getChangeType(pt.token.value, pt.token.originalValue) === 'modified');
        const hasFormatChanges = !hasRealChanges && item.propertyTokens.some(pt => getChangeType(pt.token.value, pt.token.originalValue) === 'format');
        const errorTooltip = item.errors.length ? escapeHtml(item.errors.join('\n')) : '';
        
        const rowCls = [
            isExpanded ? 'expanded' : '',
            hasRealChanges ? 'has-changes' : (hasFormatChanges ? 'has-format-only' : '')
        ].filter(Boolean).join(' ');

        html += `<tr class="${rowCls}" data-name="${escapeHtml(item.name)}">`;
        html += `<td class="name-cell"><span class="expand-icon">▶</span>${escapeHtml(item.name)}</td>`;
        activeCols.forEach(cKey => {
            const def = COL_DEFS[cKey];
            html += `<td class="${def.cls || ''}">${def.render(item)}</td>`;
        });
        html += `<td>${isRef ? '<span class="tag ref-tag" title="Выбран как эталон для сравнения">⚖</span>' : ''}${item.errors.length ? `<span class="tag error" title="${errorTooltip}" style="cursor:help;">⚠ ${item.errors.length}</span>` : ''}${hasRealChanges ? '<span class="tag" title="Есть несохраненные изменения" style="color:#8f8">✏</span>' : (hasFormatChanges ? '<span class="tag" title="Изменён только формат числа (напр. 6 -> 6.0)" style="color:#ffd166">≈</span>' : '')}</td>`;
        html += `</tr>`;

        
        if (isExpanded) {
            const hasRange = !isNaN(parseFloat(getProp(item, 'MaxRange')));
            html += `<tr class="expanded-row"><td colspan="${totalColSpan}"><div class="item-layout ${hasRange ? 'has-chart' : 'no-chart'}"><div class="params-left">`;

            html += `<div class="item-actions-bar">
                <span class="item-title">⚙ ${escapeHtml(item.name)}</span>
                <div class="actions-group">
                    <button class="btn small item-ref-btn${isRef ? ' ref-active' : ''}" data-name="${escapeHtml(item.name)}" title="Использовать этот предмет как эталон на графиках">${isRef ? '⚖ Эталон (активен)' : '⚖ Сравнивать с этим'}</button>
                    <button class="btn small item-export-btn" data-name="${escapeHtml(item.name)}">&lt;/&gt; Код предмета</button>
                </div>
            </div>`;

            if (item.errors.length) {
                html += `<div class="alert error" style="margin-bottom:4px;">⚠ ${item.errors.map(escapeHtml).join('<br>⚠ ')}</div>`;
            }

            const pinnedTokens = [];
            pinnedParams.forEach(pk => {
                item.propertyTokens.forEach(pt => {
                    if (pt.key === pk) pinnedTokens.push(pt);
                });
            });
            const regularTokens = item.propertyTokens.filter(pt => !pinnedParams.includes(pt.key));

            if (pinnedTokens.length > 0) {
                pinnedTokens.forEach(pt => {
                    html += renderParamRow(item, pt, true);
                });
                html += `<div class="pinned-divider"><span>📌 Закреплённые поля (${pinnedTokens.length})</span><button type="button" class="unpin-all-btn">Открепить все</button></div>`;
            }

            regularTokens.forEach(pt => {
                html += renderParamRow(item, pt, false);
            });
            
            html += '</div>';
            if (hasRange) {
                html += `<div class="chart-right" data-chart-item="${escapeHtml(item.name)}">${buildHitChanceChartSvg(item)}</div>`;
            }
            html += '</div></td></tr>';
        }
    });
    
    html += '</tbody></table>';
    table.innerHTML = html;

    const toggleColsBtn = document.getElementById('toggleColsBtn');
    if (toggleColsBtn) {
        toggleColsBtn.onclick = () => {
            colsPanelOpen = !colsPanelOpen;
            render();
        };
    }

    table.querySelectorAll('.col-preset-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const preset = COL_PRESETS[btn.dataset.preset];
            if (!preset) return;
            visibleCols = [...preset.cols];
            saveStateToStorage();
            render();
        });
    });

    table.querySelectorAll('.cols-checks input[type="checkbox"]').forEach(cb => {
        cb.addEventListener('change', () => {
            const checked = Array.from(table.querySelectorAll('.cols-checks input:checked')).map(i => i.value);
            visibleCols = Object.keys(COL_DEFS).filter(k => checked.includes(k));
            saveStateToStorage();
            render();
        });
    });

    table.querySelectorAll('th.sortable').forEach(th => {
        th.addEventListener('click', () => {
            const col = th.dataset.sort;
            if (sortCol === col) {
                sortDir *= -1;
            } else {
                sortCol = col;
                sortDir = 1;
            }
            render();
        });
    });

    // Events
    table.querySelectorAll('.name-cell').forEach(el => {
        el.addEventListener('click', () => {
            const name = el.closest('tr').dataset.name;
            const item = items.find(i => i.name === name);
            if (item) {
                item._expanded = !item._expanded;
                saveStateToStorage();
                render();
            }
        });
    });

    table.querySelectorAll('.item-ref-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleReferenceItem(btn.dataset.name);
        });
    });

    table.querySelectorAll('.item-export-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            openExportModal(btn.dataset.name);
        });
    });

    table.querySelectorAll('.param-row .label').forEach(lbl => {
        lbl.addEventListener('click', () => {
            const key = lbl.dataset.pinKey;
            if (key) togglePinParam(key);
        });
    });

    table.querySelectorAll('.unpin-all-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            pinnedParams = [];
            saveStateToStorage();
            render();
        });
    });

    bindChartInteractions(table);
    
    table.querySelectorAll('.param-row input').forEach(input => {
        input.addEventListener('change', () => {
            const key = input.dataset.key;
            const name = input.dataset.item;
            const item = items.find(i => i.name === name);
            if (!item) return;
            updateProperty(item, key, input.value);
        });
    });
    
    table.querySelectorAll('.param-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const input = btn.parentElement.querySelector('input');
            const dir = parseInt(btn.dataset.dir);
            const step = parseFloat(btn.dataset.step);
            const current = parseFloat(input.value) || 0;
            input.value = (current + dir * step).toFixed(2).replace(/\.?0+$/, '');
            input.dispatchEvent(new Event('change'));
        });
    });
    
    updateStats();
    
    const diffPanel = document.getElementById('diffPanel');
    if (diffPanel && diffPanel.classList.contains('visible')) {
        renderDiffContent();
    }
}

// ============================================
// UPDATE PROPERTY (single source of truth)
// ============================================
function updateProperty(item, key, newVal) {
    const pt = item.propertyTokens.find(p => p.key === key);
    if (!pt) return;
    
    pt.token.value = newVal;
    
    if (key === 'MaxAmmo') {
        const cs = item.propertyTokens.find(p => p.key === 'ClipSize');
        if (cs) cs.token.value = newVal;
    }
    if (key === 'ClipSize') {
        const ma = item.propertyTokens.find(p => p.key === 'MaxAmmo');
        if (ma) ma.token.value = newVal;
    }
    
    checkErrors();
    saveStateToStorage();
    render();
}

// ============================================
// EXPORT & DIFF
// ============================================
function exportContent() {
    const lines = fileTokens.map(t => {
        if (t.type === 'property' && t.value !== t.originalValue) {
            return t.indent + t.key + ' = ' + t.value + (t.hasComma ? ',' : '');
        }
        return t.rawText;
    });
    
    const result = lines.join('\r\n');
    
    const openBraces = (result.match(/{/g) || []).length;
    const closeBraces = (result.match(/}/g) || []).length;
    
    if (openBraces !== closeBraces) {
        alert('Ошибка: баланс скобок нарушен: { = ' + openBraces + ', } = ' + closeBraces);
        return null;
    }
    
    if (!result.includes('module')) {
        alert('Ошибка: нет модуля!');
        return null;
    }
    
    return result;
}

function renderDiffContent() {
    const panel = document.getElementById('diffPanel');
    let html = '';
    let currentItem = null;
    let lastItem = null;
    
    fileTokens.forEach(t => {
        if (t.type === 'item_header') currentItem = t.name;
        if (t.type === 'property' && t.value !== t.originalValue) {
            const cType = getChangeType(t.value, t.originalValue);
            if (currentItem !== lastItem) {
                html += '<div class="diff-item-name">📦 ' + escapeHtml(currentItem) + '</div>';
                lastItem = currentItem;
            }
            html += '<div class="diff-line removed">' + escapeHtml(t.rawText) + '</div>';
            html += `<div class="diff-line added${cType === 'format' ? ' format-only' : ''}">` + escapeHtml(t.indent + t.key + ' = ' + t.value + (t.hasComma ? ',' : '')) + (cType === 'format' ? '  // только формат (6 ↔ 6.0)' : '') + '</div>';
        }
    });
    
    if (!html) html = '<div class="alert success">Нет изменений</div>';
    panel.innerHTML = html;
}

function toggleDiff() {
    const panel = document.getElementById('diffPanel');
    const btn = document.getElementById('diffBtn');
    const isVisible = panel.classList.contains('visible');
    
    if (isVisible) {
        panel.classList.remove('visible');
        btn.classList.remove('active');
    } else {
        renderDiffContent();
        panel.classList.add('visible');
        btn.classList.add('active');
    }
}

function downloadFile() {
    const content = exportContent();
    if (!content) return;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function updateStats() {
    const count = fileTokens.filter(t => t.type === 'property' && t.value !== t.originalValue).length;
    const statsEl = document.getElementById('stats');
    statsEl.innerHTML = `Изменено: ${count}` + (fileTokens.length ? ` | <a href="#" id="resetStorageLink" style="color:#f88;text-decoration:none;">Сбросить</a>` : '');
    
    const resetLink = document.getElementById('resetStorageLink');
    if (resetLink) {
        resetLink.onclick = (e) => {
            e.preventDefault();
            if (confirm('Очистить текущую сессию и автосохранение?')) clearStorage();
        };
    }

    document.getElementById('downloadBtn').disabled = count === 0;
    document.getElementById('saveAsBtn').disabled = count === 0;
    document.getElementById('diffBtn').disabled = count === 0;
    document.getElementById('exportCodeBtn').disabled = fileTokens.length === 0;

    
    if (count === 0) {
        document.getElementById('diffPanel').classList.remove('visible');
        document.getElementById('diffBtn').classList.remove('active');
    }
}

function renderControls() {
    const tabs = document.getElementById('filterTabs');
    tabs.innerHTML = '';
    ['all','handgun','rifle','shotgun','magazine'].forEach(f => {
        const b = document.createElement('button');
        b.className = 'filter-tab' + (f === currentFilter ? ' active' : '');
        b.textContent = { all:'Все', handgun:'Пистолеты', rifle:'Винтовки', shotgun:'Дробовики', magazine:'Магазины' }[f];
        b.onclick = () => { currentFilter = f; renderControls(); render(); };
        tabs.appendChild(b);
    });
    
    const af = document.getElementById('ammoFilters');
    af.innerHTML = '';
    const sa = document.createElement('label');
    sa.className = 'ammo-filter';
    sa.innerHTML = '<input type="checkbox" id="selAll"> <b>Все</b>';
    af.appendChild(sa);
    
    document.getElementById('selAll').onchange = e => {
        document.querySelectorAll('.ammo-filter input:not(#selAll)').forEach(c => c.checked = e.target.checked);
        render();
    };
    
    ammoTypes.forEach(at => {
        const l = document.createElement('label');
        l.className = 'ammo-filter';
        l.innerHTML = '<input type="checkbox" value="' + escapeHtml(at) + '"> ' + escapeHtml(at);
        l.querySelector('input').onchange = () => {
            const allBoxes = Array.from(document.querySelectorAll('.ammo-filter input:not(#selAll)'));
            document.getElementById('selAll').checked = allBoxes.every(c => c.checked);
            render();
        };
        af.appendChild(l);
    });
}

function loadFile(content, name) {
    filename = name;
    document.getElementById('fileInfo').textContent = filename;
    
    allParams.clear();
    ammoTypes.clear();
    numericParams.clear();
    
    fileTokens = parsePZFile(content);
    items = extractItems(fileTokens);
    checkErrors();
    renderControls();
    render();
    saveStateToStorage();
    document.getElementById('diffPanel').classList.remove('visible');
    document.getElementById('diffBtn').classList.remove('active');
}

// ============================================
// INIT & EVENTS
// ============================================
document.getElementById('fileInput').addEventListener('change', e => {
    const f = e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = ev => loadFile(ev.target.result, f.name);
    r.readAsText(f);
});

document.getElementById('pasteBtn').onclick = () => document.getElementById('pasteModal').classList.add('visible');
document.getElementById('pasteCancel').onclick = () => document.getElementById('pasteModal').classList.remove('visible');
document.getElementById('pasteConfirm').onclick = () => {
    const c = document.getElementById('pasteTextarea').value;
    if (!c.trim()) return;
    loadFile(c, 'pasted.txt');
    document.getElementById('pasteModal').classList.remove('visible');
    document.getElementById('pasteTextarea').value = '';
};

document.getElementById('downloadBtn').onclick = downloadFile;
document.getElementById('diffBtn').onclick = toggleDiff;
document.getElementById('searchInput').addEventListener('input', e => { searchQuery = e.target.value; render(); });
document.getElementById('filterBtn').onclick = () => {
    document.getElementById('filterPanel').classList.toggle('visible');
    document.getElementById('filterBtn').classList.toggle('active');
};

document.getElementById('saveAsBtn').onclick = () => {
    document.getElementById('saveAsName').value = filename.replace('.txt', '') + '_edited.txt';
    document.getElementById('saveAsModal').classList.add('visible');
};
document.getElementById('saveAsCancel').onclick = () => document.getElementById('saveAsModal').classList.remove('visible');
document.getElementById('saveAsConfirm').onclick = () => {
    filename = document.getElementById('saveAsName').value || 'edited.txt';
    document.getElementById('saveAsModal').classList.remove('visible');
    saveStateToStorage();
    downloadFile();
};

window.addEventListener('DOMContentLoaded', () => {
    loadStateFromStorage();
});

// ============================================
// UNIVERSAL CODE EXPORT MODAL
// ============================================
let exportTargetItemName = null;

function buildSingleItemText(itemName, wrapInModule) {
    let inside = false;
    let lines = [];
    for (let i = 0; i < fileTokens.length; i++) {
        const t = fileTokens[i];
        if (t.type === 'item_header') {
            if (t.name === itemName) {
                inside = true;
                lines.push(t.rawText);
            }
        } else if (inside) {
            if (t.type === 'property' && t.value !== t.originalValue) {
                lines.push(t.indent + t.key + ' = ' + t.value + (t.hasComma ? ',' : ''));
            } else {
                lines.push(t.rawText);
            }
            if (t.type === 'item_end') break;
        }
    }
    const body = lines.join('\r\n');
    if (!wrapInModule) return body;
    const modToken = fileTokens.find(t => t.type === 'module');
    const modHeader = modToken ? modToken.rawText : 'module Base\r\n{';
    return modHeader.includes('{') ? `${modHeader}\r\n${body}\r\n}` : `${modHeader}\r\n{\r\n${body}\r\n}`;
}

function buildChangedOnlyText() {
    const changedNames = new Set(
        items.filter(it => it.propertyTokens.some(pt => pt.token.value !== pt.token.originalValue)).map(it => it.name)
    );
    if (changedNames.size === 0) return '// Нет изменённых предметов';
    const blocks = Array.from(changedNames).map(name => buildSingleItemText(name, false));
    const modToken = fileTokens.find(t => t.type === 'module');
    const modHeader = modToken ? modToken.rawText : 'module Base\r\n{';
    return modHeader.includes('{') ? `${modHeader}\r\n${blocks.join('\r\n\r\n')}\r\n}` : `${modHeader}\r\n{\r\n${blocks.join('\r\n\r\n')}\r\n}`;
}

function refreshExportModalText() {
    const checked = document.getElementById('exportWrapCheck').checked;
    const ta = document.getElementById('exportTextarea');
    if (exportTargetItemName) {
        ta.value = buildSingleItemText(exportTargetItemName, checked);
    } else {
        ta.value = checked ? buildChangedOnlyText() : (exportContent() || '');
    }
}

function openExportModal(itemName = null) {
    exportTargetItemName = itemName;
    const title = document.getElementById('exportModalTitle');
    const wrapText = document.getElementById('exportWrapText');
    const wrapCheck = document.getElementById('exportWrapCheck');
    const dlBtn = document.getElementById('exportDownloadBtn');

    if (itemName) {
        title.textContent = `Код предмета: ${itemName}`;
        wrapText.textContent = 'Обернуть в module';
        wrapCheck.checked = false;
        dlBtn.style.display = 'none';
    } else {
        title.textContent = `Код файла: ${filename}`;
        wrapText.textContent = 'Только изменённые предметы';
        wrapCheck.checked = false;
        dlBtn.style.display = 'inline-block';
    }
    refreshExportModalText();
    document.getElementById('exportModal').classList.add('visible');
}

document.getElementById('exportCodeBtn').onclick = () => openExportModal(null);
document.getElementById('exportWrapCheck').onchange = refreshExportModalText;
document.getElementById('exportCloseBtn').onclick = () => document.getElementById('exportModal').classList.remove('visible');
document.getElementById('exportDownloadBtn').onclick = () => {
    const text = document.getElementById('exportTextarea').value;
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || 'export.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
};
document.getElementById('exportCopyBtn').onclick = () => {
    const ta = document.getElementById('exportTextarea');
    ta.select();
    navigator.clipboard.writeText(ta.value);
    const btn = document.getElementById('exportCopyBtn');
    const orig = btn.textContent;
    btn.textContent = '✓ Скопировано!';
    setTimeout(() => btn.textContent = orig, 1500);
};
