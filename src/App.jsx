import React, { useState, useRef, useEffect } from 'react';
import './App.css';

const MAX_PLAYERS = 10;

const PRESET_THEMES = [
  { name: 'Velvet & Gold', bg: '#5c1010', card: '#5a3a24', text: '#e8c368' },
  { name: 'Deep Forest', bg: '#0f2318', card: '#2c3a2a', text: '#d8e8c8' },
  { name: 'Cold Steel', bg: '#14181f', card: '#2a3140', text: '#c8d4e8' },
  { name: 'Arcane Violet', bg: '#1c0f2e', card: '#3a2a4a', text: '#e0c8f0' },
];

let uid = 1;
const nextId = () => uid++;

function makeSection(name) {
  return { id: nextId(), name, collapsed: false, stats: [] };
}
function makeStat(preset) {
  return { id: nextId(), note: '', ...preset };
}
function makePlayer(name) {
  return {
    id: nextId(),
    name,
    kind: '',
    portrait: null,
    health: { current: 20, max: 20 },
    cardColor: null,
    textMode: 'light',
    sections: [
      { ...makeSection('Status'), stats: [
        makeStat({ name: 'Armor Class', type: 'ticker', value: 14, min: 0, max: 30 }),
        makeStat({ name: 'Passive Perception', type: 'ticker', value: 12, min: 0, max: 30 }),
      ] },
    ],
  };
}

