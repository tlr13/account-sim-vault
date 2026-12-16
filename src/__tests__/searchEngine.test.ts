import { describe, expect, it } from 'vitest';
import { buildSampleVault } from '../data/sampleData';
import { searchVault } from '../services/search/searchEngine';

describe('Global Reverse-Lookup Search Engine', () => {
  const vault = buildSampleVault(new Date(2026, 10, 23));

  it('finds the owner Google account when searching by connected website name', () => {
    const results = searchVault(vault, 'vercel');
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].category).toBe('website');
    expect(results[0].title).toBe('Vercel');
    expect(results[0].ownerAccount?.email).toBe('rafi.clouddev@gmail.com');
  });

  it('finds the owner Google account when searching by cloud project ID or domain', () => {
    const results = searchVault(vault, 'tokokita-prod');
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].category).toBe('cloud');
    expect(results[0].ownerAccount?.email).toBe('rafi.clouddev@gmail.com');
  });

  it('tolerates minor typos via fuzzy matching', () => {
    const results = searchVault(vault, 'tokped');
    const figmaTypo = searchVault(vault, 'figm');
    expect(figmaTypo.some((r) => r.title === 'Figma')).toBe(true);
    expect(results).toBeDefined();
  });

  it('finds SIM card by last 4 digits or provider and reveals linked account context', () => {
    const byDigits = searchVault(vault, '9832');
    expect(byDigits.some((r) => r.category === 'phone' && r.title.includes('Tri'))).toBe(
      true
    );

    const byProvider = searchVault(vault, 'Telkomsel', 'phone');
    expect(byProvider.length).toBe(1);
    expect(byProvider[0].copyValue).toBe('0812-8840-2190');
  });

  it('finds accounts flagged as Belum Cancel or by quick subscription name', () => {
    const needCancel = searchVault(vault, 'belum cancel');
    expect(needCancel.some((r) => r.ownerAccount?.email === 'rafi.clouddev@gmail.com')).toBe(
      true
    );
  });

  it('searches inside custom fields, tags, and freeform account notes (e.g. Antigravity project lists)', () => {
    const results = searchVault(vault, 'asia-southeast2');
    expect(results.some((r) => r.title === 'TokoKita Backend API')).toBe(true);

    const vaultWithNote = {
      ...vault,
      googleAccounts: vault.googleAccounts.map((a, idx) =>
        idx === 0
          ? { ...a, notes: '- Project Antigravity: Laporan Bapenda Kubar\n- Project Antigravity: AccVault' }
          : a
      ),
    };
    const noteMatch = searchVault(vaultWithNote, 'Laporan Bapenda');
    expect(noteMatch.length).toBeGreaterThan(0);
    expect(noteMatch[0].category).toBe('account');
    expect(noteMatch[0].ownerAccount?.email).toBe(vault.googleAccounts[0].email);
  });

  it('finds projects from both Antigravity and Claude tabs and surfaces their owner email', () => {
    const results = searchVault(vault, 'laporan skp ekin');
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].category).toBe('project');
    expect(results[0].badgeText).toBe('Antigravity');
    expect(results[0].copyValue).toBe('rafi.personal@gmail.com');

    const claudeResults = searchVault(vault, 'riset prompt claude');
    expect(claudeResults.length).toBeGreaterThan(0);
    expect(claudeResults[0].category).toBe('project');
    expect(claudeResults[0].badgeText).toBe('Claude');
    expect(claudeResults[0].copyValue).toBe('rafi.personal@gmail.com');
  });

  it('finds multi-platform social accounts by username or any linked platform and returns the email', () => {
    const byHandle = searchVault(vault, '@rafi.dev');
    expect(byHandle.length).toBeGreaterThan(0);
    expect(byHandle[0].category).toBe('social');
    expect(byHandle[0].copyValue).toBe('rafi.clouddev@gmail.com');

    const byPlatform = searchVault(vault, 'Facebook Page');
    expect(byPlatform.length).toBeGreaterThan(0);
    expect(byPlatform[0].category).toBe('social');
    expect(byPlatform[0].title).toBe('raficlip');
    expect(byPlatform[0].badgeText).toBe('4 Sosmed');
    expect(byPlatform[0].copyValue).toBe('rafi.personal@gmail.com');
  });
});
