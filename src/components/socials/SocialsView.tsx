import {
  AtSign,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  GripVertical,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import {
  SOCIAL_PLATFORMS,
  generateId,
  parseSocialPlatforms,
  reorderById,
  type GoogleAccount,
  type SocialAccount,
  type VaultData,
} from '../../types/models';

interface SocialsViewProps {
  vault: VaultData;
  platformFilter: string;
  onChangePlatformFilter: (platform: string) => void;
  onSaveSocial: (social: SocialAccount) => void;
  onDeleteSocial: (id: string) => void;
  onReorderSocials: (socials: SocialAccount[]) => void;
  onOpenAccount: (accountId: string) => void;
  onCopy: (text: string, label: string) => void;
}

const CUSTOM_EMAIL_SENTINEL = '__custom__';

const SOCIAL_PLATFORM_COLORS: Record<string, string> = {
  instagram: '#E1306C',
  youtube: '#DC2626',
  tiktok: '#111827',
  'facebook page': '#1877F2',
  facebook: '#2563EB',
  threads: '#1F2937',
  'x / twitter': '#0F172A',
  twitter: '#0F172A',
  x: '#0F172A',
  linkedin: '#0A66C2',
  discord: '#4F46E5',
  telegram: '#0284C7',
  github: '#334155',
  pinterest: '#E60023',
  reddit: '#EA580C',
  twitch: '#6D28D9',
};

function getPlatformDotColor(platform: string): string {
  const key = platform.trim().toLowerCase();
  return SOCIAL_PLATFORM_COLORS[key] ?? '#0D9488';
}

function getSocialPlatforms(soc: SocialAccount): string[] {
  const list = parseSocialPlatforms(soc.platforms, soc.platform);
  return list.length > 0 ? list : ['Lainnya'];
}

function togglePlatformInList(list: string[], platform: string): string[] {
  const target = platform.trim();
  if (!target) return list;
  const exists = list.some((p) => p.toLowerCase() === target.toLowerCase());
  if (exists) {
    return list.filter((p) => p.toLowerCase() !== target.toLowerCase());
  }
  return [...list, target];
}

function addPlatformToList(list: string[], platform: string): string[] {
  const target = platform.trim();
  if (!target) return list;
  if (list.some((p) => p.toLowerCase() === target.toLowerCase())) return list;
  return [...list, target];
}

export function SocialsView({
  vault,
  platformFilter,
  onChangePlatformFilter,
  onSaveSocial,
  onDeleteSocial,
  onReorderSocials,
  onOpenAccount,
  onCopy,
}: SocialsViewProps) {
  const [usernameInput, setUsernameInput] = useState('');
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([]);
  const [customPlatformInput, setCustomPlatformInput] = useState('');
  const [selectedEmail, setSelectedEmail] = useState(
    () => vault.googleAccounts[0]?.email ?? CUSTOM_EMAIL_SENTINEL
  );
  const [customEmail, setCustomEmail] = useState('');

  const [query, setQuery] = useState('');
  const [emailFilter, setEmailFilter] = useState('all');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editUsername, setEditUsername] = useState('');
  const [editPlatforms, setEditPlatforms] = useState<string[]>([]);
  const [editCustomPlatformInput, setEditCustomPlatformInput] = useState('');
  const [editEmailChoice, setEditEmailChoice] = useState('');
  const [editCustomEmail, setEditCustomEmail] = useState('');
  const [editProfileUrl, setEditProfileUrl] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{
    id: string;
    position: 'before' | 'after';
  } | null>(null);
  const touchDragIdRef = useRef<string | null>(null);
  const dropTargetRef = useRef<{ id: string; position: 'before' | 'after' } | null>(null);

  const socialAccounts = useMemo(() => vault.socialAccounts ?? [], [vault.socialAccounts]);

  const accountById = useMemo(
    () => new Map(vault.googleAccounts.map((a) => [a.id, a])),
    [vault.googleAccounts]
  );

  const accountByEmail = useMemo(() => {
    const map = new Map<string, GoogleAccount>();
    for (const acc of vault.googleAccounts) {
      if (acc.email.trim()) {
        map.set(acc.email.trim().toLowerCase(), acc);
      }
    }
    return map;
  }, [vault.googleAccounts]);

  const resolveSocialAccount = (soc: SocialAccount): GoogleAccount | undefined => {
    if (soc.accountId && accountById.has(soc.accountId)) {
      return accountById.get(soc.accountId);
    }
    if (soc.email.trim()) {
      return accountByEmail.get(soc.email.trim().toLowerCase());
    }
    return undefined;
  };

  const resolveSocialEmail = (soc: SocialAccount): string => {
    const matched = resolveSocialAccount(soc);
    return soc.email.trim() || matched?.email || '';
  };

  // Show built-in platforms + any custom platforms already used in the vault or currently selected
  const availableQuickPlatforms = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    const pushUnique = (p: string) => {
      const clean = p.trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      list.push(clean);
    };
    for (const p of SOCIAL_PLATFORMS) pushUnique(p);
    for (const soc of socialAccounts) {
      for (const p of getSocialPlatforms(soc)) pushUnique(p);
    }
    for (const p of selectedPlatforms) pushUnique(p);
    return list;
  }, [socialAccounts, selectedPlatforms]);

  const availableEditPlatforms = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    const pushUnique = (p: string) => {
      const clean = p.trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      list.push(clean);
    };
    for (const p of SOCIAL_PLATFORMS) pushUnique(p);
    for (const soc of socialAccounts) {
      for (const p of getSocialPlatforms(soc)) pushUnique(p);
    }
    for (const p of editPlatforms) pushUnique(p);
    return list;
  }, [socialAccounts, editPlatforms]);

  const platformCounts = useMemo(() => {
    const map = new Map<string, { label: string; count: number }>();
    for (const soc of socialAccounts) {
      for (const label of getSocialPlatforms(soc)) {
        const key = label.toLowerCase();
        const existing = map.get(key);
        if (existing) {
          existing.count += 1;
        } else {
          map.set(key, { label, count: 1 });
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }, [socialAccounts]);

  const activePlatformFilter =
    platformFilter === 'all' ||
    platformCounts.some((p) => p.label.toLowerCase() === platformFilter.toLowerCase())
      ? platformFilter
      : 'all';

  const platformScopedSocials = useMemo(() => {
    if (activePlatformFilter === 'all') return socialAccounts;
    const targetLower = activePlatformFilter.toLowerCase();
    return socialAccounts.filter((soc) =>
      getSocialPlatforms(soc).some((p) => p.toLowerCase() === targetLower)
    );
  }, [socialAccounts, activePlatformFilter]);

  const uniqueEmails = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const soc of platformScopedSocials) {
      const em = resolveSocialEmail(soc);
      const key = em.toLowerCase();
      if (em && !seen.has(key)) {
        seen.add(key);
        list.push(em);
      }
    }
    return list.sort((a, b) => a.localeCompare(b));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [platformScopedSocials, vault.googleAccounts]);

  const activeEmailFilter =
    emailFilter === 'all' ||
    uniqueEmails.some((em) => em.toLowerCase() === emailFilter.toLowerCase())
      ? emailFilter
      : 'all';

  const filteredSocials = useMemo(() => {
    const q = query.trim().toLowerCase();
    return platformScopedSocials.filter((soc) => {
      const em = resolveSocialEmail(soc);
      if (activeEmailFilter !== 'all' && em.toLowerCase() !== activeEmailFilter.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      const acc = resolveSocialAccount(soc);
      const platforms = getSocialPlatforms(soc);
      return [
        soc.username,
        platforms.join(' '),
        em,
        acc?.aliasLabel ?? '',
        soc.profileUrl,
        soc.notes,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [platformScopedSocials, vault.googleAccounts, query, activeEmailFilter]);

  const resolvedSelectedEmail =
    selectedEmail === CUSTOM_EMAIL_SENTINEL
      ? CUSTOM_EMAIL_SENTINEL
      : vault.googleAccounts.some((a) => a.email === selectedEmail)
        ? selectedEmail
        : (vault.googleAccounts[0]?.email ?? CUSTOM_EMAIL_SENTINEL);

  const effectiveAddEmail =
    resolvedSelectedEmail === CUSTOM_EMAIL_SENTINEL || vault.googleAccounts.length === 0
      ? customEmail.trim()
      : resolvedSelectedEmail.trim();

  const handleAddCustomPlatformQuick = () => {
    const clean = customPlatformInput.trim();
    if (!clean) return;
    setSelectedPlatforms((prev) => addPlatformToList(prev, clean));
    setCustomPlatformInput('');
  };

  const handleAddCustomPlatformEdit = () => {
    const clean = editCustomPlatformInput.trim();
    if (!clean) return;
    setEditPlatforms((prev) => addPlatformToList(prev, clean));
    setEditCustomPlatformInput('');
  };

  const effectiveQuickPlatforms = customPlatformInput.trim()
    ? addPlatformToList(selectedPlatforms, customPlatformInput.trim())
    : selectedPlatforms;

  const canSubmitQuickAdd =
    effectiveQuickPlatforms.length > 0 &&
    (usernameInput.trim() !== '' || effectiveAddEmail !== '');

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmitQuickAdd) return;

    const finalPlatforms = effectiveQuickPlatforms;
    const cleanEmail = effectiveAddEmail;
    const matched = cleanEmail ? accountByEmail.get(cleanEmail.toLowerCase()) : undefined;

    onSaveSocial({
      id: generateId('soc'),
      platform: finalPlatforms.join(', '),
      platforms: finalPlatforms,
      username: usernameInput.trim(),
      email: matched?.email ?? cleanEmail,
      accountId: matched?.id ?? '',
      profileUrl: '',
      notes: '',
      updatedAt: new Date().toISOString(),
    });

    setUsernameInput('');
    setSelectedPlatforms([]);
    setCustomPlatformInput('');
    if (resolvedSelectedEmail === CUSTOM_EMAIL_SENTINEL) {
      setCustomEmail('');
    }
  };

  const startEditing = (soc: SocialAccount) => {
    const currentEmail = resolveSocialEmail(soc);
    const existsInAccounts = Boolean(
      currentEmail && accountByEmail.has(currentEmail.toLowerCase())
    );
    setEditingId(soc.id);
    setEditUsername(soc.username);
    setEditPlatforms(getSocialPlatforms(soc));
    setEditCustomPlatformInput('');
    if (existsInAccounts) {
      setEditEmailChoice(accountByEmail.get(currentEmail.toLowerCase())!.email);
      setEditCustomEmail('');
    } else if (!currentEmail && vault.googleAccounts.length > 0) {
      setEditEmailChoice(vault.googleAccounts[0].email);
      setEditCustomEmail('');
    } else {
      setEditEmailChoice(CUSTOM_EMAIL_SENTINEL);
      setEditCustomEmail(currentEmail);
    }
    setEditProfileUrl(soc.profileUrl);
    setEditNotes(soc.notes);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditUsername('');
    setEditPlatforms([]);
    setEditCustomPlatformInput('');
    setEditEmailChoice('');
    setEditCustomEmail('');
    setEditProfileUrl('');
    setEditNotes('');
  };

  const commitEditing = (soc: SocialAccount) => {
    const finalPlatforms = editCustomPlatformInput.trim()
      ? addPlatformToList(editPlatforms, editCustomPlatformInput.trim())
      : editPlatforms;
    if (finalPlatforms.length === 0) return;

    const finalEmail =
      editEmailChoice === CUSTOM_EMAIL_SENTINEL
        ? editCustomEmail.trim()
        : editEmailChoice.trim();
    const matched = finalEmail ? accountByEmail.get(finalEmail.toLowerCase()) : undefined;

    onSaveSocial({
      ...soc,
      platform: finalPlatforms.join(', '),
      platforms: finalPlatforms,
      username: editUsername.trim(),
      email: matched?.email ?? finalEmail,
      accountId: matched?.id ?? '',
      profileUrl: editProfileUrl.trim(),
      notes: editNotes.trim(),
      updatedAt: new Date().toISOString(),
    });
    cancelEditing();
  };

  const resetDragState = () => {
    setDraggedId(null);
    setDropTarget(null);
    touchDragIdRef.current = null;
    dropTargetRef.current = null;
  };

  const applyReorder = (sourceId: string, targetId: string, position: 'before' | 'after') => {
    const next = reorderById(socialAccounts, sourceId, targetId, position);
    if (next !== socialAccounts) {
      onReorderSocials(next);
    }
  };

  const handleTouchStartHandle = (socId: string) => {
    touchDragIdRef.current = socId;
    setDraggedId(socId);
  };

  const handleTouchMoveHandle = (e: React.TouchEvent) => {
    const sourceId = touchDragIdRef.current;
    if (!sourceId) return;
    const touch = e.touches[0];
    if (!touch) return;
    const el = document.elementFromPoint(touch.clientX, touch.clientY);
    const row = el?.closest('tr[data-social-row-id]') as HTMLTableRowElement | null;
    const targetId = row?.dataset.socialRowId;
    if (!row || !targetId || targetId === sourceId) {
      if (dropTargetRef.current !== null) {
        dropTargetRef.current = null;
        setDropTarget(null);
      }
      return;
    }
    const rect = row.getBoundingClientRect();
    const position: 'before' | 'after' =
      touch.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
    if (
      dropTargetRef.current?.id !== targetId ||
      dropTargetRef.current?.position !== position
    ) {
      const nextTarget = { id: targetId, position };
      dropTargetRef.current = nextTarget;
      setDropTarget(nextTarget);
    }
  };

  const handleTouchEndHandle = () => {
    const sourceId = touchDragIdRef.current;
    const target = dropTargetRef.current;
    if (sourceId && target && sourceId !== target.id) {
      applyReorder(sourceId, target.id, target.position);
    }
    resetDragState();
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Daftar Akun Sosmed ({socialAccounts.length})</h1>
          <p className="page-subtitle">
            Satu username/brand bisa langsung mencakup banyak platform (mis. <strong>imungclip</strong>{' '}
            untuk Instagram, YouTube, TikTok, dan Facebook Page). Tarik baris ke atas/bawah untuk
            ubah urutan — otomatis sinkron ke tab <strong>Social_Accounts</strong> di Google Sheets.
          </p>
        </div>
      </div>

      {/* Quick Add Card: Username + Email -> Multi-Select Platform Toggles -> Submit */}
      <form className="surface-card project-quick-add" onSubmit={handleQuickAdd}>
        <div className="social-form-top-grid">
          <div className="form-field">
            <label className="form-label" htmlFor="quick-social-username">
              Username / Nama Akun Sosmed
            </label>
            <input
              id="quick-social-username"
              type="text"
              className="form-input"
              placeholder="Contoh: imungclip, @quotecraft, Channel Utama..."
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="quick-social-email">
              Email yang Dipakai
            </label>
            {vault.googleAccounts.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <select
                  id="quick-social-email"
                  className="form-select"
                  value={resolvedSelectedEmail}
                  onChange={(e) => setSelectedEmail(e.target.value)}
                >
                  {vault.googleAccounts.map((acc) => (
                    <option key={acc.id} value={acc.email}>
                      {acc.email}
                      {acc.aliasLabel && acc.aliasLabel !== acc.email
                        ? ` (${acc.aliasLabel})`
                        : ''}
                    </option>
                  ))}
                  <option value={CUSTOM_EMAIL_SENTINEL}>+ Ketik email lain secara manual...</option>
                </select>
                {resolvedSelectedEmail === CUSTOM_EMAIL_SENTINEL && (
                  <input
                    type="email"
                    className="form-input"
                    placeholder="Ketik alamat email..."
                    value={customEmail}
                    onChange={(e) => setCustomEmail(e.target.value)}
                  />
                )}
              </div>
            ) : (
              <input
                id="quick-social-email"
                type="email"
                className="form-input"
                placeholder="nama@gmail.com"
                value={customEmail}
                onChange={(e) => setCustomEmail(e.target.value)}
              />
            )}
          </div>
        </div>

        {/* Multi-select platform toggles */}
        <div className="social-picker-block">
          <div className="social-picker-header">
            <span className="form-label" style={{ margin: 0 }}>
              Pilih Platform Sosmed (bisa pilih lebih dari 1)
            </span>
            <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
              {effectiveQuickPlatforms.length > 0
                ? `${effectiveQuickPlatforms.length} dipilih`
                : 'Pilih minimal 1 platform'}
            </span>
          </div>

          <div className="social-picker-wrap" role="group" aria-label="Pilih platform sosmed">
            {availableQuickPlatforms.map((plat) => {
              const isSelected = selectedPlatforms.some(
                (p) => p.toLowerCase() === plat.toLowerCase()
              );
              return (
                <button
                  key={plat}
                  type="button"
                  aria-pressed={isSelected}
                  className={`social-picker-pill${isSelected ? ' selected' : ''}`}
                  onClick={() =>
                    setSelectedPlatforms((prev) => togglePlatformInList(prev, plat))
                  }
                >
                  {isSelected ? (
                    <Check size={12} />
                  ) : (
                    <span
                      className="social-platform-dot"
                      style={{ background: getPlatformDotColor(plat) }}
                    />
                  )}
                  <span>{plat}</span>
                </button>
              );
            })}
          </div>

          <div className="social-quick-footer">
            <div className="social-custom-add-row">
              <input
                id="quick-social-custom-platform"
                type="text"
                className="form-input"
                style={{ height: 34, fontSize: 12.5 }}
                placeholder="+ Platform lain (mis. Shopee Video, SnackVideo)..."
                value={customPlatformInput}
                onChange={(e) => setCustomPlatformInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomPlatformQuick();
                  }
                }}
              />
              <button
                type="button"
                className="btn btn-sm"
                style={{ height: 34, flexShrink: 0 }}
                disabled={!customPlatformInput.trim()}
                onClick={handleAddCustomPlatformQuick}
              >
                <Plus size={13} /> Tambah
              </button>
            </div>

            <button
              id="quick-social-submit"
              type="submit"
              className="btn btn-primary social-submit-btn"
              disabled={!canSubmitQuickAdd}
              style={{ height: 38 }}
            >
              <Plus size={15} /> Tambah Sosmed
            </button>
          </div>
        </div>
      </form>

      {/* Platform Filter Chips */}
      {platformCounts.length > 0 && (
        <div className="filter-bar" role="tablist" aria-label="Filter platform sosmed">
          <button
            type="button"
            className={`chip-filter${activePlatformFilter === 'all' ? ' active' : ''}`}
            onClick={() => onChangePlatformFilter('all')}
          >
            Semua ({socialAccounts.length})
          </button>
          {platformCounts.map((plat) => (
            <button
              key={plat.label}
              type="button"
              className={`chip-filter${
                activePlatformFilter.toLowerCase() === plat.label.toLowerCase() ? ' active' : ''
              }`}
              onClick={() => onChangePlatformFilter(plat.label)}
            >
              <span
                className="social-platform-dot"
                style={{ background: getPlatformDotColor(plat.label) }}
              />
              <span>
                {plat.label} ({plat.count})
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Search & Email Filter Bar */}
      <div className="filter-bar" style={{ justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: '1 1 220px' }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <Search
              size={14}
              style={{
                position: 'absolute',
                left: 11,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--ink-muted)',
                pointerEvents: 'none',
              }}
            />
            <input
              type="text"
              className="form-input"
              style={{ paddingLeft: 32, height: 36 }}
              placeholder="Cari username, platform sosmed, atau email..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        <select
          className="form-select"
          aria-label="Filter berdasarkan email"
          style={{ width: 'auto', minWidth: 180, maxWidth: '100%', height: 36 }}
          value={activeEmailFilter}
          onChange={(e) => setEmailFilter(e.target.value)}
        >
          <option value="all">Semua Email ({platformScopedSocials.length})</option>
          {uniqueEmails.map((em) => (
            <option key={em} value={em}>
              {em}
            </option>
          ))}
        </select>
      </div>

      {/* Table: No | Username & Platform Sosmed | Email | Aksi */}
      {filteredSocials.length === 0 ? (
        <div className="empty-state">
          <AtSign size={28} color="var(--ink-muted)" />
          <div style={{ fontWeight: 600 }}>
            {socialAccounts.length === 0
              ? 'Belum ada daftar akun sosmed'
              : 'Tidak ada akun sosmed yang cocok dengan filter'}
          </div>
          <div style={{ fontSize: 13, color: 'var(--ink-muted)', maxWidth: 440 }}>
            Isi username (mis. <strong>imungclip</strong>), pilih email yang dipakai, lalu centang
            semua platform sosmed yang dimiliki (Instagram, YouTube, TikTok, Facebook Page, dll.).
          </div>
        </div>
      ) : (
        <div className="data-table-wrap">
          <table className="data-table project-table social-table">
            <thead>
              <tr>
                <th style={{ width: 66, textAlign: 'center' }}>No</th>
                <th>Username &amp; Sosmed</th>
                <th>Email</th>
                <th style={{ width: 110, textAlign: 'right' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredSocials.map((soc, idx) => {
                const email = resolveSocialEmail(soc);
                const matchedAcc = resolveSocialAccount(soc);
                const platforms = getSocialPlatforms(soc);
                const isEditing = editingId === soc.id;
                const isDragging = draggedId === soc.id;
                const dropClass =
                  dropTarget?.id === soc.id
                    ? dropTarget.position === 'before'
                      ? ' drop-before'
                      : ' drop-after'
                    : '';

                if (isEditing) {
                  const effectiveEditPlatforms = editCustomPlatformInput.trim()
                    ? addPlatformToList(editPlatforms, editCustomPlatformInput.trim())
                    : editPlatforms;
                  return (
                    <tr key={soc.id}>
                      <td style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>{idx + 1}</td>
                      <td colSpan={3}>
                        <div className="project-inline-edit">
                          <div className="project-inline-edit-fields">
                            <input
                              type="text"
                              className="form-input"
                              placeholder="Username / nama brand (mis. imungclip)..."
                              value={editUsername}
                              onChange={(e) => setEditUsername(e.target.value)}
                              autoFocus
                            />

                            {vault.googleAccounts.length > 0 ? (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                <select
                                  className="form-select"
                                  value={editEmailChoice}
                                  onChange={(e) => setEditEmailChoice(e.target.value)}
                                >
                                  {vault.googleAccounts.map((acc) => (
                                    <option key={acc.id} value={acc.email}>
                                      {acc.email}
                                    </option>
                                  ))}
                                  <option value={CUSTOM_EMAIL_SENTINEL}>
                                    + Ketik email manual...
                                  </option>
                                </select>
                                {editEmailChoice === CUSTOM_EMAIL_SENTINEL && (
                                  <input
                                    type="email"
                                    className="form-input"
                                    placeholder="Ketik alamat email..."
                                    value={editCustomEmail}
                                    onChange={(e) => setEditCustomEmail(e.target.value)}
                                  />
                                )}
                              </div>
                            ) : (
                              <input
                                type="email"
                                className="form-input"
                                placeholder="Ketik alamat email..."
                                value={editCustomEmail}
                                onChange={(e) => setEditCustomEmail(e.target.value)}
                              />
                            )}

                            <input
                              type="url"
                              className="form-input"
                              placeholder="Link profil / Linktree (opsional, https://...)"
                              value={editProfileUrl}
                              onChange={(e) => setEditProfileUrl(e.target.value)}
                            />

                            <input
                              type="text"
                              className="form-input"
                              placeholder="Catatan singkat (opsional)..."
                              value={editNotes}
                              onChange={(e) => setEditNotes(e.target.value)}
                            />
                          </div>

                          {/* Multi-select platform toggles inside inline editor */}
                          <div className="social-picker-block" style={{ marginTop: 2, paddingTop: 8 }}>
                            <div className="social-picker-wrap">
                              {availableEditPlatforms.map((plat) => {
                                const isSelected = editPlatforms.some(
                                  (p) => p.toLowerCase() === plat.toLowerCase()
                                );
                                return (
                                  <button
                                    key={plat}
                                    type="button"
                                    aria-pressed={isSelected}
                                    className={`social-picker-pill${isSelected ? ' selected' : ''}`}
                                    onClick={() =>
                                      setEditPlatforms((prev) => togglePlatformInList(prev, plat))
                                    }
                                  >
                                    {isSelected ? (
                                      <Check size={12} />
                                    ) : (
                                      <span
                                        className="social-platform-dot"
                                        style={{ background: getPlatformDotColor(plat) }}
                                      />
                                    )}
                                    <span>{plat}</span>
                                  </button>
                                );
                              })}
                            </div>
                            <div className="social-custom-add-row">
                              <input
                                type="text"
                                className="form-input"
                                style={{ height: 32, fontSize: 12.5 }}
                                placeholder="+ Tambah platform lain..."
                                value={editCustomPlatformInput}
                                onChange={(e) => setEditCustomPlatformInput(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleAddCustomPlatformEdit();
                                  }
                                }}
                              />
                              <button
                                type="button"
                                className="btn btn-sm"
                                style={{ height: 32 }}
                                disabled={!editCustomPlatformInput.trim()}
                                onClick={handleAddCustomPlatformEdit}
                              >
                                <Plus size={13} /> Tambah
                              </button>
                            </div>
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                            <button type="button" className="btn btn-sm" onClick={cancelEditing}>
                              <X size={13} /> Batal
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              disabled={effectiveEditPlatforms.length === 0}
                              onClick={() => commitEditing(soc)}
                            >
                              <Check size={13} /> Simpan
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr
                    key={soc.id}
                    data-social-row-id={soc.id}
                    draggable
                    className={`project-row-draggable${isDragging ? ' is-dragging' : ''}${dropClass}`}
                    onDragStart={(e) => {
                      setDraggedId(soc.id);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', soc.id);
                    }}
                    onDragOver={(e) => {
                      const activeSource = draggedId || e.dataTransfer.getData('text/plain');
                      if (!activeSource || activeSource === soc.id) {
                        if (dropTargetRef.current?.id === soc.id) {
                          dropTargetRef.current = null;
                          setDropTarget(null);
                        }
                        return;
                      }
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      const rect = e.currentTarget.getBoundingClientRect();
                      const position: 'before' | 'after' =
                        e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
                      if (
                        dropTargetRef.current?.id !== soc.id ||
                        dropTargetRef.current?.position !== position
                      ) {
                        const nextTarget = { id: soc.id, position };
                        dropTargetRef.current = nextTarget;
                        setDropTarget(nextTarget);
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const sourceId = draggedId || e.dataTransfer.getData('text/plain');
                      if (sourceId && sourceId !== soc.id) {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const position: 'before' | 'after' =
                          dropTargetRef.current?.id === soc.id
                            ? dropTargetRef.current.position
                            : e.clientY < rect.top + rect.height / 2
                              ? 'before'
                              : 'after';
                        applyReorder(sourceId, soc.id, position);
                      }
                      resetDragState();
                    }}
                    onDragEnd={resetDragState}
                  >
                    <td
                      className="mono"
                      style={{ textAlign: 'center', color: 'var(--ink-muted)', fontSize: 12.5 }}
                    >
                      <div className="project-no-cell">
                        <span
                          className="project-drag-handle"
                          title="Tarik ke atas/bawah untuk ubah urutan"
                          aria-label={`Geser urutan ${soc.username || platforms.join(', ')}`}
                          onTouchStart={() => handleTouchStartHandle(soc.id)}
                          onTouchMove={handleTouchMoveHandle}
                          onTouchEnd={handleTouchEndHandle}
                          onTouchCancel={resetDragState}
                        >
                          <GripVertical size={14} />
                        </span>
                        <span>{idx + 1}</span>
                      </div>
                    </td>
                    <td>
                      <div className="social-row-main">
                        <div className="social-row-title-line">
                          <span style={{ fontWeight: 700, color: 'var(--ink-primary)' }}>
                            {soc.username || platforms[0]}
                          </span>
                          {soc.profileUrl && (
                            <a
                              href={soc.profileUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="btn btn-ghost btn-icon-sm"
                              title="Buka profil sosmed"
                              style={{ width: 22, height: 22 }}
                            >
                              <ExternalLink size={12} />
                            </a>
                          )}
                        </div>
                        <div className="social-identity-cell">
                          {platforms.map((plat) => (
                            <span key={plat} className="social-platform-pill">
                              <span
                                className="social-platform-dot"
                                style={{ background: getPlatformDotColor(plat) }}
                              />
                              <span>{plat}</span>
                            </span>
                          ))}
                        </div>
                        {soc.notes && (
                          <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{soc.notes}</div>
                        )}
                      </div>
                    </td>
                    <td>
                      {email ? (
                        <div className="project-email-cell">
                          {matchedAcc ? (
                            <button
                              type="button"
                              className="project-email-link mono"
                              title={`Buka detail akun ${email}`}
                              onClick={() => onOpenAccount(matchedAcc.id)}
                            >
                              <span
                                className="project-email-dot"
                                style={{ background: matchedAcc.colorBadge }}
                              />
                              <span>{email}</span>
                            </button>
                          ) : (
                            <span className="mono" style={{ fontSize: 12.5 }}>
                              {email}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span style={{ color: 'var(--ink-muted)', fontSize: 12.5 }}>
                          — Belum dipilih
                        </span>
                      )}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {soc.username && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon-sm"
                          title="Salin username"
                          onClick={() => onCopy(soc.username, 'Username disalin')}
                        >
                          <AtSign size={13} />
                        </button>
                      )}
                      {email && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon-sm"
                          title="Salin email"
                          onClick={() => onCopy(email, 'Email disalin')}
                        >
                          <Copy size={13} />
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon-sm"
                        title="Edit sosmed"
                        onClick={() => startEditing(soc)}
                      >
                        <Edit3 size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon-sm"
                        title="Hapus sosmed"
                        onClick={() => {
                          const label = soc.username || platforms.join(', ');
                          if (window.confirm(`Hapus akun sosmed "${label}"?`)) {
                            onDeleteSocial(soc.id);
                          }
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