export default function App() {
  const [players, setPlayers] = useState([makePlayer('Kaelen')]);
  const [menu, setMenu] = useState(null);
  const [statModal, setStatModal] = useState(null);
  const [sectionModal, setSectionModal] = useState(null);
  const [renamePlayerId, setRenamePlayerId] = useState(null);
  const [renameDraft, setRenameDraft] = useState({ name: '', kind: '' });
  const [hoverNote, setHoverNote] = useState(null);
  const [themeOpen, setThemeOpen] = useState(false);
  const [theme, setTheme] = useState(PRESET_THEMES[0]);
  const menuRef = useRef(null);
  const dragRef = useRef(null);
const [dragOverId, setDragOverId] = useState(null);
function handleStatDragStart(playerId, sectionId, statId) {
  dragRef.current = { playerId, sectionId, statId };
}
const [saveStatus, setSaveStatus] = useState('');
const isFirstRender = useRef(true);

function resyncIdCounter(data) {
  let max = 0;
  data.players.forEach((p) => {
    max = Math.max(max, p.id);
    p.sections.forEach((s) => {
      max = Math.max(max, s.id);
      s.stats.forEach((st) => (max = Math.max(max, st.id)));
    });
  });
  uid = max + 1;
}

async function handleSave() {
  const payload = JSON.stringify({ players, theme }, null, 2);
  const result = await window.electronAPI.saveFile(payload);
  if (result.ok) {
    window.electronAPI.setDirty(false);
    setSaveStatus('Saved!');
    setTimeout(() => setSaveStatus(''), 2000);
  } else if (!result.canceled) {
    setSaveStatus(`Save failed: ${result.error}`);
    setTimeout(() => setSaveStatus(''), 4000);
  }
}

async function handleLoad() {
  const result = await window.electronAPI.loadFile();
  if (!result.ok) {
    if (!result.canceled) {
      setSaveStatus(`Load failed: ${result.error}`);
      setTimeout(() => setSaveStatus(''), 4000);
    }
    return;
  }
  try {
    const data = JSON.parse(result.data);
    resyncIdCounter(data);
    setPlayers(data.players);
    setTheme(data.theme);
    window.electronAPI.setDirty(false);
    setSaveStatus('Loaded!');
    setTimeout(() => setSaveStatus(''), 2000);
  } catch {
    setSaveStatus('Load failed — not a valid save file');
    setTimeout(() => setSaveStatus(''), 3000);
  }
}
  useEffect(() => {
    document.documentElement.style.setProperty('--theme-bg', theme.bg);
    document.documentElement.style.setProperty('--theme-card', theme.card);
    document.documentElement.style.setProperty('--theme-text', theme.text);
  }, [theme]);

useEffect(() => {
  if (isFirstRender.current) {
    isFirstRender.current = false;
    return;
  }
  window.electronAPI.setDirty(true);
}, [players, theme]);

  useEffect(() => {
    const close = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenu(null);
    };
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, []);
useEffect(() => {
  function onMove(e) {
    if (!dragRef.current) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const rowEl = el && el.closest('[data-stat-row]');
    setDragOverId(rowEl ? Number(rowEl.dataset.statId) : null);
  }
  function onUp(e) {
    const drag = dragRef.current;
    dragRef.current = null;
    setDragOverId(null);
    if (!drag) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const rowEl = el && el.closest('[data-stat-row]');
    if (!rowEl) return;
    const targetPlayerId = Number(rowEl.dataset.playerId);
    const targetSectionId = Number(rowEl.dataset.sectionId);
    const targetStatId = Number(rowEl.dataset.statId);
    if (drag.playerId === targetPlayerId && drag.sectionId === targetSectionId && drag.statId !== targetStatId) {
      reorderStat(targetPlayerId, targetSectionId, drag.statId, targetStatId);
    }
  }
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
  return () => {
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', onUp);
  };
}, []);
  function patchPlayer(playerId, patch) {
    setPlayers((ps) => ps.map((p) => (p.id !== playerId ? p : { ...p, ...patch })));
  }
  function patchSection(playerId, sectionId, patch) {
    setPlayers((ps) =>
      ps.map((p) =>
        p.id !== playerId
          ? p
          : { ...p, sections: p.sections.map((s) => (s.id !== sectionId ? s : { ...s, ...patch })) }
      )
    );
  }
  function addSection(playerId, name) {
    patchPlayer(playerId, {});
    setPlayers((ps) =>
      ps.map((p) => (p.id !== playerId ? p : { ...p, sections: [...p.sections, makeSection(name)] }))
    );
  }
  function removeSection(playerId, sectionId) {
    setPlayers((ps) =>
      ps.map((p) =>
        p.id !== playerId ? p : { ...p, sections: p.sections.filter((s) => s.id !== sectionId) }
      )
    );
  }
  function updateStat(playerId, sectionId, statId, patch) {
    setPlayers((ps) =>
      ps.map((p) =>
        p.id !== playerId
          ? p
          : {
              ...p,
              sections: p.sections.map((s) =>
                s.id !== sectionId
                  ? s
                  : { ...s, stats: s.stats.map((st) => (st.id !== statId ? st : { ...st, ...patch })) }
              ),
            }
      )
    );
  }
  function removeStat(playerId, sectionId, statId) {
    setPlayers((ps) =>
      ps.map((p) =>
        p.id !== playerId
          ? p
          : {
              ...p,
              sections: p.sections.map((s) =>
                s.id !== sectionId ? s : { ...s, stats: s.stats.filter((st) => st.id !== statId) }
              ),
            }
      )
    );
    setMenu(null);
  }
  function moveStat(playerId, sectionId, statId, dir) {
    setPlayers((ps) =>
      ps.map((p) => {
        if (p.id !== playerId) return p;
        return {
          ...p,
          sections: p.sections.map((s) => {
            if (s.id !== sectionId) return s;
            const idx = s.stats.findIndex((st) => st.id === statId);
            const newIdx = idx + dir;
            if (newIdx < 0 || newIdx >= s.stats.length) return s;
            const stats = [...s.stats];
            [stats[idx], stats[newIdx]] = [stats[newIdx], stats[idx]];
            return { ...s, stats };
          }),
        };
      })
    );
  }
  function reorderStat(playerId, sectionId, fromId, toId) {
  setPlayers((ps) =>
    ps.map((p) => {
      if (p.id !== playerId) return p;
      return {
        ...p,
        sections: p.sections.map((s) => {
          if (s.id !== sectionId) return s;
          const stats = [...s.stats];
          const fromIdx = stats.findIndex((st) => st.id === fromId);
          const toIdx = stats.findIndex((st) => st.id === toId);
          if (fromIdx === -1 || toIdx === -1) return s;
          const [moved] = stats.splice(fromIdx, 1);
          stats.splice(toIdx, 0, moved);
          return { ...s, stats };
        }),
      };
    })
  );
}
  function addStat(playerId, sectionId, draft) {
    setPlayers((ps) =>
      ps.map((p) =>
        p.id !== playerId
          ? p
          : {
              ...p,
              sections: p.sections.map((s) =>
                s.id !== sectionId ? s : { ...s, stats: [...s.stats, makeStat(draft)] }
              ),
            }
      )
    );
  }
  function removePlayer(playerId) {
    setPlayers((ps) => ps.filter((p) => p.id !== playerId));
    setMenu(null);
  }
  function addPlayer() {
    if (players.length >= MAX_PLAYERS) return;
    setPlayers((ps) => [...ps, makePlayer('New Character')]);
  }
  function handlePortraitUpload(playerId, file) {
    const reader = new FileReader();
    reader.onload = () => patchPlayer(playerId, { portrait: reader.result });
    reader.readAsDataURL(file);
  }

 function openStatMenu(e, playerId, sectionId, statId) {
  e.preventDefault();
  e.stopPropagation();
  setMenu({ x: e.clientX, y: e.clientY, kind: 'stat', playerId, sectionId, statId });
}
function openSectionMenu(e, playerId, sectionId) {
  e.preventDefault();
  e.stopPropagation();
  setMenu({ x: e.clientX, y: e.clientY, kind: 'section', playerId, sectionId });
}
function openPlayerMenu(e, playerId) {
  e.preventDefault();
  setMenu({ x: e.clientX, y: e.clientY, kind: 'player', playerId });
}

const playerBeingEdited = players.find((p) => p.id === renamePlayerId);

return (
    <div className="app">
      <header className="app-header">
        <div>
          <div className="eyebrow">Player Character Tracker</div>
          <h1>Gamemaster's Companion</h1>
        </div>
        <div className="header-actions">
  <button className="btn-primary" onClick={addPlayer} disabled={players.length >= MAX_PLAYERS}>
    + Add Character ({players.length}/{MAX_PLAYERS})
  </button>
  <button className="btn-ghost" onClick={() => setThemeOpen(true)}>
    🎨 Theme
  </button>
  <button className="btn-ghost" onClick={handleSave}>
    💾 Save
  </button>
  <button className="btn-ghost" onClick={handleLoad}>
    📂 Load
  </button>
  {saveStatus && <span className="save-status">{saveStatus}</span>}
</div>
      </header>

      <main className="grid">
        {players.map((p) => (
          <PlayerCard
  key={p.id}
  player={p}
  theme={theme}
  onContextMenu={(e) => openPlayerMenu(e, p.id)}
  onPatch={(patch) => patchPlayer(p.id, patch)}
  onPortraitUpload={(file) => handlePortraitUpload(p.id, file)}
  onSectionContextMenu={(e, sectionId) => openSectionMenu(e, p.id, sectionId)}
  onToggleSection={(sectionId, collapsed) => patchSection(p.id, sectionId, { collapsed })}
  onStatChange={(sectionId, statId, patch) => updateStat(p.id, sectionId, statId, patch)}
  onStatContextMenu={(e, sectionId, statId) => openStatMenu(e, p.id, sectionId, statId)}
  onHoverNote={setHoverNote}
  onAddSection={() => setSectionModal({ playerId: p.id })}
  onStatDragStart={(sectionId, statId) => handleStatDragStart(p.id, sectionId, statId)}
  draggingId={dragRef.current?.statId}
  dragOverId={dragOverId}
/>
        ))}
        {players.length < MAX_PLAYERS && (
          <button className="add-card-tile" onClick={addPlayer}>
            <span>+</span>
          </button>
        )}
      </main>

      {hoverNote && hoverNote.text && (
        <div className="tooltip" style={{ left: hoverNote.x + 14, top: hoverNote.y + 14 }}>
          <div className="tooltip-label">note</div>
          {hoverNote.text}
        </div>
      )}

      {menu && (
        <div ref={menuRef} className="context-menu" style={{ left: menu.x, top: menu.y }}>
          {menu.kind === 'stat' && (
            <>
              <button
                className="menu-item"
                onClick={() => {
                  const p = players.find((pl) => pl.id === menu.playerId);
                  const s = p.sections.find((sec) => sec.id === menu.sectionId);
                  const st = s.stats.find((x) => x.id === menu.statId);
                  setStatModal({
                    mode: 'edit',
                    playerId: menu.playerId,
                    sectionId: menu.sectionId,
                    statId: menu.statId,
                    draft: { ...st },
                  });
                  setMenu(null);
                }}
              >
                ✎ Edit stat
              </button>
              <button
                className="menu-item"
                onClick={() => {
                  moveStat(menu.playerId, menu.sectionId, menu.statId, -1);
                  setMenu(null);
                }}
              >
                ↑ Move up
              </button>
              <button
                className="menu-item"
                onClick={() => {
                  moveStat(menu.playerId, menu.sectionId, menu.statId, 1);
                  setMenu(null);
                }}
              >
                ↓ Move down
              </button>
              <button
                className="menu-item danger"
                onClick={() => removeStat(menu.playerId, menu.sectionId, menu.statId)}
              >
                🗑 Delete stat
              </button>
            </>
          )}
          {menu.kind === 'section' && (
            <>
              <button
                className="menu-item"
                onClick={() => {
                  setStatModal({ mode: 'add', playerId: menu.playerId, sectionId: menu.sectionId });
                  setMenu(null);
                }}
              >
                + Add stat
              </button>
              <button
                className="menu-item"
                onClick={() => {
                  const p = players.find((pl) => pl.id === menu.playerId);
                  const s = p.sections.find((sec) => sec.id === menu.sectionId);
                  setSectionModal({ playerId: menu.playerId, sectionId: menu.sectionId, draft: s.name });
                  setMenu(null);
                }}
              >
                ✎ Rename section
              </button>
              <button
                className="menu-item danger"
                onClick={() => {
                  removeSection(menu.playerId, menu.sectionId);
                  setMenu(null);
                }}
              >
                🗑 Delete section
              </button>
            </>
          )}
          {menu.kind === 'player' && (
            <>
              <button
                className="menu-item"
                onClick={() => {
                  const p = players.find((pl) => pl.id === menu.playerId);
                  setRenamePlayerId(menu.playerId);
                  setRenameDraft({ name: p.name, kind: p.kind, cardColor: p.cardColor, textMode: p.textMode, maxHp: p.health.max });
                  setMenu(null);
                }}
              >
                ✎ Edit name / type
              </button>
              <button
                className="menu-item"
                onClick={() => {
                  setSectionModal({ playerId: menu.playerId });
                  setMenu(null);
                }}
              >
                + Add section
              </button>
              <button className="menu-item danger" onClick={() => removePlayer(menu.playerId)}>
                🗑 Delete character
              </button>
            </>
          )}
        </div>
      )}

      {renamePlayerId !== null && (
        <Overlay onClose={() => setRenamePlayerId(null)}>
          <div className="modal small">
            <div className="modal-title">Character</div>
            <label>Name</label>
            <input
              autoFocus
              value={renameDraft.name}
              onChange={(e) => setRenameDraft((d) => ({ ...d, name: e.target.value }))}
            />
            <label>Type / Class (free text)</label>
            <input
              value={renameDraft.kind}
              onChange={(e) => setRenameDraft((d) => ({ ...d, kind: e.target.value }))}
              placeholder="Character Identifier"
            />
            <label>Max Health</label>
<input
  type="number"
  value={renameDraft.maxHp}
  onChange={(e) => setRenameDraft((d) => ({ ...d, maxHp: e.target.value }))}
/>
            <label>Card Color (blank = use theme default)</label>
            <div className="triple-row">
              <input
                type="color"
                value={renameDraft.cardColor || '#5a3a24'}
                onChange={(e) => setRenameDraft((d) => ({ ...d, cardColor: e.target.value }))}
              />
              <button className="btn-ghost" onClick={() => setRenameDraft((d) => ({ ...d, cardColor: null }))}>
                Reset to theme
              </button>
            </div>
            <label>Card Text</label>
            <div className="type-row">
              <button
                className={`type-btn ${renameDraft.textMode !== 'dark' ? 'active' : ''}`}
                onClick={() => setRenameDraft((d) => ({ ...d, textMode: 'light' }))}
              >
                Light text
              </button>
              <button
                className={`type-btn ${renameDraft.textMode === 'dark' ? 'active' : ''}`}
                onClick={() => setRenameDraft((d) => ({ ...d, textMode: 'dark' }))}
              >
                Dark text
              </button>
            </div>
            <div className="modal-actions">
              <button className="btn-ghost" onClick={() => setRenamePlayerId(null)}>
                Cancel
              </button>
              <button
                className="btn-primary"
               onClick={() => {
  const newMax = Math.max(1, Number(renameDraft.maxHp) || 20);
  patchPlayer(renamePlayerId, {
    name: renameDraft.name.trim() || 'Unnamed',
    kind: renameDraft.kind,
    cardColor: renameDraft.cardColor,
    textMode: renameDraft.textMode,
    health: { max: newMax, current: Math.min(playerBeingEdited.health.current, newMax) },
  });
  setRenamePlayerId(null);
}}
              >
                Save
              </button>
            </div>
          </div>
        </Overlay>
      )}

      {sectionModal && (
        <SectionModal
          modal={sectionModal}
          onClose={() => setSectionModal(null)}
          onSave={(name) => {
            if (sectionModal.sectionId) {
              patchSection(sectionModal.playerId, sectionModal.sectionId, { name });
            } else {
              addSection(sectionModal.playerId, name);
            }
            setSectionModal(null);
          }}
        />
      )}

      {statModal && (
        <StatModal
          modal={statModal}
          onClose={() => setStatModal(null)}
          onSave={(draft) => {
            if (statModal.mode === 'add') addStat(statModal.playerId, statModal.sectionId, draft);
            else updateStat(statModal.playerId, statModal.sectionId, statModal.statId, draft);
            setStatModal(null);
          }}
        />
      )}

      {themeOpen && (
        <ThemeModal theme={theme} onChange={setTheme} onClose={() => setThemeOpen(false)} />
      )}
    </div>
  );
}

function Overlay({ children, onClose }) {
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      {children}
    </div>
  );
}
function PlayerCard({
  player,
  onContextMenu,
  onPatch,
  onPortraitUpload,
  onSectionContextMenu,
  onToggleSection,
  onStatChange,
  onStatContextMenu,
  onHoverNote,
onAddSection,
  onStatDragStart,
  draggingId,
  dragOverId,
}) {
  const fileRef = useRef(null);
  const hpPct = Math.max(0, Math.min(100, (player.health.current / (player.health.max || 1)) * 100));
  const cardStyle = player.cardColor ? { background: player.cardColor } : {};
  const textClass = player.textMode === 'dark' ? 'text-dark' : 'text-light';

  return (
    <div className={`card ${textClass}`} style={cardStyle} onContextMenu={onContextMenu}>
      <div className="card-header">
        <button className="portrait" onClick={() => fileRef.current.click()}>
          {player.portrait ? <img src={player.portrait} alt="" /> : <span>+</span>}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={(e) => e.target.files[0] && onPortraitUpload(e.target.files[0])}
        />
        <div className="card-header-text">
          <div className="card-name">{player.name}</div>
          <div className="card-kind">{player.kind || '—'}</div>
          <div className="hp-track">
            <div className="hp-fill" style={{ width: `${hpPct}%` }} />
            <div className="hp-label">
              {player.health.current} / {player.health.max}
            </div>
            <input
              type="range"
              min={0}
              max={player.health.max}
              value={player.health.current}
              onChange={(e) => onPatch({ health: { ...player.health, current: Number(e.target.value) } })}
              className="hp-input"
            />
          </div>
        </div>
      </div>

      <div className="card-sections">
        {player.sections.map((s) => (
          <div key={s.id} className="section">
            <div className="section-header" onContextMenu={(e) => onSectionContextMenu(e, s.id)}>
              <button className="section-toggle" onClick={() => onToggleSection(s.id, !s.collapsed)}>
                {s.collapsed ? '▸' : '▾'} {s.name}
              </button>
            </div>
            {!s.collapsed && (
              <div className="section-body">
                {s.stats.length === 0 && <div className="empty-hint">Right-click header to add a stat.</div>}
                {s.stats.map((st) => (
              <StatRow
  key={st.id}
  stat={st}
  onChange={(patch) => onStatChange(s.id, st.id, patch)}
  onContextMenu={(e) => onStatContextMenu(e, s.id, st.id)}
  onHoverNote={onHoverNote}
  sectionId={s.id}
  playerId={player.id}
  onDragStart={() => onStatDragStart(s.id, st.id)}
  isDragging={draggingId === st.id}
  isDragOver={dragOverId === st.id}
/>
                ))}
              </div>
            )}
          </div>
        ))}
        <button className="add-section-btn" onClick={onAddSection}>
          + Add Section
        </button>
      </div>
    </div>
  );
}

function StatRow({ stat, sectionId, playerId, onChange, onContextMenu, onHoverNote, onDragStart, isDragging, isDragOver }) {  const [editingText, setEditingText] = useState(false);
  const [textDraft, setTextDraft] = useState(stat.value);

const rowProps = {
className: `stat-row${isDragging ? ' dragging' : ''}${isDragOver ? ' drag-over' : ''}`,  'data-stat-row': 'true',
  'data-player-id': playerId,
  'data-section-id': sectionId,
  'data-stat-id': stat.id,
  onContextMenu,
  onMouseEnter: (e) => stat.note && onHoverNote({ x: e.clientX, y: e.clientY, text: stat.note }),
  onMouseMove: (e) => stat.note && onHoverNote({ x: e.clientX, y: e.clientY, text: stat.note }),
  onMouseLeave: () => onHoverNote(null),
};

const handle = (
  <span className="drag-handle" onMouseDown={(e) => { e.preventDefault(); onDragStart(); }}>⋮⋮</span>
);

  if (stat.type === 'text') {
    return (
      <div {...rowProps}>
        {handle}
        <div className="stat-row-content">
          {editingText ? (
            <input
              autoFocus
              className="text-edit"
              value={textDraft}
              onChange={(e) => setTextDraft(e.target.value)}
              onBlur={() => { onChange({ value: textDraft }); setEditingText(false); }}
              onKeyDown={(e) => { if (e.key === 'Enter') { onChange({ value: textDraft }); setEditingText(false); } }}
            />
          ) : (
            <button className="text-pill full" onClick={() => { setTextDraft(stat.value); setEditingText(true); }}>
              {stat.name ? `${stat.name}: ` : ''}
              {stat.value || '— click to set —'}
              {stat.note && <span className="note-dot"> ●</span>}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div {...rowProps}>
      {handle}
      <div className="stat-row-content">
        <div className="stat-row-top">
          <span className="stat-name">
            {stat.name} {stat.note && <span className="note-dot">●</span>}
          </span>
          <span className="stat-value">
            {stat.type === 'slider' && `${stat.value} / ${stat.max}`}
            {stat.type === 'ticker' && stat.value}
          </span>
        </div>

        {stat.type === 'slider' && <SliderBar stat={stat} onChange={onChange} />}

        {stat.type === 'ticker' && (
          <div className="number-row">
            <button onClick={() => onChange({ value: Math.max(stat.min, stat.value - 1) })}>–</button>
            <div className="number-display">{stat.value}</div>
            <button onClick={() => onChange({ value: Math.min(stat.max, stat.value + 1) })}>+</button>
          </div>
        )}

        {stat.type === 'toggle' && (
          <div className="toggle-row">
            <button className={`toggle-btn yes ${stat.value ? 'active' : ''}`} onClick={() => onChange({ value: true })}>Yes</button>
            <button className={`toggle-btn no ${!stat.value ? 'active' : ''}`} onClick={() => onChange({ value: false })}>No</button>
          </div>
        )}

        {stat.type === 'bubble' && (
          <div className="bubble-row">
            {Array.from({ length: stat.max || 5 }).map((_, i) => (
              <button key={i} className={`bubble ${i < stat.value ? 'filled' : ''}`} onClick={() => onChange({ value: i + 1 === stat.value ? i : i + 1 })} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function SliderBar({ stat, onChange }) {
  const trackRef = useRef(null);
  const pct = Math.max(0, Math.min(100, ((stat.value - stat.min) / (stat.max - stat.min || 1)) * 100));

  if (stat.style === 'gradient') {
    return (
      <div className="slider-track gradient" ref={trackRef}>
        <div className="marker" style={{ left: `${pct}%` }} />
        <input
          type="range"
          min={stat.min}
          max={stat.max}
          value={stat.value}
          onChange={(e) => onChange({ value: Number(e.target.value) })}
          className="slider-input"
        />
      </div>
    );
  }
  return (
    <div className="slider-track">
      <div className="slider-fill" style={{ width: `${pct}%` }} />
      <input
        type="range"
        min={stat.min}
        max={stat.max}
        value={stat.value}
        onChange={(e) => onChange({ value: Number(e.target.value) })}
        className="slider-input"
      />
    </div>
  );
}

function SectionModal({ modal, onClose, onSave }) {
  const [name, setName] = useState(modal.draft || '');
  return (
    <Overlay onClose={onClose}>
      <div className="modal small">
        <div className="modal-title">{modal.sectionId ? 'Rename Section' : 'New Section'}</div>
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Section Name Goes Here" />
        <div className="modal-actions">
          <button className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn-primary"
            onClick={() => name.trim() && onSave(name.trim())}
          >
            Save
          </button>
        </div>
      </div>
    </Overlay>
  );
}

function StatModal({ modal, onClose, onSave }) {
  const isEdit = modal.mode === 'edit';
  const base = isEdit
    ? modal.draft
    : { name: '', type: 'slider', style: 'solid', min: 0, max: 10, value: 5, note: '' };
  const [name, setName] = useState(base.name);
  const [type, setType] = useState(base.type);
  const [style, setStyle] = useState(base.style || 'solid');
  const [min, setMin] = useState(base.min ?? 0);
  const [max, setMax] = useState(base.max ?? 10);
  const [value, setValue] = useState(base.value);
  const [note, setNote] = useState(base.note || '');

  function handleSave() {
    if (type !== 'text' && !name.trim()) return;
    const draft = { name: name.trim(), type, note };
    if (type === 'slider' || type === 'ticker') {
      draft.min = Number(min);
      draft.max = Number(max);
      draft.value = Math.min(Math.max(Number(value) || 0, draft.min), draft.max);
      if (type === 'slider') draft.style = style;
    } else if (type === 'toggle') {
      draft.value = !!value;
    } else if (type === 'bubble') {
      draft.max = Number(max) || 5;
      draft.value = Math.min(Math.max(Number(value) || 0, 0), draft.max);
    } else {
      draft.value = typeof value === 'string' ? value : '';
    }
    onSave(draft);
  }

  return (
    <Overlay onClose={onClose}>
      <div className="modal">
        <div className="modal-title-row">
          <div className="modal-title">{isEdit ? 'Edit Stat' : 'Add Stat'}</div>
          <button className="close-x" onClick={onClose}>✕</button>
        </div>

        <label>Type</label>
        <div className="type-row">
          {['slider', 'ticker', 'toggle', 'bubble', 'text'].map((t) => (
            <button key={t} className={`type-btn ${type === t ? 'active' : ''}`} onClick={() => setType(t)}>
              {t === 'toggle' ? 'Yes/No' : t}
            </button>
          ))}
        </div>

        <label>{type === 'text' ? 'Name (optional)' : 'Name'}</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={type === 'text' ? 'Leave blank for unlabeled text' : 'Text Goes Here'}
        />

        {type === 'slider' && (
          <>
            <label>Bar Style</label>
            <div className="type-row">
              <button className={`type-btn ${style === 'solid' ? 'active' : ''}`} onClick={() => setStyle('solid')}>
                Solid
              </button>
              <button className={`type-btn ${style === 'gradient' ? 'active' : ''}`} onClick={() => setStyle('gradient')}>
                Gradient (red↔green)
              </button>
            </div>
          </>
        )}

        {(type === 'slider' || type === 'ticker') && (
          <div className="triple-row">
            <div>
              <label>Min</label>
              <input type="number" value={min} onChange={(e) => setMin(e.target.value)} />
            </div>
            <div>
              <label>Max</label>
              <input type="number" value={max} onChange={(e) => setMax(e.target.value)} />
            </div>
            <div>
              <label>Current</label>
              <input type="number" value={value} onChange={(e) => setValue(e.target.value)} />
            </div>
          </div>
        )}

        {type === 'bubble' && (
          <div className="triple-row">
            <div>
              <label>Number of dots</label>
              <input type="number" value={max} onChange={(e) => setMax(e.target.value)} />
            </div>
            <div>
              <label>Filled</label>
              <input type="number" value={value} onChange={(e) => setValue(e.target.value)} />
            </div>
          </div>
        )}

        {type === 'toggle' && (
          <div className="triple-row">
            <button className={`type-btn ${value ? 'active' : ''}`} onClick={() => setValue(true)}>Starts Yes</button>
            <button className={`type-btn ${!value ? 'active' : ''}`} onClick={() => setValue(false)}>Starts No</button>
          </div>
        )}

        {type === 'text' && (
          <>
            <label>Text</label>
            <input value={typeof value === 'string' ? value : ''} onChange={(e) => setValue(e.target.value)} placeholder="Text Goes Here" />
          </>
        )}

        <label>Note (shown on hover)</label>
        <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />

        <div className="modal-actions">
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={handleSave}>{isEdit ? 'Save Changes' : 'Add Stat'}</button>
        </div>
      </div>
    </Overlay>
  );
}

function ThemeModal({ theme, onChange, onClose }) {
  const [draft, setDraft] = useState(theme);
  return (
    <Overlay onClose={onClose}>
      <div className="modal">
        <div className="modal-title-row">
          <div className="modal-title">Dashboard Theme</div>
          <button className="close-x" onClick={onClose}>✕</button>
        </div>

        <label>Presets</label>
        <div className="preset-row">
          {PRESET_THEMES.map((t) => (
            <button key={t.name} className="preset-chip" onClick={() => setDraft(t)}>
              {t.name}
            </button>
          ))}
        </div>

        <label>Background</label>
        <input type="color" value={draft.bg} onChange={(e) => setDraft((d) => ({ ...d, bg: e.target.value }))} />
        <label>Card Color</label>
        <input type="color" value={draft.card} onChange={(e) => setDraft((d) => ({ ...d, card: e.target.value }))} />
        <label>Text Color</label>
        <input type="color" value={draft.text} onChange={(e) => setDraft((d) => ({ ...d, text: e.target.value }))} />

        <div className="modal-actions">
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button
            className="btn-primary"
            onClick={() => {
              onChange(draft);
              onClose();
            }}
          >
            Apply
          </button>
        </div>
      </div>
    </Overlay>
  );
}